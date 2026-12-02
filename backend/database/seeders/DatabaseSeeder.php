<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $email = getenv('TRAFFICGUARD_ADMIN_EMAIL');
        $password = getenv('TRAFFICGUARD_ADMIN_PASSWORD');
        if (!$email || !filter_var($email, FILTER_VALIDATE_EMAIL) || !$password || strlen($password) < 12) {
            throw new \RuntimeException('Set TRAFFICGUARD_ADMIN_EMAIL and TRAFFICGUARD_ADMIN_PASSWORD (at least 12 characters) before seeding.');
        }
        User::firstOrCreate(['email' => $email], ['name' => 'TrafficGuard Administrator', 'password' => $password, 'role' => 'admin']);

        $defaultOfficers = [
            ['name' => 'SPO1 Juan Dela Cruz', 'email' => 'officer.delacruz@trafficguard.local', 'password' => 'Officer123!', 'role' => 'officer'],
            ['name' => 'PO3 Maria Santos', 'email' => 'officer.santos@trafficguard.local', 'password' => 'Officer123!', 'role' => 'officer'],
            ['name' => 'PO2 Ricardo Dalisay', 'email' => 'officer.dalisay@trafficguard.local', 'password' => 'Officer123!', 'role' => 'officer'],
            ['name' => 'PO1 Pedro Penduko', 'email' => 'officer.penduko@trafficguard.local', 'password' => 'Officer123!', 'role' => 'officer'],
        ];

        foreach ($defaultOfficers as $officer) {
            User::firstOrCreate(['email' => $officer['email']], $officer);
        }

        User::firstOrCreate(
            ['email' => 'cashier@bongabong.gov.ph'],
            ['name' => 'TMO Municipal Cashier', 'password' => 'Cashier123!', 'role' => 'cashier']
        );
    }
}
