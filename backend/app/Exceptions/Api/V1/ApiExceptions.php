<?php

namespace App\Exceptions\Api\V1;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

class ApiExceptions
{
    public static array $handlers = [
        AuthenticationException::class => 'handleAuthenticationException',
        AuthorizationException::class => 'handleAuthorizationException',
        AccessDeniedHttpException::class => 'handleAuthorizationException',
        ValidationException::class => 'handleValidationException',
        ModelNotFoundException::class => 'handleNotFoundException',
        NotFoundHttpException::class => 'handleNotFoundException',
    ];

    public static function handle(Throwable $e, Request $request): ?JsonResponse
    {
        if (!$request->is('api/v1/*')) {
            return null;
        }

        $className = get_class($e);

        if (array_key_exists($className, self::$handlers)) {
            $method = self::$handlers[$className];
            return self::$method($e, $request);
        }

        return response()->json([
            'error' => [
                'type' => class_basename($e),
                'status' => 500,
                'message' => config('app.debug') ? $e->getMessage() : 'Internal server error.',
            ],
        ], 500);
    }

    public static function handleAuthenticationException(AuthenticationException $e, Request $request): JsonResponse
    {
        return response()->json([
            'error' => [
                'type' => class_basename($e),
                'status' => 401,
                'message' => 'Unauthenticated. Please provide a valid Bearer token.',
            ],
        ], 401);
    }

    public static function handleAuthorizationException(Throwable $e, Request $request): JsonResponse
    {
        return response()->json([
            'error' => [
                'type' => class_basename($e),
                'status' => 403,
                'message' => $e->getMessage() ?: 'You are not authorized to perform this action.',
            ],
        ], 403);
    }

    public static function handleValidationException(ValidationException $e, Request $request): JsonResponse
    {
        $errors = [];

        foreach ($e->errors() as $key => $messages) {
            foreach ($messages as $message) {
                $errors[] = [
                    'status' => 422,
                    'message' => $message,
                    'source' => $key,
                ];
            }
        }

        return response()->json(['errors' => $errors], 422);
    }

    public static function handleNotFoundException(Throwable $e, Request $request): JsonResponse
    {
        return response()->json([
            'error' => [
                'type' => class_basename($e),
                'status' => 404,
                'message' => 'The requested resource could not be found.',
            ],
        ], 404);
    }
}
