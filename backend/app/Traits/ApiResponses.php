<?php

namespace App\Traits;

trait ApiResponses
{
    protected function ok(string $message, mixed $data = [])
    {
        return $this->success($message, $data, 200);
    }

    protected function success(string $message, mixed $data = [], int $statusCode = 200)
    {
        return response()->json([
            'data' => $data,
            'message' => $message,
            'status' => $statusCode,
        ], $statusCode);
    }

    protected function error(string|array $errors = [], ?int $statusCode = null)
    {
        if (is_string($errors)) {
            return response()->json([
                'message' => $errors,
                'status' => $statusCode ?? 400,
            ], $statusCode ?? 400);
        }

        return response()->json([
            'errors' => $errors,
        ], $statusCode ?? 400);
    }

    protected function notAuthorized(string $message = 'You are not authorized to perform this action.')
    {
        return $this->error([
            'status' => 403,
            'message' => $message,
            'source' => '',
        ], 403);
    }
}
