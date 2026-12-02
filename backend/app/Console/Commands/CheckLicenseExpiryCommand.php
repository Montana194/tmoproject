<?php

namespace App\Console\Commands;

use App\Services\LicenseExpiryNotificationService;
use Illuminate\Console\Command;

class CheckLicenseExpiryCommand extends Command
{
    protected $signature = 'licenses:check-expiry';
    protected $description = 'Send 1-month and 1-week license expiration SMS reminders to drivers';

    public function handle(LicenseExpiryNotificationService $service): int
    {
        $result = $service->checkAndNotify();
        $this->info("Checked license expiries: {$result['sent_1_month']} 1-month alert(s), {$result['sent_1_week']} 1-week urgent alert(s) sent.");
        return self::SUCCESS;
    }
}
