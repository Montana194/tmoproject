<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CashierController extends Controller
{
    public function summary(): JsonResponse
    {
        $today = now('Asia/Manila')->toDateString();

        $unpaidCount = Ticket::where('status', 'unpaid')->count();
        $unpaidAmount = (float) Ticket::where('status', 'unpaid')->sum('fine_amount');
        $paidCount = Ticket::where('status', 'paid')->count();
        $paidTotalAmount = (float) Ticket::where('status', 'paid')->sum('fine_amount');
        $paidTodayCount = Ticket::where('status', 'paid')->whereDate('paid_at', $today)->count();
        $paidTodayAmount = (float) Ticket::where('status', 'paid')->whereDate('paid_at', $today)->sum('fine_amount');

        return response()->json([
            'data' => [
                'unpaid_count' => $unpaidCount,
                'unpaid_amount' => round($unpaidAmount, 2),
                'paid_count' => $paidCount,
                'paid_total_amount' => round($paidTotalAmount, 2),
                'paid_today_count' => $paidTodayCount,
                'paid_today_amount' => round($paidTodayAmount, 2),
            ],
        ]);
    }

    public function tickets(Request $request): JsonResponse
    {
        $input = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:unpaid,paid,void,all'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $query = Ticket::with(['driver', 'officer:id,name', 'processor:id,name']);

        $status = $input['status'] ?? '';
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($search = trim($input['search'] ?? '')) {
            $query->where(function ($q) use ($search) {
                $q->where('ticket_number', 'like', "%{$search}%")
                  ->orWhere('violation', 'like', "%{$search}%")
                  ->orWhere('location', 'like', "%{$search}%")
                  ->orWhereHas('officer', fn ($o) => $o->where('name', 'like', "%{$search}%"))
                  ->orWhereHas('driver', fn ($d) => $d
                      ->withTrashed()
                      ->where(function ($sub) use ($search) {
                          $sub->where('first_name', 'like', "%{$search}%")
                              ->orWhere('last_name', 'like', "%{$search}%")
                              ->orWhere('license_number', 'like', "%{$search}%")
                              ->orWhere('phone', 'like', "%{$search}%")
                              ->orWhereRaw("CONCAT(first_name, ' ', last_name) LIKE ?", ["%{$search}%"])
                              ->orWhereRaw("CONCAT(last_name, ' ', first_name) LIKE ?", ["%{$search}%"]);
                      }));
            });
        }

        $perPage = (int) ($input['per_page'] ?? 15);

        return response()->json(
            $query->when($status === 'paid', fn ($q) => $q->orderByDesc('paid_at'))
                ->orderByRaw("CASE WHEN status = 'unpaid' THEN 0 ELSE 1 END")
                ->orderByDesc('issued_at')
                ->orderByDesc('id')
                ->paginate($perPage)
        );
    }

    public function updateStatus(Request $request, Ticket $ticket): JsonResponse
    {
        $input = $request->validate([
            'status' => ['required', 'in:unpaid,paid'],
        ]);

        $nextStatus = $input['status'];
        $ticket->update([
            'status' => $nextStatus,
            'paid_at' => $nextStatus === 'paid' ? now() : null,
            'processed_by' => $request->user()->id,
        ]);

        return response()->json([
            'data' => $ticket->fresh()->load(['driver', 'officer:id,name', 'processor:id,name']),
            'message' => $nextStatus === 'paid'
                ? "Payment recorded: Ticket {$ticket->ticket_number} is now PAID and moved to Archive."
                : "Ticket {$ticket->ticket_number} reverted to UNPAID and returned to the queue.",
        ]);
    }
}
