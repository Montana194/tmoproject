<?php
// Run the checked-in collection with temporary local credentials and no cloud reporting.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (!app()->environment('local')) throw new RuntimeException('Only run in the local environment.');
$suffix = bin2hex(random_bytes(8));
$license = 'POSTMAN-CHECK-'.strtoupper($suffix);
$password = bin2hex(random_bytes(20));
$user = App\Models\User::create(['name' => 'Temporary Postman Check', 'email' => "postman-$suffix@example.test", 'password' => $password, 'role' => 'admin']);
$path = tempnam(sys_get_temp_dir(), 'trafficguard-postman-');
try {
    $collection = json_decode(file_get_contents(__DIR__.'/../../postman/TrafficGuard.postman_collection.json'), true, flags: JSON_THROW_ON_ERROR);
    foreach ($collection['variable'] as &$variable) {
        if ($variable['key'] === 'email') $variable['value'] = $user->email;
        if ($variable['key'] === 'password') $variable['value'] = $password;
    }
    unset($variable);
    $collection['event'][0]['script']['exec'][0] = "pm.collectionVariables.set('license', '$license');";
    file_put_contents($path, json_encode($collection));
    $process = proc_open(['postman', 'collection', 'run', $path, '--no-report-events'], [0 => STDIN, 1 => STDOUT, 2 => STDERR], $pipes);
    if (!is_resource($process)) throw new RuntimeException('Could not start Postman CLI.');
    $status = proc_close($process);
} finally {
    App\Models\Driver::withTrashed()->where('license_number', $license)->forceDelete();
    Illuminate\Support\Facades\DB::table('sessions')->where('user_id', $user->id)->delete();
    $user->delete();
    @unlink($path);
}
exit($status);
