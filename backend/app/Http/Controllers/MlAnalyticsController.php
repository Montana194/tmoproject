<?php

namespace App\Http\Controllers;

use App\Models\Driver;
use App\Services\TrafficMlService;
use Illuminate\Http\JsonResponse;

class MlAnalyticsController extends Controller
{
    public function insights(TrafficMlService $ml): JsonResponse
    {
        return response()->json([
            'data' => $ml->generateInsights(),
        ]);
    }

    public function driverRisk(Driver $driver, TrafficMlService $ml): JsonResponse
    {
        return response()->json([
            'data' => $ml->predictSingleDriver($driver),
        ]);
    }
}
