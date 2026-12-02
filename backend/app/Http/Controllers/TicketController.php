<?php

namespace App\Http\Controllers;

use App\Models\Driver;
use App\Models\Ticket;
use App\Models\SmsNotification;
use App\Services\SmsGatewayService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class TicketController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $input = $request->validate([
            'search' => 'nullable|string|max:100',
            'page' => 'nullable|integer|min:1',
            'per_page' => 'nullable|integer|min:5|max:50',
            'status' => 'nullable|in:unpaid,paid,void',
            'from' => 'nullable|date_format:Y-m-d',
            'to' => 'nullable|date_format:Y-m-d|after_or_equal:from',
        ]);
        $query = Ticket::with(['driver', 'officer:id,name', 'processor:id,name', 'notification']);
        if ($request->user()->role === 'officer') {
            $query->where('officer_id', $request->user()->id);
        }
        if (!empty($input['status'])) {
            $query->where('status', $input['status']);
        }
        if (!empty($input['from'])) {
            $query->whereDate('issued_at', '>=', $input['from']);
        }
        if (!empty($input['to'])) {
            $query->whereDate('issued_at', '<=', $input['to']);
        }
        if ($search = trim($input['search'] ?? '')) {
            $query->where(function ($query) use ($search) {
                $query->where('ticket_number', 'like', "%{$search}%")
                    ->orWhere('violation', 'like', "%{$search}%")
                    ->orWhereHas('driver', fn ($driver) => $driver
                        ->where('first_name', 'like', "%{$search}%")
                        ->orWhere('last_name', 'like', "%{$search}%")
                        ->orWhere('license_number', 'like', "%{$search}%"));
            });
        }
        $perPage = (int) ($input['per_page'] ?? 15);
        return response()->json($query->orderByDesc('issued_at')->orderByDesc('id')->paginate($perPage));
    }

    public function store(Request $request): JsonResponse
    {
        if (is_array($request->input('violations')) && !$request->filled('violation')) {
            $cleanList = array_values(array_filter(array_map('trim', $request->input('violations'))));
            $request->merge(['violation' => implode(' + ', $cleanList)]);
        }

        $input = $request->validate([
            'driver_id' => ['required', 'integer', Rule::exists('drivers', 'id')->whereNull('deleted_at')],
            'violation' => 'required|string|max:1000',
            'location' => 'required|string|max:255',
            'fine_amount' => 'required|numeric|min:0|max:99999999.99',
            'remarks' => 'nullable|string|max:4000',
            'request_id' => 'required|uuid',
        ]);

        if (strlen($input['violation']) > 250) {
            try {
                DB::statement('ALTER TABLE tickets MODIFY violation VARCHAR(1000) NOT NULL');
            } catch (\Throwable) {
            }
        }

        $ticket = DB::transaction(function () use ($request, $input) {
            $driver = Driver::whereKey($input['driver_id'])->lockForUpdate()->firstOrFail();
            $existing = Ticket::where('request_id', $input['request_id'])->first();
            if ($existing) {
                abort_unless(
                    $existing->officer_id === $request->user()->id && $existing->driver_id === $driver->id,
                    409,
                    'This request was already used.'
                );
                return $existing;
            }
            $ticket = Ticket::create([
                ...$input,
                'ticket_number' => 'TCT-' . now()->format('Y') . '-' . strtoupper(substr((string) Str::ulid(), -7)),
                'officer_id' => $request->user()->id,
                'status' => 'unpaid',
                'issued_at' => now(),
            ]);
            $dueDate = now()->addWeekdays(5)->format('M d, Y');
            $driverName = trim("{$driver->first_name} {$driver->last_name}") ?: 'Motorist';
            $fineFormatted = 'PHP ' . number_format((float) $ticket->fine_amount, 2);
            $smsMessage = "BONGABONG TMO REMINDER: Hi {$driverName}, your Traffic Citation Ticket {$ticket->ticket_number} for [{$ticket->violation}] has an amount due of {$fineFormatted}. Please pay at the Bongabong Municipal Treasurer's / TMO Office on or before {$dueDate} (within 5 working days) to avoid additional penalties.";

            $smsRecord = SmsNotification::create([
                'ticket_id' => $ticket->id,
                'recipient' => $driver->phone,
                'message' => $smsMessage,
                'status' => 'queued',
            ]);
            return $ticket;
        });

        $smsAutoSent = false;
        $smsProvider = null;

        try {
            $gateway = app(SmsGatewayService::class);
            $settings = $gateway->getSettings();
            if ($gateway->isConfigured($settings) && !empty($settings['auto_send_on_ticket'])) {
                $ticket->load(['driver', 'notification']);
                if ($ticket->notification && !empty($ticket->driver?->phone)) {
                    $res = $gateway->send(
                        $ticket->driver->phone,
                        $ticket->notification->message,
                        $ticket->notification->id
                    );
                    if ($res['ok']) {
                        $ticket->notification->update(['status' => 'sent']);
                        $smsAutoSent = true;
                        $smsProvider = $res['provider'] ?? 'SMS Gateway';
                    }
                }
            }
        } catch (\Throwable) {
            // Keep queued if auto-send encounters a transient error
        }

        return response()->json(
            [
                'data' => $ticket->load(['driver', 'officer:id,name', 'notification']),
                'sms_auto_sent' => $smsAutoSent,
                'sms_provider' => $smsProvider,
            ],
            $ticket->wasRecentlyCreated ? 201 : 200
        );
    }

    public function updateStatus(Request $request, Ticket $ticket): JsonResponse
    {
        $input = $request->validate([
            'status' => ['required', 'string', 'in:unpaid,paid'],
        ]);

        $nextStatus = $input['status'];
        $ticket->update([
            'status' => $nextStatus,
            'paid_at' => $nextStatus === 'paid' ? now() : null,
            'processed_by' => $request->user()?->id,
        ]);

        return response()->json([
            'data' => $ticket->fresh()->load(['driver', 'officer:id,name', 'processor:id,name', 'notification']),
            'message' => 'Ticket payment status updated to ' . strtoupper($nextStatus) . '.',
        ]);
    }
}
