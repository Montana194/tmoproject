<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class MobileAuthController extends Controller
{
    public function login(Request $request)
    {
        $input = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string'],
            'device_name' => ['required', 'string', 'max:100'],
        ]);
        $user = User::whereRaw('LOWER(email) = ?', [strtolower(trim($input['email']))])->first();
        if (!$user || !Hash::check($input['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => ['The provided credentials are incorrect.']]);
        }
        abort_unless($user->role === 'officer', 403, 'Mobile access is reserved for TMO officers.');
        $expiresAt = now()->addDays(7);
        $token = DB::transaction(function () use ($user, $input, $expiresAt) {
            // Signing in again on a named device replaces that device's previous token.
            User::whereKey($user->id)->lockForUpdate()->first();
            $user->tokens()->where('name', $input['device_name'])->delete();
            return $user->createToken($input['device_name'], ['mobile:access'], $expiresAt);
        });

        return response()->json(['data' => [
            'user' => $user,
            'token' => $token->plainTextToken,
            'token_type' => 'Bearer',
            'expires_at' => $expiresAt->toIso8601String(),
        ]])->header('Cache-Control', 'no-store');
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }
}
