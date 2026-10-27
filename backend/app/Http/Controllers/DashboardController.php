<?php
namespace App\Http\Controllers;

use App\Models\Driver;
use App\Models\Ticket;
use App\Models\SmsNotification;

class DashboardController extends Controller
{
    public function __invoke()
    {
        return response()->json(['data' => [
            'sms_counts' => ['queued' => SmsNotification::where('status', 'queued')->count(), 'sent' => SmsNotification::where('status', 'sent')->count(), 'failed' => SmsNotification::where('status', 'failed')->count()],
            'tickets_this_month' => Ticket::where('issued_at', '>=', now('Asia/Manila')->startOfMonth()->utc())->count(),
            'recent_tickets' => Ticket::with(['driver', 'officer:id,name', 'notification'])->latest('issued_at')->limit(5)->get(),
            'weekly_activity' => collect(range(6, 0))->map(function ($days) {
                $day = now('Asia/Manila')->subDays($days)->startOfDay();
                return ['day' => $day->format('D'), 'date' => $day->toDateString(), 'count' => Ticket::where('issued_at', '>=', $day->copy()->utc())->where('issued_at', '<', $day->copy()->addDay()->utc())->count()];
            }),
            'total_drivers' => Driver::withTrashed()->count(),
            'active_drivers' => Driver::count(),
            'total_tickets' => Ticket::count(),
            'recorded_violations' => Ticket::count(),
            'repeat_offenders' => Driver::withTrashed()->has('tickets', '>=', 2)->count(),
            'recent_drivers' => Driver::latest()->limit(5)->get(),
        ]]);
    }
}
