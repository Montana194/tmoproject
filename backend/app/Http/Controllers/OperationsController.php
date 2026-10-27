<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use App\Models\SmsNotification;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;

class OperationsController extends Controller
{
    public function notifications(Request $request): JsonResponse
    {
        $input = $request->validate(['page' => 'nullable|integer|min:1', 'driver_id' => 'nullable|integer', 'status' => 'nullable|in:queued,sent,failed']);
        $query = SmsNotification::with('ticket:id,ticket_number,driver_id');
        if (!empty($input['driver_id'])) { $query->whereHas('ticket', fn ($q) => $q->where('driver_id', $input['driver_id'])); }
        if (!empty($input['status'])) { $query->where('status', $input['status']); }
        return response()->json($query->latest()->paginate(15));
    }

    public function reports(Request $request): JsonResponse
    {
        $input = $request->validate(['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from']);
        $query = Ticket::whereDate('issued_at', '>=', $input['from'])->whereDate('issued_at', '<=', $input['to']);
        return response()->json(['data' => [
            'total_tickets' => (clone $query)->count(),
            'total_fines' => (clone $query)->where('status', '!=', 'void')->sum('fine_amount'),
            'by_violation' => (clone $query)->selectRaw('violation, COUNT(*) as total')->groupBy('violation')->orderByDesc('total')->get(),
            'by_status' => (clone $query)->selectRaw('status, COUNT(*) as total')->groupBy('status')->get(),
        ]]);
    }

    public function mobileDashboard(Request $request): JsonResponse
    {
        $query = Ticket::where('officer_id', $request->user()->id);
        $start = now('Asia/Manila')->startOfDay()->utc();
        $end = $start->copy()->addDay();
        return response()->json(['data' => [
            'tickets_today' => (clone $query)->where('issued_at', '>=', $start)->where('issued_at', '<', $end)->count(),
            'drivers_today' => (clone $query)->where('issued_at', '>=', $start)->where('issued_at', '<', $end)->distinct()->count('driver_id'),
            'recent_tickets' => $query->with(['driver', 'notification'])->latest('issued_at')->limit(5)->get(),
        ]]);
    }
}
