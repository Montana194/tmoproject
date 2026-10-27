<?php
// Integration check against a running local API and its configured MySQL database.
require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
if (!app()->environment('local')) throw new RuntimeException('Only run this check in the local environment.');
$base = 'http://localhost:8000';
$email = 'http-check-'.bin2hex(random_bytes(6)).'@example.test';
$password = bin2hex(random_bytes(20));
$user = App\Models\User::create(['name' => 'Temporary HTTP Check', 'email' => $email, 'password' => $password, 'role' => 'admin']);
$cookie = tempnam(sys_get_temp_dir(), 'trafficguard-');
$license = 'HTTP-'.strtoupper(bin2hex(random_bytes(8)));
$driverId = null;
$token = '';
$count = 0;
function requestApi(string $method, string $path, ?array $body = null, bool $csrf = true): array {
    global $base, $cookie, $token;
    $ch = curl_init($base.$path);
    $headers = ['Accept: application/json', 'Content-Type: application/json', 'Origin: http://localhost:3000', 'Referer: http://localhost:3000/'];
    if ($csrf && $token) $headers[] = 'X-XSRF-TOKEN: '.$token;
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CUSTOMREQUEST => $method, CURLOPT_COOKIEJAR => $cookie, CURLOPT_COOKIEFILE => $cookie, CURLOPT_HTTPHEADER => $headers, CURLOPT_TIMEOUT => 15]);
    if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body));
    $raw = curl_exec($ch);
    if ($raw === false) throw new RuntimeException(curl_error($ch));
    $status = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    foreach (curl_getinfo($ch, CURLINFO_COOKIELIST) ?: [] as $line) {
        $parts = explode("\t", $line);
        if (($parts[5] ?? '') === 'XSRF-TOKEN') $token = urldecode($parts[6]);
    }
    curl_close($ch);
    return [$status, json_decode($raw, true), $raw];
}
function checkStatus(array $response, int $expected, string $name): array {
    global $count;
    if ($response[0] !== $expected) throw new RuntimeException("$name: expected $expected, received {$response[0]}. ".substr($response[2], 0, 500));
    echo "PASS $name ($expected)\n";
    $count++;
    return $response[1] ?? [];
}
try {
    checkStatus(requestApi('GET', '/api/drivers'), 401, 'Guest blocked');
    checkStatus(requestApi('POST', '/api/login', ['email' => $email, 'password' => $password], false), 419, 'Login requires CSRF');
    checkStatus(requestApi('GET', '/sanctum/csrf-cookie'), 204, 'CSRF cookie');
    checkStatus(requestApi('POST', '/api/login', ['email' => $email, 'password' => $password]), 200, 'Cookie login');
    checkStatus(requestApi('GET', '/api/user'), 200, 'Authenticated session');
    $payload = ['first_name' => 'HTTP', 'last_name' => 'Verification', 'license_number' => $license, 'phone' => '09171234567', 'address' => 'Test record, removed after verification', 'date_of_birth' => '1995-01-01'];
    checkStatus(requestApi('POST', '/api/drivers', $payload, false), 419, 'Mutation requires CSRF');
    $driver = checkStatus(requestApi('POST', '/api/drivers', $payload), 201, 'Create driver');
    $driverId = $driver['data']['id'];
    checkStatus(requestApi('GET', '/api/drivers?search='.$license), 200, 'Search drivers');
    checkStatus(requestApi('GET', "/api/drivers/$driverId"), 200, 'Read driver');
    checkStatus(requestApi('PUT', "/api/drivers/$driverId", [...$payload, 'first_name' => 'Updated']), 200, 'Update driver');
    checkStatus(requestApi('POST', '/api/drivers', $payload), 422, 'Duplicate license rejected');
    $user->update(['role' => 'officer']);
    checkStatus(requestApi('GET', '/api/drivers'), 403, 'Officer web read access denied');
    checkStatus(requestApi('DELETE', "/api/drivers/$driverId"), 403, 'Officer write denied');
    $user->update(['role' => 'admin']);
    checkStatus(requestApi('DELETE', "/api/drivers/$driverId"), 204, 'Deactivate driver');
    checkStatus(requestApi('GET', "/api/drivers/$driverId/tickets"), 200, 'Inactive driver history retained');
    checkStatus(requestApi('GET', '/api/dashboard'), 200, 'Dashboard');
    checkStatus(requestApi('POST', '/api/logout'), 204, 'Logout');
    checkStatus(requestApi('GET', '/api/user'), 401, 'Session invalidated');
    echo "$count HTTP checks passed against MySQL.\n";
} finally {
    App\Models\Driver::withTrashed()->where('license_number', $license)->forceDelete();
    Illuminate\Support\Facades\DB::table('sessions')->where('user_id', $user->id)->delete();
    $user->delete();
    @unlink($cookie);
}
