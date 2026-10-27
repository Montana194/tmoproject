<?php
// Run from the backend folder: php create-admin.php
require __DIR__.'/vendor/autoload.php';
$app = require __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$email = Laravel\Prompts\text(label: 'Administrator email', required: true, validate: fn ($value) => filter_var($value, FILTER_VALIDATE_EMAIL) ? null : 'Enter a valid email address.');
$password = Laravel\Prompts\password(label: 'Password (at least 12 characters)', required: true, validate: fn ($value) => strlen($value) >= 12 ? null : 'Use at least 12 characters.');
if (App\Models\User::where('email', $email)->exists()) {
    Laravel\Prompts\error('That account already exists. No changes made.');
    exit(1);
}
putenv('TRAFFICGUARD_ADMIN_EMAIL='.$email);
putenv('TRAFFICGUARD_ADMIN_PASSWORD='.$password);
(new Database\Seeders\DatabaseSeeder)->run();
Laravel\Prompts\info('Administrator created. Sign in at http://localhost:3000.');
