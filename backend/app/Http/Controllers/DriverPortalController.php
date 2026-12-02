<?php

namespace App\Http\Controllers;

use App\Models\Driver;
use App\Models\TmoAnnouncement;
use App\Services\LicenseExpiryNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DriverPortalController extends Controller
{
    public function overview(Request $request, LicenseExpiryNotificationService $expiryService): JsonResponse
    {
        $user = $request->user();
        $driver = $user->driver_id ? Driver::withTrashed()->find($user->driver_id) : null;

        if (!$driver) {
            return response()->json([
                'data' => [
                    'driver' => null,
                    'expiry' => [
                        'license_expiry_date' => null,
                        'days_until_expiry' => null,
                        'expiry_stage' => 'unset',
                        'expiry_message' => 'Your user account is not yet linked to a driver profile.',
                    ],
                    'summary' => ['total_tickets' => 0, 'unpaid_tickets' => 0, 'unpaid_amount' => 0, 'paid_tickets' => 0],
                    'announcements' => $this->latestAnnouncements(),
                    'tmo_reminders' => $this->tmoReminders(),
                    'character_guide' => $this->characterOffenseGuide(),
                ],
            ]);
        }

        $tickets = $driver->tickets()->get();
        $unpaid = $tickets->where('status', 'unpaid');
        $paid = $tickets->where('status', 'paid');

        return response()->json([
            'data' => [
                'driver' => $driver,
                'expiry' => $expiryService->getDriverExpiryStatus($driver),
                'summary' => [
                    'total_tickets' => $tickets->count(),
                    'unpaid_tickets' => $unpaid->count(),
                    'unpaid_amount' => round((float) $unpaid->sum('fine_amount'), 2),
                    'paid_tickets' => $paid->count(),
                ],
                'announcements' => $this->latestAnnouncements(),
                'tmo_reminders' => $this->tmoReminders(),
                'character_guide' => $this->characterOffenseGuide(),
            ],
        ]);
    }

    private function latestAnnouncements()
    {
        return TmoAnnouncement::with('author:id,name')
            ->orderByDesc('is_pinned')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(10)
            ->get();
    }

    public function tickets(Request $request): JsonResponse
    {
        $input = $request->validate([
            'status' => ['nullable', 'in:unpaid,paid,void,all'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $user = $request->user();
        $driver = $user->driver_id ? Driver::withTrashed()->find($user->driver_id) : null;
        if (!$driver) {
            return response()->json(['data' => [], 'current_page' => 1, 'last_page' => 1, 'total' => 0]);
        }

        $query = $driver->tickets()->with(['officer:id,name', 'processor:id,name']);
        $status = $input['status'] ?? '';
        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $perPage = (int) ($input['per_page'] ?? 10);

        return response()->json(
            $query->orderByDesc('issued_at')->orderByDesc('id')->paginate($perPage)
        );
    }

    private function tmoReminders(): array
    {
        return [
            [
                'icon' => '🪖',
                'title' => 'Bring & Wear Your Helmet',
                'detail' => 'Always wear an ICC/PS-certified protective crash helmet with the chin strap securely fastened whenever riding a motorcycle (both rider and back-rider).',
            ],
            [
                'icon' => '🪪',
                'title' => 'Bring Valid Driver’s License & OR/CR',
                'detail' => 'Always carry your valid LTO Driver’s License and current vehicle OR/CR. Check your license expiration date—TMO notifies you 1 month and 1 week before expiry.',
            ],
            [
                'icon' => '👕',
                'title' => 'Proper Riding Attire & Footwear',
                'detail' => 'Wear closed-toe shoes, long pants, and decent protective clothing (avoid wearing slippers/flip-flops or sleeveless sandos while operating motorcycles/tricycles on public roads).',
            ],
        ];
    }

    private function characterOffenseGuide(): array
    {
        return [
            [
                'title' => 'Discipline & Road Character',
                'detail' => 'Respect traffic enforcers, pedestrians, and speed limits (30 kph Poblacion, 40 kph Barangay roads, 50 kph Highway). Safe driving protects your life and your family.',
            ],
            [
                'title' => 'Repeat Offense Penalty Escalation',
                'detail' => 'Under Bongabong Traffic Code (Series of 2025) Article X Sec. 2, 2nd and subsequent offenses within 1 year automatically incur a +50% repeat-offense fine escalation.',
            ],
            [
                'title' => '5-Working-Day Settlement Rule',
                'detail' => 'Settle unpaid citation tickets at the Bongabong Municipal Treasurer’s / TMO Cashier Office within 5 working days from issuance to avoid impoundment or court filing.',
            ],
        ];
    }
}
