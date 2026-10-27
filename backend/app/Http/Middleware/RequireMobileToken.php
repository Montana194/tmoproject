<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class RequireMobileToken
{
    public function handle(Request $request, Closure $next)
    {
        // Sanctum also accepts web sessions. Mobile routes must explicitly require a real token.
        $token = $request->user()?->currentAccessToken();
        abort_unless(
            $request->bearerToken() && $token instanceof PersonalAccessToken,
            403,
            'Use a mobile app access token to access this endpoint.'
        );
        abort_unless($token->can('mobile:access'), 403, 'This token does not permit mobile access.');

        return $next($request);
    }
}
