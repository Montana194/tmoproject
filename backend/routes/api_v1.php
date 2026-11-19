<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DriverController;
use App\Http\Controllers\Api\V1\DriverTicketsController;
use App\Http\Controllers\Api\V1\TicketController;
use App\Http\Controllers\Api\V1\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'status' => 200,
    'version' => 'v1',
    'service' => 'TrafficGuard Bongabong TMO API',
]));

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->name('v1.')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::apiResource('tickets', TicketController::class)->except(['update']);
    Route::put('tickets/{ticket}', [TicketController::class, 'replace']);
    Route::patch('tickets/{ticket}', [TicketController::class, 'update']);
    Route::apiResource('drivers', DriverController::class)->only(['index', 'show']);
    Route::apiResource('drivers.tickets', DriverTicketsController::class)->except(['update']);
    Route::put('drivers/{driver}/tickets/{ticket}', [DriverTicketsController::class, 'replace']);
    Route::patch('drivers/{driver}/tickets/{ticket}', [DriverTicketsController::class, 'update']);

    Route::apiResource('users', UserController::class)->except(['update']);
    Route::put('users/{user}', [UserController::class, 'replace']);
    Route::patch('users/{user}', [UserController::class, 'update']);
});
