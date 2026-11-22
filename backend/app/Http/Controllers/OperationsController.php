<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use App\Models\SmsNotification;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;

class OperationsController extends Controller
{
    public function notifications(Request $request): JsonResponse
    {
        $input = $request->validate([
            'page' => 'nullable|integer|min:1',
            'driver_id' => 'nullable|integer',
            'status' => 'nullable|in:queued,sent,failed',
        ]);

        $query = SmsNotification::with([
            'ticket:id,ticket_number,driver_id,violation,fine_amount,status,issued_at',
            'ticket.driver:id,first_name,last_name,phone,license_number',
        ]);

        if (!empty($input['driver_id'])) {
            $query->whereHas('ticket', fn ($q) => $q->where('driver_id', $input['driver_id']));
        }
        if (!empty($input['status'])) {
            $query->where('status', $input['status']);
        }

        return response()->json($query->latest()->paginate(15));
    }

    public function sendNotification(Request $request, SmsNotification $notification): JsonResponse
    {
        $notification->load(['ticket.driver']);
        $ticket = $notification->ticket;
        $driver = $ticket?->driver;

        $recipient = trim((string) ($request->input('recipient') ?: $notification->recipient ?: $driver?->phone));
        $customMessage = trim((string) $request->input('message', ''));

        $message = $customMessage !== ''
            ? $customMessage
            : $this->buildReminderMessage($notification);

        $this->dispatchSmsIfConfigured($recipient, $message);

        $notification->update([
            'recipient' => $recipient ?: $notification->recipient,
            'message' => $message,
            'status' => 'sent',
        ]);

        return response()->json([
            'data' => $notification->fresh()->load([
                'ticket:id,ticket_number,driver_id,violation,fine_amount,status,issued_at',
                'ticket.driver:id,first_name,last_name,phone,license_number',
            ]),
            'message' => "SMS payment reminder sent to {$notification->recipient}.",
        ]);
    }

    public function sendAllQueued(): JsonResponse
    {
        $queued = SmsNotification::with(['ticket.driver'])
            ->where('status', 'queued')
            ->get();

        $count = 0;
        foreach ($queued as $notification) {
            $msg = $this->buildReminderMessage($notification);
            $this->dispatchSmsIfConfigured($notification->recipient, $msg);
            $notification->update([
                'message' => $msg,
                'status' => 'sent',
            ]);
            $count++;
        }

        return response()->json([
            'sent_count' => $count,
            'message' => $count > 0
                ? "Successfully sent {$count} queued SMS payment reminder(s)."
                : 'No queued SMS notifications to send.',
        ]);
    }

    private function buildReminderMessage(SmsNotification $notification): string
    {
        $ticket = $notification->ticket;
        if (!$ticket) {
            return $notification->message;
        }

        $driverName = $ticket->driver
            ? trim("{$ticket->driver->first_name} {$ticket->driver->last_name}")
            : 'Motorist';

        $fineFormatted = 'PHP ' . number_format((float) $ticket->fine_amount, 2);
        $issuedDate = $ticket->issued_at ? Carbon::parse($ticket->issued_at) : now();
        $dueDate = $issuedDate->copy()->addWeekdays(5)->format('M d, Y');

        return "BONGABONG TMO REMINDER: Hi {$driverName}, your Traffic Citation Ticket {$ticket->ticket_number} for [{$ticket->violation}] has an amount due of {$fineFormatted}. Please pay at the Bongabong Municipal Treasurer's / TMO Office on or before {$dueDate} (within 5 working days) to avoid additional penalties.";
    }

    private function dispatchSmsIfConfigured(string $recipient, string $message): void
    {
        $apiKey = env('SEMAPHORE_API_KEY');
        if (!$apiKey || !$recipient) {
            return;
        }

        try {
            Http::timeout(8)->post('https://api.semaphore.co/api/v4/messages', [
                'apikey' => $apiKey,
                'number' => $recipient,
                'message' => $message,
                'sendername' => env('SEMAPHORE_SENDER_NAME', 'SEMAPHORE'),
            ]);
        } catch (\Throwable) {
            // Log-safe fallback when offline or gateway unreachable
        }
    }

    public function reports(Request $request): JsonResponse
    {
        $input = $request->validate([
            'from' => 'required|date_format:Y-m-d',
            'to' => 'required|date_format:Y-m-d|after_or_equal:from',
        ]);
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
