<?php
namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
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
}
