<?php

use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json([
    'status' => 200,
    'version' => 'v1',
    'service' => 'TrafficGuard Bongabong TMO API',
]));
