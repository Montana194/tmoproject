<?php

use App\Http\Controllers\AnnouncementController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CashierController;
use App\Http\Controllers\DriverController;
use App\Http\Controllers\DriverPortalController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\LicenseScannerController;
use App\Http\Controllers\MlAnalyticsController;
use App\Http\Controllers\OfficerController;
use App\Http\Controllers\MobileAuthController;
use App\Http\Controllers\TicketController;
use App\Http\Controllers\OperationsController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/drivers/register', [DriverController::class, 'register'])->middleware('throttle:10,1');

Route::middleware('web')->group(function () {
    Route::post('/officer/login', [AuthController::class, 'officerLogin'])->middleware('throttle:5,1')->name('officer.login');
    Route::prefix('officer')->middleware(['auth:web', 'role:officer'])->group(function () {
        Route::get('/user', fn (Request $request) => response()->json(['data' => $request->user()]));
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/dashboard', [OperationsController::class, 'mobileDashboard']);
        Route::get('/drivers', [DriverController::class, 'index']);
        Route::post('/scan-license', [LicenseScannerController::class, 'scan'])->middleware('throttle:30,1');
        Route::post('/quick-roadside-driver', [LicenseScannerController::class, 'quickCreate'])->middleware('throttle:30,1');
        Route::get('/drivers/{driver}', [DriverController::class, 'show'])->whereNumber('driver');
        Route::get('/drivers/{driver}/tickets', [DriverController::class, 'tickets'])->whereNumber('driver');
        Route::get('/tickets', [TicketController::class, 'index']);
        Route::post('/tickets', [TicketController::class, 'store'])->middleware('throttle:30,1');
        Route::get('/sms-relay/pending', [OperationsController::class, 'pendingSimRelay']);
        Route::post('/sms-relay/{notification}/confirm', [OperationsController::class, 'confirmSimRelay'])->whereNumber('notification');
    });
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1')->name('login');
    Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth:sanctum');
    Route::get('/auth/google/redirect', [AuthController::class, 'googleRedirect']);
    Route::get('/auth/google/callback', [AuthController::class, 'googleCallback']);
});

Route::middleware(['auth:sanctum', 'role:admin,cashier,driver,officer'])->group(function () {
    Route::get('/user', function (Request $request) {
        $user = $request->user();
        if ($user && in_array($user->role, ['driver', 'officer'], true)) {
            $user->load('driver');
        }
        return response()->json(['data' => $user]);
    });
    Route::get('/announcements', [AnnouncementController::class, 'index']);
});

Route::middleware(['auth:sanctum', 'role:cashier'])->prefix('cashier')->group(function () {
    Route::get('/summary', [CashierController::class, 'summary']);
    Route::get('/tickets', [CashierController::class, 'tickets']);
    Route::patch('/tickets/{ticket}/status', [CashierController::class, 'updateStatus'])->whereNumber('ticket');
});

Route::middleware(['auth:sanctum', 'role:driver,officer'])->prefix('driver-portal')->group(function () {
    Route::get('/overview', [DriverPortalController::class, 'overview']);
    Route::get('/tickets', [DriverPortalController::class, 'tickets']);
});

Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/dashboard', DashboardController::class);
    Route::get('/license-expiry', [OperationsController::class, 'checkLicenseExpiries']);
    Route::post('/license-expiry/check', [OperationsController::class, 'checkLicenseExpiries']);
    Route::get('/tickets', [TicketController::class, 'index']);
    Route::get('/notifications', [OperationsController::class, 'notifications']);
    Route::post('/announcements', [AnnouncementController::class, 'store']);
    Route::delete('/announcements/{announcement}', [AnnouncementController::class, 'destroy'])->whereNumber('announcement');
    Route::post('/notifications/send-all', [OperationsController::class, 'sendAllQueued']);
    Route::post('/notifications/{notification}/send', [OperationsController::class, 'sendNotification'])->whereNumber('notification');
    Route::get('/sms-settings', [OperationsController::class, 'getSmsSettings']);
    Route::post('/sms-settings', [OperationsController::class, 'saveSmsSettings']);
    Route::post('/sms-settings/test', [OperationsController::class, 'testSmsSettings']);
    Route::get('/reports', [OperationsController::class, 'reports']);
    Route::get('/ml/insights', [MlAnalyticsController::class, 'insights']);
    Route::get('/ml/driver-risk/{driver}', [MlAnalyticsController::class, 'driverRisk'])->whereNumber('driver');
    Route::get('/officers', [OfficerController::class, 'index']);
    Route::post('/officers', [OfficerController::class, 'store']);
    Route::put('/officers/{officer}', [OfficerController::class, 'update'])->whereNumber('officer');
    Route::delete('/officers/{officer}', [OfficerController::class, 'destroy'])->whereNumber('officer');
    Route::get('/drivers', [DriverController::class, 'index']);
    Route::get('/drivers/{driver}', [DriverController::class, 'show'])->whereNumber('driver');
    Route::get('/drivers/{driver}/tickets', [DriverController::class, 'tickets'])->whereNumber('driver');
    Route::middleware('role:admin')->group(function () {
        Route::post('/drivers', [DriverController::class, 'store']);
        Route::patch('/drivers/{driver}/approve', [DriverController::class, 'approve'])->whereNumber('driver');
        Route::put('/drivers/{driver}', [DriverController::class, 'update']);
        Route::delete('/drivers/{driver}', [DriverController::class, 'destroy']);
    });
});

Route::prefix('mobile')->group(function () {
    Route::post('/login', [MobileAuthController::class, 'login'])->middleware('throttle:5,1')->name('mobile.login');
    Route::middleware(['auth:sanctum', 'role:officer', 'mobile.token'])->group(function () {
        Route::get('/user', fn (Request $request) => response()->json(['data' => $request->user()]));
        Route::post('/logout', [MobileAuthController::class, 'logout']);
        Route::get('/dashboard', [OperationsController::class, 'mobileDashboard']);
        Route::get('/tickets', [TicketController::class, 'index']);
        Route::post('/tickets', [TicketController::class, 'store'])->middleware('throttle:30,1');
        Route::get('/drivers', [DriverController::class, 'index']);
        Route::post('/scan-license', [LicenseScannerController::class, 'scan'])->middleware('throttle:30,1');
        Route::post('/quick-roadside-driver', [LicenseScannerController::class, 'quickCreate'])->middleware('throttle:30,1');
        Route::get('/drivers/{driver}', [DriverController::class, 'show'])->whereNumber('driver');
        Route::get('/drivers/{driver}/tickets', [DriverController::class, 'tickets'])->whereNumber('driver');
        Route::get('/ml/driver-risk/{driver}', [MlAnalyticsController::class, 'driverRisk'])->whereNumber('driver');
        Route::post('/notifications/{notification}/send', [OperationsController::class, 'sendNotification'])->whereNumber('notification');
        Route::get('/sms-relay/pending', [OperationsController::class, 'pendingSimRelay']);
        Route::post('/sms-relay/{notification}/confirm', [OperationsController::class, 'confirmSimRelay'])->whereNumber('notification');
    });
});
