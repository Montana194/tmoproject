<?php
namespace App\Http\Controllers;

use App\Models\Driver;
use App\Models\User;
use App\Http\Requests\DriverRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class DriverController extends Controller
{
    public function index(Request $request)
    {
        $input = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:active,inactive,pending,all'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);

        $query = Driver::query()->withCount('tickets');
        $status = $input['status'] ?? '';

        if ($status === 'inactive') {
            $query->onlyTrashed();
        } elseif ($status === 'pending') {
            $query->where('status', 'pending');
        } elseif ($status === 'active') {
            $query->where('status', 'approved');
        } elseif ($status === 'all') {
            $query->withTrashed();
        }

        $search = trim($input['search'] ?? '');
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")
                  ->orWhere('last_name', 'like', "%{$search}%")
                  ->orWhere('license_number', 'like', "%{$search}%");
            });
        }

        $perPage = (int) ($input['per_page'] ?? 15);
        $paginated = $query
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->orderBy('id')
            ->paginate($perPage)
            ->toArray();

        $paginated['pending_count'] = Driver::where('status', 'pending')->count();

        return response()->json($paginated);
    }

    public function show(string $driver)
    {
        $record = Driver::withTrashed()->withCount('tickets')->findOrFail($driver);
        return response()->json(['data' => $record, 'repeat_offender' => $record->tickets_count >= 2]);
    }

    public function tickets(string $driver)
    {
        return Driver::withTrashed()->findOrFail($driver)->tickets()->with('officer:id,name')->orderByDesc('issued_at')->paginate(15);
    }

    public function register(Request $request)
    {
        if (is_string($request->license_number)) {
            $trimmedLicense = strtoupper(trim($request->license_number));
            $request->merge(['license_number' => $trimmedLicense === '' ? null : $trimmedLicense]);
        }
        if (is_string($request->email)) {
            $request->merge(['email' => strtolower(trim($request->email))]);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'license_number' => ['nullable', 'string', 'max:50', 'regex:/^[A-Z0-9-]+$/', 'unique:drivers,license_number'],
            'phone' => ['required', 'string', 'regex:/^(09\d{9}|\+639\d{9})$/'],
            'address' => ['nullable', 'string', 'max:500'],
            'date_of_birth' => ['nullable', 'date_format:Y-m-d', 'before:today'],
            'license_expiry_date' => ['nullable', 'date_format:Y-m-d'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')],
            'password' => ['required', 'string', 'min:8', 'max:72', 'confirmed'],
        ]);

        $driver = DB::transaction(function () use ($validated) {
            $driver = Driver::create([
                'first_name' => $validated['first_name'],
                'last_name' => $validated['last_name'],
                'license_number' => $validated['license_number'] ?? null,
                'phone' => $validated['phone'],
                'address' => $validated['address'] ?? null,
                'date_of_birth' => $validated['date_of_birth'] ?? null,
                'license_expiry_date' => $validated['license_expiry_date'] ?? null,
                'status' => 'pending',
            ]);

            User::create([
                'name' => trim("{$validated['first_name']} {$validated['last_name']}"),
                'email' => $validated['email'],
                'password' => $validated['password'],
                'role' => 'driver',
                'driver_id' => $driver->id,
            ]);

            return $driver;
        });

        return response()->json([
            'data' => $driver,
            'message' => 'Your driver account has been created! You can now sign in to view your license expiry alerts, TMO safety reminders, and violation records.',
        ], 201);
    }

    public function store(DriverRequest $request)
    {
        $driver = Driver::create(array_merge($request->validated(), ['status' => 'approved']));
        return response()->json(['data' => $driver], 201);
    }

    public function approve(Driver $driver)
    {
        $driver->update(['status' => 'approved']);
        return response()->json([
            'data' => $driver->fresh()->loadCount('tickets'),
            'message' => 'Driver account confirmed.',
        ]);
    }

    public function update(DriverRequest $request, Driver $driver)
    {
        $driver->update($request->validated());
        return response()->json(['data' => $driver->fresh()]);
    }

    public function destroy(Driver $driver)
    {
        $driver->delete();
        return response()->noContent();
    }
}
