<?php

// Local MySQL integration check; deletes only its generated test accounts/tokens.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (!app()->environment('local')) throw new RuntimeException('Run only in the local environment.');
$suffix = bin2hex(random_bytes(8));
$password = bin2hex(random_bytes(20));
$admin = App\Models\User::create(['name' => 'Temporary officer setup check', 'email' => "admin-$suffix@example.test", 'password' => $password, 'role' => 'admin']);
$officerEmail = "officer-$suffix@example.test";
$cookie = tempnam(sys_get_temp_dir(), 'trafficguard-mobile-');
$xsrf = '';
$count = 0;
$request = function (string $method, string $path, int $expected, ?array $body = null, bool $web = true, string $bearer = '') use ($cookie, &$xsrf, &$count): array {
    $headers = ['Accept: application/json', 'Content-Type: application/json'];
    if ($web) {
        $headers[] = 'Origin: http://localhost:3000';
        $headers[] = 'Referer: http://localhost:3000/';
        if ($xsrf) $headers[] = 'X-XSRF-TOKEN: '.$xsrf;
    }
    if ($bearer) $headers[] = 'Authorization: Bearer '.$bearer;
    $ch = curl_init('http://localhost:8000'.$path);
    curl_setopt_array($ch, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_HTTPHEADER => $headers, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15]);
    if ($web) curl_setopt_array($ch, [CURLOPT_COOKIEFILE => $cookie, CURLOPT_COOKIEJAR => $cookie]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    $raw = curl_exec($ch);
    if ($raw === false) throw new RuntimeException(curl_error($ch));
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    foreach (curl_getinfo($ch, CURLINFO_COOKIELIST) ?: [] as $line) {
        $parts = explode("\t", $line);
        if (($parts[5] ?? '') === 'XSRF-TOKEN') $xsrf = urldecode($parts[6]);
    }
    curl_close($ch);
    if ($status !== $expected) throw new RuntimeException("$method $path: expected $expected, received $status");
    echo "PASS $method $path ($status)\n";
    $count++;
    return json_decode($raw, true) ?? [];
};
try {
    $request('GET', '/api/officers', 401);
    $request('GET', '/sanctum/csrf-cookie', 204);
    $request('POST', '/api/login', 200, ['email' => $admin->email, 'password' => $password]);
    $payload = ['name' => 'Temporary mobile officer check', 'email' => $officerEmail, 'password' => $password, 'password_confirmation' => $password];
    $created = $request('POST', '/api/officers', 201, $payload);
    if (($created['data']['role'] ?? '') !== 'officer' || isset($created['data']['password'])) throw new RuntimeException('Unexpected officer data.');
    $request('GET', '/api/officers?search='.$officerEmail, 200);
    $request('POST', '/api/officers', 422, $payload);
    $request('POST', '/api/officers', 422, [...$payload, 'email' => "other-$suffix@example.test", 'role' => 'admin']);
    $request('GET', '/api/mobile/user', 403); // An administrator session cannot act as a mobile token.
    $request('POST', '/api/logout', 204);
    $request('POST', '/api/login', 403, ['email' => $officerEmail, 'password' => $password]);
    $request('GET', '/api/user', 401);
    $request('POST', '/api/mobile/login', 403, ['email' => $admin->email, 'password' => $password, 'device_name' => 'Test phone'], false);
    $mobile = $request('POST', '/api/mobile/login', 200, ['email' => $officerEmail, 'password' => $password, 'device_name' => 'Test phone'], false);
    $bearer = $mobile['data']['token'];
    $request('GET', '/api/mobile/user', 200, null, false, $bearer);
    $request('GET', '/api/mobile/drivers', 200, null, false, $bearer);
    $request('GET', '/api/officers', 403, null, false, $bearer);
    $request('GET', '/api/drivers', 403, null, false, $bearer);
    $request('POST', '/api/officers', 403, $payload, false, $bearer);
    $request('POST', '/api/mobile/logout', 204, null, false, $bearer);
    $request('GET', '/api/mobile/user', 401, null, false, $bearer);
    echo "$count officer/mobile HTTP checks passed.\n";
} finally {
    foreach (App\Models\User::whereIn('email', [$admin->email, $officerEmail])->get() as $user) {
        $user->tokens()->delete();
        Illuminate\Support\Facades\DB::table('sessions')->where('user_id', $user->id)->delete();
        $user->delete();
    }
    @unlink($cookie);
}
