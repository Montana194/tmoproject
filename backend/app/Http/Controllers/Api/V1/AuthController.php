<?php

namespace App\Http\Controllers\Api\V1;

use App\Models\User;
use App\Permissions\V1\Abilities;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * @group Authentication
 *
 * Endpoints for authenticating and revoking Bearer tokens for TrafficGuard API v1.
 */
class AuthController extends ApiController
{
    /**
     * Login
     *
     * Authenticates an administrator or TMO officer and returns a Sanctum Bearer token with role-scoped abilities.
     *
     * @unauthenticated
     * @bodyParam email string required User email address. Example: admin@bongabong.gov.ph
     * @bodyParam password string required User password. Example: TrafficGuard2026
     */
    public function login(Request $request)
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        if (!Auth::attempt($credentials)) {
            return $this->error('Invalid credentials', 401);
        }

        $user = User::firstWhere('email', $credentials['email']);

        return $this->ok('Authenticated', [
            'token' => $user->createToken(
                'API token for ' . $user->email,
                Abilities::getAbilities($user),
                now()->addMonth()
            )->plainTextToken,
        ]);
    }

    /**
     * Logout
     *
     * Revokes the current Bearer token.
     *
     * @authenticated
     */
    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()?->delete();

        return $this->ok('Logged out successfully.');
    }
}
