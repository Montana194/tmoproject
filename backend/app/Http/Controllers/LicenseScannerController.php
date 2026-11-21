<?php

namespace App\Http\Controllers;

use App\Models\Driver;
use Illuminate\Http\Request;

class LicenseScannerController extends Controller
{
    public function scan(Request $request)
    {
        $input = $request->validate([
            'raw_text' => ['nullable', 'string', 'max:5000'],
            'license_number' => ['nullable', 'string', 'max:100'],
        ]);

        $rawText = strtoupper(trim($input['raw_text'] ?? ''));
        $manualLicense = strtoupper(trim($input['license_number'] ?? ''));

        $detectedLicense = $manualLicense ?: $this->extractLicenseNumber($rawText);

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

            // 2. Partial license match if no exact match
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
                'detected_license' => $detectedLicense ?: null,
                'driver' => $driver,
                'repeat_offender' => $driver ? $driver->tickets_count >= 2 : false,
                'matches' => $driver ? [$driver] : $matches->values(),
                'scan_status' => $driver ? 'matched' : ($matches->isNotEmpty() ? 'multiple_matches' : 'not_found'),
            ],
        ]);
    }

    private function extractLicenseNumber(string $text): string
    {
        if ($text === '') {
            return '';
        }

        // Standard Philippine LTO Driver's License format (e.g., D01-23-456789 or N01 23 456789)
        if (preg_match('/\b([A-Z]\d{2})[-\s]?(\d{2})[-\s]?(\d{6})\b/', $text, $m)) {
            return "{$m[1]}-{$m[2]}-{$m[3]}";
        }

        // Generic hyphenated license or plate code (e.g., ABC-1234, LTO-2024-001)
        if (preg_match('/\b([A-Z]{1,4}\d{0,2}-[A-Z0-9]{2,6}(?:-[A-Z0-9]{2,6})?)\b/', $text, $m)) {
            return $m[1];
        }

        return '';
    }
}
