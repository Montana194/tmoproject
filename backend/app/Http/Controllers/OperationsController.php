<?php

namespace App\Http\Controllers;

use App\Models\Ticket;
use App\Models\SmsNotification;
use App\Services\LicenseExpiryNotificationService;
use App\Services\SmsGatewayService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;

class OperationsController extends Controller
{
    public function notifications(Request $request, SmsGatewayService $gateway): JsonResponse
    {
        $input = $request->validate([
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:5|max:50',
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

        $perPage = (int) ($input['per_page'] ?? 15);
        $paginated = $query->latest()->paginate($perPage);

        foreach ($paginated->items() as $item) {
            if (empty($item->recipient) && !empty($item->ticket?->driver?->phone)) {
                $item->recipient = $item->ticket->driver->phone;
                $item->save();
            }
        }

        $payload = $paginated->toArray();
        $payload['sms_gateway'] = $gateway->getPublicSettings();

        return response()->json($payload);
    }

    public function getSmsSettings(SmsGatewayService $gateway): JsonResponse
    {
        return response()->json([
            'data' => $gateway->getPublicSettings(),
        ]);
    }

    public function saveSmsSettings(Request $request, SmsGatewayService $gateway): JsonResponse
    {
        $input = $request->validate([
            'provider' => 'nullable|string|in:none,tmda_sim_gateway,textbee,semaphore,philsms,iprog,custom',
            'api_key' => 'nullable|string|max:500',
            'device_id' => 'nullable|string|max:255',
            'sender_name' => 'nullable|string|max:50',
            'custom_url' => 'nullable|string|max:500',
            'auto_send_on_ticket' => 'nullable|boolean',
        ]);

        $saved = $gateway->saveSettings($input);

        return response()->json([
            'data' => $saved,
            'message' => 'SMS Gateway configured and ready to send real SMS messages.',
        ]);
    }

    public function testSmsSettings(Request $request, SmsGatewayService $gateway): JsonResponse
    {
        $input = $request->validate([
            'recipient' => 'required|string|max:40',
            'message' => 'nullable|string|max:1000',
        ]);

        $msg = trim((string) ($input['message'] ?? '')) ?: 'BONGABONG TMO: Test SMS from TrafficGuard System. Real SMS delivery is active!';
        $result = $gateway->send($input['recipient'], $msg);

        if (!$result['ok']) {
            return response()->json([
                'ok' => false,
                'message' => $result['error'] ?? 'Failed to send test SMS.',
                'result' => $result,
            ], 422);
        }

        return response()->json([
            'ok' => true,
            'message' => "Test SMS dispatched to {$result['recipient']} via {$result['provider']}!",
            'result' => $result,
        ]);
    }

    public function sendNotification(Request $request, SmsNotification $notification, SmsGatewayService $gateway): JsonResponse
    {
        $notification->load(['ticket.driver']);
        $ticket = $notification->ticket;
        $driver = $ticket?->driver;

        $registeredPhone = trim((string) ($driver?->phone ?: $notification->recipient));
        $recipient = trim((string) ($request->input('recipient') ?: $registeredPhone));
        $customMessage = trim((string) $request->input('message', ''));

        $message = $customMessage !== ''
            ? $customMessage
            : $this->buildReminderMessage($notification);

        if ($driver && $recipient !== '' && $driver->phone !== $recipient) {
            $driver->update(['phone' => $recipient]);
        }

        $viaDeviceSim = $request->boolean('via_device_sim');

        if ($viaDeviceSim) {
            $notification->update([
                'recipient' => $recipient ?: $notification->recipient,
                'message' => $message,
                'status' => 'sent',
            ]);
            $gateway->confirmSimRelaySent($notification->id);

            return response()->json([
                'data' => $notification->fresh()->load([
                    'ticket:id,ticket_number,driver_id,violation,fine_amount,status,issued_at',
                    'ticket.driver:id,first_name,last_name,phone,license_number',
                ]),
                'delivered_via_gateway' => true,
                'provider' => 'Direct Phone SIM',
                'message' => "SMS payment reminder dispatched via Phone SIM to {$notification->recipient}.",
            ]);
        }

        $notification->update([
            'recipient' => $recipient ?: $notification->recipient,
            'message' => $message,
        ]);

        $result = $gateway->send($recipient, $message, $notification->id);

        if ($result['ok']) {
            $notification->update([
                'status' => 'sent',
            ]);

            return response()->json([
                'data' => $notification->fresh()->load([
                    'ticket:id,ticket_number,driver_id,violation,fine_amount,status,issued_at',
                    'ticket.driver:id,first_name,last_name,phone,license_number',
                ]),
                'delivered_via_gateway' => true,
                'provider' => $result['provider'],
                'message' => "SMS payment reminder sent to {$result['recipient']} via {$result['provider']}.",
            ]);
        }

        return response()->json([
            'data' => $notification->fresh()->load([
                'ticket:id,ticket_number,driver_id,violation,fine_amount,status,issued_at',
                'ticket.driver:id,first_name,last_name,phone,license_number',
            ]),
            'delivered_via_gateway' => false,
            'gateway_configured' => $gateway->isConfigured(),
            'error' => $result['error'] ?? 'SMS Gateway could not send the message.',
            'message' => $result['error'] ?? 'SMS Gateway error.',
        ]);
    }

    public function sendAllQueued(SmsGatewayService $gateway): JsonResponse
    {
        $queued = SmsNotification::with(['ticket.driver'])
            ->where('status', 'queued')
            ->get();

        if ($queued->isEmpty()) {
            return response()->json([
                'sent_count' => 0,
                'delivered_via_gateway' => true,
                'message' => 'No queued SMS notifications to send.',
            ]);
        }

        $sentCount = 0;
        $failedCount = 0;
        $lastError = null;

        foreach ($queued as $notification) {
            $driver = $notification->ticket?->driver;
            $recipient = trim((string) ($driver?->phone ?: $notification->recipient));
            $msg = $this->buildReminderMessage($notification);
            $notification->update([
                'recipient' => $recipient,
                'message' => $msg,
            ]);
            $res = $gateway->send($recipient, $msg, $notification->id);

            if ($res['ok']) {
                $notification->update(['status' => 'sent']);
                $sentCount++;
            } else {
                $notification->update(['status' => 'failed']);
                $failedCount++;
                $lastError = $res['error'] ?? 'Gateway error';
            }
        }

        return response()->json([
            'sent_count' => $sentCount,
            'failed_count' => $failedCount,
            'delivered_via_gateway' => $sentCount > 0,
            'gateway_configured' => true,
            'error' => $failedCount > 0 ? $lastError : null,
            'message' => $sentCount > 0
                ? "Successfully dispatched {$sentCount} SMS payment reminder(s) to registered phone numbers."
                : "Failed to send SMS: {$lastError}",
        ]);
    }

    public function pendingSimRelay(SmsGatewayService $gateway): JsonResponse
    {
        $queueMap = $gateway->getRelayQueueMap();
        $queuedIds = array_map('intval', array_keys($queueMap));

        $items = SmsNotification::with(['ticket.driver'])
            ->where(function ($q) use ($queuedIds) {
                $q->where('status', 'queued');
                if (!empty($queuedIds)) {
                    $q->orWhereIn('id', $queuedIds);
                }
            })
            ->latest()
            ->limit(15)
            ->get()
            ->map(function (SmsNotification $n) use ($queueMap) {
                $n->recipient = $n->recipient ?: $n->ticket?->driver?->phone;
                $n->message = $n->message ?: self::buildReminderMessage($n);
                $arr = $n->toArray();
                $arr['dispatch_token'] = $queueMap[(string) $n->id]['token'] ?? (string) $n->updated_at;
                return $arr;
            });

        return response()->json(['data' => $items]);
    }

    public function confirmSimRelay(SmsNotification $notification, SmsGatewayService $gateway): JsonResponse
    {
        $notification->update(['status' => 'sent']);
        $gateway->confirmSimRelaySent($notification->id);

        return response()->json([
            'ok' => true,
            'data' => $notification,
        ]);
    }

    public static function buildReminderMessage(SmsNotification $notification): string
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

    public function checkLicenseExpiries(LicenseExpiryNotificationService $service): JsonResponse
    {
        return response()->json([
            'data' => $service->checkAndNotify(),
        ]);
    }
}
