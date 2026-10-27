<?php
namespace App\Http\Controllers;

use App\Models\Driver;
use App\Http\Requests\DriverRequest;
use Illuminate\Http\Request;

class DriverController extends Controller
{
    public function index(Request $request)
    {
        $input = $request->validate(['search' => ['nullable', 'string', 'max:100'], 'status' => ['nullable', 'in:active,inactive,all'], 'page' => ['nullable', 'integer', 'min:1']]);
        $query = Driver::query()->withCount('tickets');
        if (($input['status'] ?? '') === 'inactive') $query->onlyTrashed();
        if (($input['status'] ?? '') === 'all') $query->withTrashed();
        $search = trim($input['search'] ?? '');
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('first_name', 'like', "%{$search}%")->orWhere('last_name', 'like', "%{$search}%")->orWhere('license_number', 'like', "%{$search}%");
            });
        }
        return $query->orderBy('last_name')->orderBy('first_name')->orderBy('id')->paginate(15);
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
    public function store(DriverRequest $request)
    {
        return response()->json(['data' => Driver::create($request->validated())], 201);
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
