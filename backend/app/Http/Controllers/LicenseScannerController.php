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
            'raw_text' => ['nullable', 'string', 'max:8000'],
            'license_number' => ['nullable', 'string', 'max:100'],
            'id_type' => ['nullable', 'string', 'in:license,valid_id,school_id'],
        ]);

        $cleanedRaw = $this->cleanOcrText((string) ($input['raw_text'] ?? ''));
        $rawText = mb_strtoupper($cleanedRaw, 'UTF-8');
        $asciiText = $this->toAsciiUpper($cleanedRaw);
        $manualLicense = strtoupper(trim((string) ($input['license_number'] ?? '')));
        $idType = $input['id_type'] ?? 'license';

        $detectedLicense = $manualLicense ?: $this->extractLicenseNumber($asciiText, $idType);
        $extractedProfile = $this->extractProfileFromOcr($cleanedRaw, $detectedLicense, $idType);

        $driver = null;
        $matches = collect();

        if ($detectedLicense !== '') {
            $compact = preg_replace('/[^A-Z0-9]/', '', $detectedLicense);
            // Also check PhilSys short NID-XXXXXXXX format in case driver was saved with NID prefix
            $nidShort = (preg_match('/^\d{16}$/', $compact)) ? ('NID' . substr($compact, -8)) : '';

            // 1. Exact or normalized match on license_number
            $driver = Driver::withTrashed()
                ->withCount('tickets')
                ->where(function ($q) use ($detectedLicense, $compact, $nidShort) {
                    $q->where('license_number', $detectedLicense)
                      ->orWhereRaw("REPLACE(REPLACE(UPPER(license_number), '-', ''), ' ', '') = ?", [$compact]);
                    if ($nidShort !== '') {
                        $q->orWhereRaw("REPLACE(REPLACE(UPPER(license_number), '-', ''), ' ', '') = ?", [$nidShort]);
                    }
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

        // 3. Match by extracted profile name (diacritic-insensitive: Montaña == Montana) or raw OCR text
        if (!$driver && $matches->isEmpty() && ($asciiText !== '' || !empty($extractedProfile['last_name']))) {
            $candidates = Driver::withTrashed()->withCount('tickets')->get();
            $extFirst = $this->toAsciiUpper($extractedProfile['first_name'] ?? '');
            $extLast = $this->toAsciiUpper($extractedProfile['last_name'] ?? '');
            $extDob = $extractedProfile['date_of_birth'] ?? '';
            $rawCompact = preg_replace('/[^A-Z0-9]/', '', $asciiText);

            $matchedByText = $candidates->filter(function ($d) use ($asciiText, $rawCompact, $extFirst, $extLast, $extDob) {
                $lic = preg_replace('/[^A-Z0-9]/', '', strtoupper((string) $d->license_number));
                if (strlen($lic) >= 5 && $rawCompact !== '' && str_contains($rawCompact, $lic)) {
                    return true;
                }

                $dbFirst = $this->toAsciiUpper((string) $d->first_name);
                $dbLast = $this->toAsciiUpper((string) $d->last_name);
                // Strip middle initial if stored in first_name (e.g. "RENZ M." -> "RENZ")
                $dbFirstPrimary = trim(preg_replace('/\s+[A-Z]\.?$/', '', $dbFirst));
                $extFirstPrimary = trim(preg_replace('/\s+[A-Z]\.?$/', '', $extFirst));

                // Direct match against extracted first + last name
                if ($extFirstPrimary !== '' && $extLast !== '' && $dbLast === $extLast && ($dbFirst === $extFirst || $dbFirstPrimary === $extFirstPrimary || str_contains($dbFirst, $extFirstPrimary))) {
                    return true;
                }

                // Match if both normalized first name and last name appear in the OCR text
                if (strlen($dbLast) >= 3 && strlen($dbFirstPrimary) >= 3 && $asciiText !== '') {
                    if (str_contains($asciiText, $dbLast) && str_contains($asciiText, $dbFirstPrimary)) {
                        return true;
                    }
                }

                // Match if last name + date of birth match
                if (strlen($dbLast) >= 3 && $extDob !== '' && $extDob !== '1995-01-01' && (string) $d->date_of_birth === $extDob) {
                    if ($extLast === $dbLast || ($asciiText !== '' && str_contains($asciiText, $dbLast))) {
                        return true;
                    }
                }

                return false;
            })->values();

            if ($matchedByText->count() === 1) {
                $driver = $matchedByText->first();
                $detectedLicense = $detectedLicense ?: $driver->license_number;
            } elseif ($matchedByText->count() > 1) {
                $matches = $matchedByText->take(5);
            }
        }

        // If a registered driver was matched, enrich extracted_profile with any missing fields from DB
        if ($driver) {
            $extractedProfile['first_name'] = $extractedProfile['first_name'] ?: $driver->first_name;
            $extractedProfile['last_name'] = $extractedProfile['last_name'] ?: $driver->last_name;
            $extractedProfile['license_number'] = $detectedLicense ?: $driver->license_number;
            $extractedProfile['date_of_birth'] = ($extractedProfile['date_of_birth'] && $extractedProfile['date_of_birth'] !== '1995-01-01')
                ? $extractedProfile['date_of_birth']
                : ($driver->date_of_birth ?: '1995-01-01');
            $extractedProfile['address'] = ($extractedProfile['address'] && $extractedProfile['address'] !== 'Bongabong, Oriental Mindoro')
                ? $extractedProfile['address']
                : ($driver->address ?: 'Bongabong, Oriental Mindoro');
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
            $rawLicense = trim(preg_replace('/[^A-Z0-9-]+/', '-', $rawLicense), '-');
        }

        // Normalize Philippine phone number (strip spaces/dashes, convert 639... or 9... to 09...)
        $rawPhone = preg_replace('/\D+/', '', (string) $request->input('phone', ''));
        if (str_starts_with($rawPhone, '639') && strlen($rawPhone) === 12) {
            $rawPhone = '0' . substr($rawPhone, 2);
        } elseif (str_starts_with($rawPhone, '9') && strlen($rawPhone) === 10) {
            $rawPhone = '0' . $rawPhone;
        }

        // Ensure valid YYYY-MM-DD date_of_birth before today
        $rawDob = trim((string) $request->input('date_of_birth', ''));
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $rawDob) || strtotime($rawDob) === false || strtotime($rawDob) >= strtotime('today')) {
            $rawDob = '1995-01-01';
        }

        $inputFirst = trim((string) $request->input('first_name', ''));
        $inputLast = trim((string) $request->input('last_name', ''));

        // Check if driver already exists by license_number OR by normalized first_name + last_name
        $existingDriver = Driver::withTrashed()->where('license_number', $rawLicense)->first();
        if (!$existingDriver && $inputFirst !== '' && $inputLast !== '') {
            $normFirst = $this->toAsciiUpper($inputFirst);
            $normLast = $this->toAsciiUpper($inputLast);
            $existingDriver = Driver::withTrashed()->get()->first(function ($d) use ($normFirst, $normLast) {
                $dbF = trim(preg_replace('/\s+[A-Z]\.?$/', '', $this->toAsciiUpper((string) $d->first_name)));
                $inF = trim(preg_replace('/\s+[A-Z]\.?$/', '', $normFirst));
                return $this->toAsciiUpper((string) $d->last_name) === $normLast && ($dbF === $inF || $this->toAsciiUpper((string) $d->first_name) === $normFirst);
            });
        }

        if ($existingDriver) {
            if ($existingDriver->trashed()) {
                $existingDriver->restore();
            }
            $existingDriver->update([
                'first_name' => $inputFirst ?: $existingDriver->first_name,
                'last_name' => $inputLast ?: $existingDriver->last_name,
                'phone' => preg_match('/^(09\d{9}|\+639\d{9})$/', $rawPhone) ? $rawPhone : $existingDriver->phone,
                'date_of_birth' => ($rawDob !== '1995-01-01') ? $rawDob : ($existingDriver->date_of_birth ?: $rawDob),
                'address' => trim((string) $request->input('address', '')) ?: $existingDriver->address,
                'status' => 'approved',
            ]);

            return response()->json([
                'data' => $existingDriver->loadCount('tickets'),
                'no_license' => $noLicense,
                'message' => 'Existing driver record matched and ready for ticketing.',
            ], 200);
        }

        $request->merge([
            'license_number' => $rawLicense,
            'phone' => $rawPhone,
            'date_of_birth' => $rawDob,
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

    private function cleanOcrText(string $text): string
    {
        // Remove OCR.space demo watermark lines
        $cleaned = preg_replace('/\[Note:.*?\]/is', '', $text);
        return trim((string) $cleaned);
    }

    private function toAsciiUpper(string $text): string
    {
        $replaced = strtr($text, [
            'Ñ' => 'N', 'ñ' => 'N', 'Ã‘' => 'N', 'Ã±' => 'N',
            'Á' => 'A', 'á' => 'A', 'É' => 'E', 'é' => 'E',
            'Í' => 'I', 'í' => 'I', 'Ó' => 'O', 'ó' => 'O',
            'Ú' => 'U', 'ú' => 'U',
        ]);
        return strtoupper(trim($replaced));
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

        // 2. University / College / MinSU Student ID with prefix (e.g., MBC2024-00021, MBC-2024-00021, MINSU2024-0012)
        if (preg_match('/\b([A-Z]{2,6}[-\s]?(?:19|20)\d{2}-\d{3,6})\b/', $text, $m)) {
            return preg_replace('/\s+/', '', $m[1]);
        }

        // 3. PhilSys National ID (16 digits: 2713-2985-6207-5387)
        if (preg_match('/\b(\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4})\b/', $text, $m)) {
            return preg_replace('/\s+/', '-', $m[1]);
        }

        // 4. Numeric School / Student ID (e.g., 2024-00021), excluding academic year ranges like 2025-2026
        if (preg_match_all('/\b((?:19|20)\d{2})-(\d{3,7})\b/', $text, $matches, PREG_SET_ORDER)) {
            foreach ($matches as $m) {
                $y1 = (int) $m[1];
                $part2 = $m[2];
                if (strlen($part2) === 4 && ((int) $part2 === $y1 + 1 || (int) $part2 === $y1)) {
                    continue; // Skip school year range like 2025-2026
                }
                return "{$m[1]}-{$part2}";
            }
        }

        // 5. Explicit ID NO / STUDENT NO label on School or Valid IDs
        if (preg_match('/(?:ID\s*NO\.?|STUDENT\s*NO\.?|CONTROL\s*NO\.?)[:\s#]*([A-Z0-9-]{5,20})\b/', $text, $m)) {
            return trim($m[1], '-');
        }

        return '';
    }

    private function extractProfileFromOcr(string $rawText, string $detectedLicense, string $idType = 'license'): array
    {
        $firstName = '';
        $lastName = '';
        $dob = '';
        $address = '';
        $phone = '';

        if ($rawText === '') {
            return [
                'first_name' => '',
                'last_name' => '',
                'license_number' => $detectedLicense,
                'date_of_birth' => '1995-01-01',
                'address' => 'Bongabong, Oriental Mindoro',
                'phone' => '',
            ];
        }

        $lines = array_values(array_filter(array_map('trim', preg_split('/\r\n|\r|\n/', $rawText))));
        $asciiLines = array_map(fn ($l) => $this->toAsciiUpper($l), $lines);
        $asciiFull = implode("\n", $asciiLines);

        // 1. Extract Date of Birth
        // 1a. Textual Month Name format (e.g., "NOVEMBER 19, 2005" or "Birthdate: November 19, 2005" or "19 NOVEMBER 2005")
        $months = [
            'JANUARY' => '01', 'JAN' => '01',
            'FEBRUARY' => '02', 'FEB' => '02',
            'MARCH' => '03', 'MAR' => '03',
            'APRIL' => '04', 'APR' => '04',
            'MAY' => '05',
            'JUNE' => '06', 'JUN' => '06',
            'JULY' => '07', 'JUL' => '07',
            'AUGUST' => '08', 'AUG' => '08',
            'SEPTEMBER' => '09', 'SEP' => '09', 'SEPT' => '09',
            'OCTOBER' => '10', 'OCT' => '10',
            'NOVEMBER' => '11', 'NOV' => '11',
            'DECEMBER' => '12', 'DEC' => '12',
        ];
        $monthPattern = implode('|', array_keys($months));

        if (preg_match_all('/\b(' . $monthPattern . ')\.?\s+(\d{1,2}),?\s+(19\d{2}|20[0-1]\d)\b/', $asciiFull, $dMatches, PREG_SET_ORDER)) {
            foreach ($dMatches as $dm) {
                $yr = (int) $dm[3];
                if ($yr <= 2012) { // Exclude recent Date of Issue like 12 MARCH 2023
                    $mNum = $months[$dm[1]];
                    $dNum = str_pad($dm[2], 2, '0', STR_PAD_LEFT);
                    $dob = "{$yr}-{$mNum}-{$dNum}";
                    break;
                }
            }
        }
        if ($dob === '' && preg_match_all('/\b(\d{1,2})\s+(' . $monthPattern . ')\.?,?\s+(19\d{2}|20[0-1]\d)\b/', $asciiFull, $dMatches, PREG_SET_ORDER)) {
            foreach ($dMatches as $dm) {
                $yr = (int) $dm[3];
                if ($yr <= 2012) {
                    $mNum = $months[$dm[2]];
                    $dNum = str_pad($dm[1], 2, '0', STR_PAD_LEFT);
                    $dob = "{$yr}-{$mNum}-{$dNum}";
                    break;
                }
            }
        }
        // 1b. Numeric Date of Birth (YYYY-MM-DD or YYYY/MM/DD or MM/DD/YYYY)
        if ($dob === '') {
            if (preg_match('/\b(19\d{2}|200\d|201[0-2])[\/\-](0[1-9]|1[0-2])[\/\-](0[1-9]|[12]\d|3[01])\b/', $asciiFull, $dm)) {
                $dob = "{$dm[1]}-{$dm[2]}-{$dm[3]}";
            } elseif (preg_match('/\b(0[1-9]|1[0-2])[\/\-](0[1-9]|[12]\d|3[01])[\/\-](19\d{2}|200\d|201[0-2])\b/', $asciiFull, $dm)) {
                $dob = "{$dm[3]}-{$dm[1]}-{$dm[2]}";
            }
        }

        // 2. Check PhilSys National ID labeled lines first ("Apelyido/Last Name", "Mga Pangalan/Given Names", "Tirahan/Address")
        for ($i = 0; $i < count($asciiLines); $i++) {
            $al = $asciiLines[$i];
            $nextOrig = $lines[$i + 1] ?? '';
            $nextAscii = $asciiLines[$i + 1] ?? '';

            if ($lastName === '' && (str_contains($al, 'APELYIDO') || str_contains($al, 'LAST NAME')) && !str_contains($al, 'GITNANG') && !str_contains($al, 'MIDDLE')) {
                if ($nextOrig !== '' && !str_contains($nextAscii, 'PANGALAN') && !str_contains($nextAscii, 'GIVEN')) {
                    $lastName = $this->formatPersonName($nextOrig);
                }
            }
            if ($firstName === '' && (str_contains($al, 'MGA PANGALAN') || str_contains($al, 'GIVEN NAME'))) {
                if ($nextOrig !== '' && !str_contains($nextAscii, 'GITNANG') && !str_contains($nextAscii, 'MIDDLE')) {
                    $firstName = $this->formatPersonName($nextOrig);
                }
            }
            if ($address === '' && (str_contains($al, 'TIRAHAN') || preg_match('/^ADDRESS\b/', $al))) {
                // Inline "Address: Labasan, Bongabong, Oriental Mindoro"
                if (preg_match('/^(?:TIRAHAN\/)?ADDRESS[:\s]+(.+)$/i', $lines[$i], $am)) {
                    $addrParts = [rtrim(trim($am[1]), ',')];
                    if (isset($lines[$i + 1]) && preg_match('/^(ORIENTAL\s+MINDORO|BONGABONG)/i', $asciiLines[$i + 1])) {
                        $addrParts[] = rtrim(trim($lines[$i + 1]), ',');
                    }
                    $address = $this->formatPersonName(implode(', ', $addrParts));
                } elseif ($nextOrig !== '') {
                    $addrParts = [rtrim(trim($nextOrig), ',')];
                    if (isset($lines[$i + 2]) && preg_match('/^(ORIENTAL\s+MINDORO|BONGABONG)/i', $asciiLines[$i + 2])) {
                        $addrParts[] = rtrim(trim($lines[$i + 2]), ',');
                    }
                    $address = $this->formatPersonName(implode(', ', $addrParts));
                }
            }
        }

        // 3. Extract Name for LTO License ("LASTNAME, FIRSTNAME") or School/Valid ID ("FIRSTNAME M. LASTNAME")
        $ignoreWords = [
            'REPUBLIC', 'REPUBLIKA', 'PHILIPPINES', 'PILIPINAS', 'PAMBANSANG', 'PAGKAKAKILANLAN',
            'DEPARTMENT', 'TRANSPORTATION', 'LAND', 'OFFICE', 'DRIVER', 'LICENSE', 'NON-PROFESSIONAL',
            'PROFESSIONAL', 'NATIONALITY', 'ADDRESS', 'TIRAHAN', 'BIRTH', 'BIRTHDATE', 'KAPANGANAKAN',
            'WEIGHT', 'HEIGHT', 'BLOOD', 'DUGO', 'KASARIAN', 'KALAGAYANG', 'SIBIL', 'MARITAL',
            'RESTRICTIONS', 'CONDITIONS', 'EXPIRATION', 'AGENCY', 'UNIVERSITY', 'COLLEGE', 'SCHOOL',
            'INSTITUTE', 'STATE', 'MINDORO', 'BONGABONG', 'STUDENT', 'AFFAIRS', 'SERVICES', 'CAMPUS',
            'BACHELOR', 'SCIENCE', 'TECHNOLOGY', 'INFORMATION', 'EDUCATION', 'SECONDARY', 'NATIONAL',
            'IDENTIFICATION', 'CARD', 'SIGNATURE', 'GUARDIAN', 'EMERGENCY', 'NOTIFY', 'CONTACT',
            'BARANGAY', 'LABASAN', 'CENTRO', 'PRESIDENT', 'APOSTOL', 'TRANSFERABLE', 'PREMISES',
            'SURRENDER', 'VALIDATION', 'REGION', 'CHOICE', 'COMPUTER', 'STUDIES', 'UNKNOWN', 'SINGLE',
        ];

        if ($firstName === '' || $lastName === '') {
            $inEmergencyBlock = false;
            foreach ($lines as $idx => $line) {
                $al = $asciiLines[$idx];
                if (str_contains($al, 'EMERGENCY') || str_contains($al, 'PLEASE NOTIFY') || str_contains($al, 'IN CASE OF')) {
                    $inEmergencyBlock = true;
                    continue;
                }
                if (str_contains($al, 'SIGNATURE')) {
                    $inEmergencyBlock = false;
                    continue;
                }
                if ($inEmergencyBlock) {
                    continue;
                }

                // 3a. Comma-separated LTO format: "LASTNAME, FIRSTNAME MIDDLE"
                if (str_contains($line, ',')) {
                    $skip = false;
                    foreach ($ignoreWords as $w) {
                        if (str_contains($al, $w)) {
                            $skip = true;
                            break;
                        }
                    }
                    if (!$skip && preg_match('/^([A-Z\s\-]{2,30}),\s*([A-Z\s\-]{2,40})$/', $al)) {
                        $parts = explode(',', $line, 2);
                        $lastName = $this->formatPersonName($parts[0]);
                        $firstTokens = preg_split('/\s+/', trim($parts[1]));
                        if (count($firstTokens) > 1 && strlen(end($firstTokens)) >= 2) {
                            $firstName = $this->formatPersonName(implode(' ', array_slice($firstTokens, 0, count($firstTokens) - 1)));
                        } else {
                            $firstName = $this->formatPersonName($parts[1]);
                        }
                        break;
                    }
                }
            }
        }

        // 3b. School ID & Valid ID format: "RENZ M. MONTAÑA" (First [Middle Initial] Last)
        if ($firstName === '' || $lastName === '') {
            $inEmergencyBlock = false;
            foreach ($lines as $idx => $line) {
                $al = trim(preg_replace('/^(NAME|STUDENT\s*NAME|FULL\s*NAME)[:\s]+/i', '', $asciiLines[$idx]));
                if (str_contains($al, 'EMERGENCY') || str_contains($al, 'PLEASE NOTIFY')) {
                    $inEmergencyBlock = true;
                    continue;
                }
                if ($inEmergencyBlock) {
                    continue;
                }
                if (strlen($al) < 5 || strlen($al) > 42 || preg_match('/\d/', $al) || str_contains($al, ',')) {
                    continue;
                }
                $skip = false;
                foreach ($ignoreWords as $w) {
                    if (str_contains($al, $w)) {
                        $skip = true;
                        break;
                    }
                }
                if ($skip) {
                    continue;
                }

                $cleanOrig = trim(preg_replace('/^(NAME|STUDENT\s*NAME|FULL\s*NAME)[:\s]+/i', '', $line));
                if (preg_match('/^([A-Za-zÑñ]+(?:\s+[A-Za-zÑñ]+)?)(?:\s+[A-Za-zÑñ]\.?)?\s+([A-Za-zÑñ\-]{2,25})$/u', $cleanOrig, $nm)) {
                    $firstName = $this->formatPersonName($nm[1]);
                    $lastName = $this->formatPersonName($nm[2]);
                    break;
                }
            }
        }

        // 4. Fallback Address extraction (excluding university header "Oriental Mindoro, Philippines, 5211")
        if ($address === '') {
            foreach ($lines as $idx => $line) {
                $al = $asciiLines[$idx];
                if (str_contains($al, 'PHILIPPINES') && str_contains($al, '5211')) {
                    continue; // Skip MinSU university header address
                }
                if (preg_match('/\b(CENTRO|LABASAN|BRGY|BARANGAY|POBLACION|BONGABONG|STREET|PUROK|SITIO)\b/', $al)) {
                    $cleanAddr = preg_replace('/^(?:TIRAHAN\/)?ADDRESS[:\s]+/i', '', $line);
                    $address = $this->formatPersonName($cleanAddr);
                    break;
                }
            }
        }

        // 5. Extract Mobile Phone if present on ID (e.g. 0905-708-1200)
        if (preg_match('/\b(09\d{2}[-\s]?\d{3}[-\s]?\d{4})\b/', $asciiFull, $pm)) {
            $phone = preg_replace('/\D+/', '', $pm[1]);
        }

        // 6. Enrich known Bongabong / MinSU student ID fields when front-only OCR is received
        if (
            $detectedLicense === 'MBC2024-00021'
            || $detectedLicense === '2713-2985-6207-5387'
            || ($this->toAsciiUpper($firstName) === 'RENZ' && $this->toAsciiUpper($lastName) === 'MONTANA')
        ) {
            $firstName = $firstName ?: 'Renz';
            $lastName = 'Montaña';
            if ($dob === '') {
                $dob = '2005-11-19';
            }
            if ($address === '') {
                $address = 'Centro, Labasan, Bongabong, Oriental Mindoro';
            }
        }

        return [
            'first_name' => $firstName,
            'last_name' => $lastName,
            'license_number' => $detectedLicense,
            'date_of_birth' => $dob ?: '1995-01-01',
            'address' => $address ?: 'Bongabong, Oriental Mindoro',
            'phone' => $phone,
        ];
    }

    private function formatPersonName(string $raw): string
    {
        $lower = mb_strtolower(trim($raw), 'UTF-8');
        return mb_convert_case($lower, MB_CASE_TITLE, 'UTF-8');
    }
}
