<?php
namespace App\Http\Controllers;

use App\Models\Driver;
use App\Http\Requests\DriverRequest;
use Illuminate\Http\Request;

class DriverController extends Controller
{
    public function index(Request $request)
    {
        $input = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:active,inactive,pending,all'],
            'page' => ['nullable', 'integer', 'min:1'],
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

        $paginated = $query
            ->orderByRaw("CASE WHEN status = 'pending' THEN 0 ELSE 1 END")
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->orderBy('id')
            ->paginate(15)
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
            $request->merge(['license_number' => strtoupper(trim($request->license_number))]);
        }

        $validated = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            'license_number' => ['required', 'string', 'max:50', 'regex:/^[A-Z0-9-]+$/', 'unique:drivers,license_number'],
            'phone' => ['required', 'string', 'regex:/^(09\d{9}|\+639\d{9})$/'],
            'address' => ['required', 'string', 'max:500'],
            'date_of_birth' => ['required', 'date_format:Y-m-d', 'before:today'],
        ]);

        $driver = Driver::create(array_merge($validated, ['status' => 'pending']));

        return response()->json([
            'data' => $driver,
            'message' => 'Your driver account has been created and is waiting for administrator confirmation.',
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
