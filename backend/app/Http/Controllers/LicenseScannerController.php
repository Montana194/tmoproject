<?php

namespace App\Http\Controllers;

use App\Models\Driver;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class LicenseScannerController extends Controller
{
    public function scan(Request $request)
    {
        $input = $request->validate([
            'raw_text' => ['nullable', 'string', 'max:5000'],
            'license_number' => ['nullable', 'string', 'max:100'],
            'id_type' => ['nullable', 'string', 'in:license,valid_id,school_id'],
        ]);

        $rawText = strtoupper(trim($input['raw_text'] ?? ''));
        $manualLicense = strtoupper(trim($input['license_number'] ?? ''));
        $idType = $input['id_type'] ?? 'license';

        $detectedLicense = $manualLicense ?: $this->extractLicenseNumber($rawText, $idType);
        $extractedProfile = $this->extractProfileFromOcr($rawText, $detectedLicense, $idType);

        $driver = null;
        $matches = collect();

        if ($detectedLicense !== '') {
            $compact = preg_replace('/[^A-Z0-9]/', '', $detectedLicense);

            // 1. Exact or normalized match on license_number
            $driver = Driver::withTrashed()
                ->withCount('tickets')
                ->where(function ($q) use ($detectedLicense, $compact) {
                    $q->where('license_number', $detectedLicense)
                      ->orWhereRaw("REPLACE(REPLACE(UPPER(license_number), '-', ''), ' ', '') = ?", [$compact]);
                })
                ->first();

            // 2. Partial license/ID match if no exact match
            if (!$driver && strlen($compact) >= 4) {
                $matches = Driver::withTrashed()
                    ->withCount('tickets')
                    ->where(function ($q) use ($detectedLicense, $compact) {
                        $q->where('license_number', 'like', "%{$detectedLicense}%")
                          ->orWhereRaw("REPLACE(REPLACE(UPPER(license_number), '-', ''), ' ', '') LIKE ?", ["%{$compact}%"]);
                    })
                    ->limit(5)
                    ->get();

                if ($matches->count() === 1) {
                    $driver = $matches->first();
                }
            }
        }

        // 3. Fallback: scan OCR raw_text for registered driver names or license numbers
        if (!$driver && $matches->isEmpty() && $rawText !== '') {
            $candidates = Driver::withTrashed()->withCount('tickets')->get();
            $matchedByText = $candidates->filter(function ($d) use ($rawText) {
                $lic = preg_replace('/[^A-Z0-9]/', '', strtoupper($d->license_number));
                $rawCompact = preg_replace('/[^A-Z0-9]/', '', $rawText);
                if (strlen($lic) >= 5 && str_contains($rawCompact, $lic)) {
                    return true;
                }
                $last = strtoupper(trim($d->last_name));
                $first = strtoupper(trim($d->first_name));
                return strlen($last) >= 3 && strlen($first) >= 3
                    && str_contains($rawText, $last)
                    && str_contains($rawText, $first);
            })->values();

            if ($matchedByText->count() === 1) {
                $driver = $matchedByText->first();
                $detectedLicense = $detectedLicense ?: $driver->license_number;
            } elseif ($matchedByText->count() > 1) {
                $matches = $matchedByText->take(5);
            }
        }

        return response()->json([
            'data' => [
                'id_type' => $idType,
                'detected_license' => $detectedLicense ?: null,
                'extracted_profile' => $extractedProfile,
                'driver' => $driver,
                'repeat_offender' => $driver ? $driver->tickets_count >= 2 : false,
                'matches' => $driver ? [$driver] : $matches->values(),
                'scan_status' => $driver ? 'matched' : ($matches->isNotEmpty() ? 'multiple_matches' : 'not_found'),
            ],
        ]);
    }

    public function quickCreate(Request $request)
    {
        $noLicense = filter_var($request->input('no_license', false), FILTER_VALIDATE_BOOLEAN);
        $rawLicense = strtoupper(trim((string) $request->input('license_number', '')));

        if ($noLicense && $rawLicense === '') {
            do {
                $rawLicense = 'NOLC-' . now()->format('ymd') . '-' . strtoupper(Str::random(4));
            } while (Driver::withTrashed()->where('license_number', $rawLicense)->exists());
        } elseif ($rawLicense === '') {
            do {
                $rawLicense = 'ID-' . now()->format('ymd') . '-' . strtoupper(Str::random(4));
            } while (Driver::withTrashed()->where('license_number', $rawLicense)->exists());
        } else {
            $rawLicense = preg_replace('/[^A-Z0-9-]/', '-', $rawLicense);
        }

        $request->merge([
            'license_number' => $rawLicense,
            'date_of_birth' => $request->input('date_of_birth') ?: '1995-01-01',
            'address' => trim((string) $request->input('address', '')) ?: 'Bongabong, Oriental Mindoro',
        ]);

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'license_number' => ['required', 'string', 'max:50', 'regex:/^[A-Z0-9-]+$/', 'unique:drivers,license_number'],
            'phone' => ['required', 'string', 'regex:/^(09\d{9}|\+639\d{9})$/'],
            'address' => ['required', 'string', 'max:500'],
            'date_of_birth' => ['required', 'date_format:Y-m-d', 'before:today'],
        ]);

        $driver = Driver::create(array_merge($validated, [
            'status' => 'approved',
        ]));

        return response()->json([
            'data' => $driver->loadCount('tickets'),
            'no_license' => $noLicense,
            'message' => 'Roadside driver profile created from scanned ID and ready for ticketing.',
        ], 201);
    }

    private function extractLicenseNumber(string $text, string $idType = 'license'): string
    {
        if ($text === '') {
            return '';
        }

        // 1. Standard Philippine LTO Driver's License format (e.g., D01-23-456789 or N01 23 456789)
        if (preg_match('/\b([A-Z]\d{2})[-\s]?(\d{2})[-\s]?(\d{6})\b/', $text, $m)) {
            return "{$m[1]}-{$m[2]}-{$m[3]}";
        }

        // 2. School / Student ID number format (e.g., 2022-00123, 2023-1234, MBC-2023-0123, MINSU-24-001)
        if (preg_match('/\b((?:19|20)\d{2}-\d{3,7})\b/', $text, $m)) {
            return 'SCH-' . $m[1];
        }

        // 3. PhilSys National ID (1234-5678-9012-3456) or UMID/SSS/Gov ID
        if (preg_match('/\b(\d{4}-\d{4}-\d{4}-\d{4})\b/', $text, $m)) {
            return 'NID-' . substr(str_replace('-', '', $m[1]), -8);
        }

        // 4. Explicit ID NO / STUDENT NO label on School or Valid IDs
        if (preg_match('/(?:ID\s*NO\.?|STUDENT\s*NO\.?|CONTROL\s*NO\.?)[:\s#]*([A-Z0-9-]{4,18})\b/', $text, $m)) {
            return trim($m[1], '-');
        }

        // 5. Generic hyphenated ID, license, or plate code (e.g., ABC-1234, LTO-2024-001)
        if (preg_match('/\b([A-Z]{1,5}\d{0,4}-[A-Z0-9]{2,7}(?:-[A-Z0-9]{2,7})?)\b/', $text, $m)) {
            return $m[1];
        }

        return '';
    }

    private function extractProfileFromOcr(string $text, string $detectedLicense, string $idType = 'license'): array
    {
        $firstName = '';
        $lastName = '';
        $dob = '';
        $address = '';

        if ($text !== '') {
            // 1. Extract Date of Birth (YYYY/MM/DD or YYYY-MM-DD or MM/DD/YYYY)
            if (preg_match('/\b(19\d{2}|20[0-1]\d)[\/\-](0[1-9]|1[0-2])[\/\-](0[1-9]|[12]\d|3[01])\b/', $text, $dm)) {
                $dob = "{$dm[1]}-{$dm[2]}-{$dm[3]}";
            } elseif (preg_match('/\b(0[1-9]|1[0-2])[\/\-](0[1-9]|[12]\d|3[01])[\/\-](19\d{2}|20[0-1]\d)\b/', $text, $dm)) {
                $dob = "{$dm[3]}-{$dm[1]}-{$dm[2]}";
            }

            // 2. Extract Name (Supports LTO "LASTNAME, FIRSTNAME" AND School/Valid ID "FIRSTNAME M. LASTNAME")
            $ignoreWords = [
                'REPUBLIC', 'PHILIPPINES', 'DEPARTMENT', 'TRANSPORTATION', 'LAND', 'OFFICE', 'DRIVER',
                'LICENSE', 'NON-PROFESSIONAL', 'PROFESSIONAL', 'NATIONALITY', 'ADDRESS', 'BIRTH', 'WEIGHT',
                'HEIGHT', 'BLOOD', 'RESTRICTIONS', 'CONDITIONS', 'EXPIRATION', 'AGENCY', 'UNIVERSITY',
                'COLLEGE', 'SCHOOL', 'INSTITUTE', 'STATE', 'MINDORO', 'BONGABONG', 'STUDENT', 'CAMPUS',
                'BACHELOR', 'SCIENCE', 'TECHNOLOGY', 'INFORMATION', 'EDUCATION', 'SECONDARY', 'NATIONAL',
                'IDENTIFICATION', 'CARD', 'SIGNATURE', 'GUARDIAN', 'EMERGENCY', 'CONTACT', 'BARANGAY',
            ];
            $lines = array_values(array_filter(array_map('trim', preg_split('/\r\n|\r|\n/', $text))));

            foreach ($lines as $line) {
                if (str_contains($line, ',')) {
                    $upper = strtoupper($line);
                    $skip = false;
                    foreach ($ignoreWords as $w) {
                        if (str_contains($upper, $w)) {
                            $skip = true;
                            break;
                        }
                    }
                    if (!$skip && preg_match('/^([A-Z\s\-]{2,30}),\s*([A-Z\s\-]{2,40})/', $upper, $nm)) {
                        $lastName = ucwords(strtolower(trim($nm[1])));
                        $firstParts = preg_split('/\s+/', trim($nm[2]));
                        if (count($firstParts) > 1 && strlen(end($firstParts)) >= 2) {
                            $firstName = ucwords(strtolower(implode(' ', array_slice($firstParts, 0, max(1, count($firstParts) - 1)))));
                        } else {
                            $firstName = ucwords(strtolower(trim($nm[2])));
                        }
                        break;
                    }
                }
            }

            // Fallback for School IDs & Valid IDs formatted as "FIRSTNAME M. LASTNAME" without comma
            if ($firstName === '' && $lastName === '') {
                foreach ($lines as $line) {
                    $upper = trim(preg_replace('/^(NAME|STUDENT\s*NAME|FULL\s*NAME)[:\s]+/i', '', strtoupper($line)));
                    if (strlen($upper) < 5 || strlen($upper) > 45 || preg_match('/\d/', $upper)) {
                        continue;
                    }
                    $skip = false;
                    foreach ($ignoreWords as $w) {
                        if (str_contains($upper, $w)) {
                            $skip = true;
                            break;
                        }
                    }
                    if ($skip) {
                        continue;
                    }
                    if (preg_match('/^([A-Z]{2,20}(?:\s+[A-Z]{2,20})?)(?:\s+[A-Z]\.?)?\s+([A-Z]{2,25})$/', $upper, $nm)) {
                        $firstName = ucwords(strtolower(trim($nm[1])));
                        $lastName = ucwords(strtolower(trim($nm[2])));
                        break;
                    }
                }
            }

            // 3. Extract Address if line mentions BRGY, ST, POBLACION, BONGABONG, MINDORO
            foreach ($lines as $line) {
                if (preg_match('/\b(BRGY|BARANGAY|POBLACION|BONGABONG|MINDORO|STREET|PUROK|SITIO)\b/i', $line)) {
                    $address = ucwords(strtolower(trim($line)));
                    break;
                }
            }
        }

        return [
            'first_name' => $firstName,
            'last_name' => $lastName,
            'license_number' => $detectedLicense,
            'date_of_birth' => $dob ?: '1995-01-01',
            'address' => $address ?: 'Bongabong, Oriental Mindoro',
        ];
    }
}
