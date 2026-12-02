<?php
namespace App\Http\Controllers;

use App\Models\Driver;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function officerLogin(Request $request): \Illuminate\Http\JsonResponse
    {
        $credentials = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        $credentials['role'] = 'officer';
        if (!Auth::guard('web')->attempt($credentials)) {
            throw ValidationException::withMessages(['email' => ['Use a valid TMO officer account.']]);
        }
        $request->session()->regenerate();
        return response()->json(['data' => Auth::guard('web')->user()])->header('Cache-Control', 'no-store');
    }
    public function login(Request $request)
    {
        $credentials = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        if (!Auth::attempt($credentials)) {
            throw ValidationException::withMessages(['email' => ['The provided credentials are incorrect.']]);
        }
        if (!in_array($request->user()->role, ['admin', 'cashier', 'driver'], true)) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
            abort(403, 'TMO officers must use the mobile app.');
        }
        $request->session()->regenerate();
        $user = $request->user();
        if ($user->role === 'driver') {
            $user->load('driver');
        }
        return response()->json(['data' => $user]);
    }
    public function logout(Request $request)
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();
        return response()->noContent();
    }

    public function googleRedirect(Request $request)
    {
        $clientId = config('services.google.client_id');
        $clientSecret = config('services.google.client_secret');
        $from = $request->query('from') === 'login' ? '/login' : '/register';

        if (!$clientId || !$clientSecret) {
            return redirect($from . '?google_error=not_configured');
        }

        $state = Str::random(40);
        $request->session()->put('google_oauth_state', $state);
        $request->session()->put('google_oauth_from', $from);

        $params = http_build_query([
            'client_id' => $clientId,
            'redirect_uri' => config('services.google.redirect'),
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'access_type' => 'online',
            'prompt' => 'select_account',
        ]);

        return redirect('https://accounts.google.com/o/oauth2/v2/auth?' . $params);
    }

    public function googleCallback(Request $request)
    {
        $from = $request->session()->pull('google_oauth_from', '/register');
        $expectedState = $request->session()->pull('google_oauth_state');

        if ($request->filled('error') || !$request->filled('code')) {
            return redirect($from . '?google_error=cancelled');
        }

        if (!$expectedState || !hash_equals((string) $expectedState, (string) $request->query('state', ''))) {
            return redirect($from . '?google_error=invalid_state');
        }

        $tokenResponse = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'code' => $request->query('code'),
            'client_id' => config('services.google.client_id'),
            'client_secret' => config('services.google.client_secret'),
            'redirect_uri' => config('services.google.redirect'),
            'grant_type' => 'authorization_code',
        ]);

        if (!$tokenResponse->ok() || !($accessToken = $tokenResponse->json('access_token'))) {
            return redirect($from . '?google_error=token_failed');
        }

        $profileResponse = Http::withToken($accessToken)
            ->get('https://www.googleapis.com/oauth2/v3/userinfo');

        if (!$profileResponse->ok() || !($email = strtolower(trim((string) $profileResponse->json('email'))))) {
            return redirect($from . '?google_error=profile_failed');
        }

        $givenName = trim((string) ($profileResponse->json('given_name') ?: 'Driver'));
        $familyName = trim((string) ($profileResponse->json('family_name') ?: 'Account'));
        $fullName = trim((string) ($profileResponse->json('name') ?: "{$givenName} {$familyName}"));

        $user = User::where('email', $email)->first();

        if (!$user) {
            $user = DB::transaction(function () use ($email, $givenName, $familyName, $fullName) {
                $driver = Driver::create([
                    'first_name' => $givenName,
                    'last_name' => $familyName,
                    'license_number' => null,
                    'phone' => null,
                    'address' => null,
                    'date_of_birth' => null,
                    'license_expiry_date' => null,
                    'status' => 'pending',
                ]);

                return User::create([
                    'name' => $fullName,
                    'email' => $email,
                    'password' => Str::random(32),
                    'role' => 'driver',
                    'driver_id' => $driver->id,
                ]);
            });
        } elseif ($user->role === 'officer' && !$user->driver_id) {
            DB::transaction(function () use ($user, $givenName, $familyName) {
                $driver = Driver::create([
                    'first_name' => $givenName,
                    'last_name' => $familyName,
                    'license_number' => null,
                    'phone' => null,
                    'address' => null,
                    'date_of_birth' => null,
                    'license_expiry_date' => null,
                    'status' => 'approved',
                ]);
                $user->update(['driver_id' => $driver->id]);
            });
            $user->refresh();
        } elseif (!in_array($user->role, ['admin', 'cashier', 'driver', 'officer'], true)) {
            return redirect('/login?google_error=role_not_allowed');
        }

        Auth::guard('web')->login($user, true);
        $request->session()->regenerate();

        if ($user->role === 'cashier') {
            return redirect('/cashier');
        }
        if ($user->role === 'admin') {
            return redirect('/');
        }
        return redirect('/driver-portal');
    }
}
