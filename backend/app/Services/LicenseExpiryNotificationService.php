<?php

namespace App\Services;

use App\Models\Driver;
use Illuminate\Support\Carbon;

class LicenseExpiryNotificationService
{
    public function __construct(private SmsGatewayService $sms)
    {
    }

    /**
     * Check all drivers for 1-month (8..31 days) and 1-week (0..7 days) license expiry
     * and dispatch SMS notifications automatically without duplicating alerts.
     */
    public function checkAndNotify(): array
    {
        $today = now('Asia/Manila')->startOfDay();
        $drivers = Driver::whereNotNull('license_expiry_date')->get();

        $sent1Month = 0;
        $sent1Week = 0;
        $upcoming = [];

        foreach ($drivers as $driver) {
            $status = $this->getDriverExpiryStatus($driver, $today);
            $days = $status['days_until_expiry'];
            if ($days === null) {
                continue;
            }

            $expiryFormatted = Carbon::parse($driver->license_expiry_date)->format('M d, Y');
            $driverName = trim("{$driver->first_name} {$driver->last_name}") ?: 'Motorist';

            // 1-Month Reminder (8 to 31 days before expiry)
            if ($days >= 8 && $days <= 31) {
                $upcoming[] = $this->formatUpcoming($driver, $status);
                if (is_null($driver->expiry_notified_1m_at) && !empty($driver->phone)) {
                    $msg = "BONGABONG TMO LICENSE REMINDER: Hi {$driverName}, your Driver's License ({$driver->license_number}) will expire in about 1 month on {$expiryFormatted}. Please renew at LTO before expiry to avoid citation.";
                    $this->sms->send($driver->phone, $msg);
                    $driver->update(['expiry_notified_1m_at' => now()]);
                    $sent1Month++;
                }
            }

            // 1-Week Urgent Reminder (0 to 7 days before expiry)
            if ($days >= 0 && $days <= 7) {
                $upcoming[] = $this->formatUpcoming($driver, $status);
                if (is_null($driver->expiry_notified_1w_at) && !empty($driver->phone)) {
                    $dayWord = $days === 0 ? 'TODAY' : ($days === 1 ? 'in 1 day' : "in {$days} days");
                    $msg = "URGENT BONGABONG TMO REMINDER: Hi {$driverName}, your Driver's License ({$driver->license_number}) expires {$dayWord} ({$expiryFormatted}). Renew immediately at LTO to avoid Driving with Expired License penalties.";
                    $this->sms->send($driver->phone, $msg);
                    $driver->update(['expiry_notified_1w_at' => now()]);
                    $sent1Week++;
                }
            }
        }

        return [
            'checked_at' => now('Asia/Manila')->toIso8601String(),
            'sent_1_month' => $sent1Month,
            'sent_1_week' => $sent1Week,
            'upcoming_expiries' => $upcoming,
        ];
    }

    public function getDriverExpiryStatus(Driver $driver, ?Carbon $referenceDay = null): array
    {
        if (!$driver->license_expiry_date) {
            return [
                'license_expiry_date' => null,
                'days_until_expiry' => null,
                'expiry_stage' => 'unset',
                'expiry_message' => 'No license expiration date on file yet.',
            ];
        }

        $today = $referenceDay ?? now('Asia/Manila')->startOfDay();
        $expiry = Carbon::parse($driver->license_expiry_date, 'Asia/Manila')->startOfDay();
        $days = (int) $today->diffInDays($expiry, false);

        if ($days < 0) {
            $stage = 'expired';
            $msg = 'Your driver’s license has EXPIRED (' . abs($days) . ' day(s) ago on ' . $expiry->format('M d, Y') . '). Please renew at LTO immediately before driving.';
        } elseif ($days <= 7) {
            $stage = '1_week';
            $msg = $days === 0
                ? 'URGENT: Your driver’s license expires TODAY (' . $expiry->format('M d, Y') . ').'
                : "URGENT (1-Week Reminder): Your driver’s license expires in {$days} day(s) on {$expiry->format('M d, Y')}.";
        } elseif ($days <= 31) {
            $stage = '1_month';
            $msg = "1-Month Reminder: Your driver’s license will expire in {$days} day(s) on {$expiry->format('M d, Y')}. Plan your LTO renewal early.";
        } else {
            $stage = 'valid';
            $msg = "Valid until {$expiry->format('M d, Y')} ({$days} days remaining).";
        }

        return [
            'license_expiry_date' => $expiry->format('Y-m-d'),
            'days_until_expiry' => $days,
            'expiry_stage' => $stage,
            'expiry_message' => $msg,
        ];
    }

    private function formatUpcoming(Driver $driver, array $status): array
    {
        return [
            'driver_id' => $driver->id,
            'driver_name' => trim("{$driver->first_name} {$driver->last_name}"),
            'license_number' => $driver->license_number,
            'phone' => $driver->phone,
            ...$status,
        ];
    }
}
