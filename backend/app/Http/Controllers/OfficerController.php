<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOfficerRequest;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class OfficerController extends Controller
{
    public function index(Request $request)
    {
        $input = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'in:officer,cashier,all'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:50'],
        ]);
        $roleFilter = $input['role'] ?? 'all';
        $query = User::whereIn('role', $roleFilter === 'all' ? ['officer', 'cashier'] : [$roleFilter]);
        $search = trim($input['search'] ?? '');
        if ($search !== '') {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%"));
        }

        $perPage = (int) ($input['per_page'] ?? 15);
        return $query->select('id', 'name', 'email', 'role', 'created_at')
            ->orderByDesc('id')->paginate($perPage);
    }

    public function store(StoreOfficerRequest $request)
    {
        $data = $request->validated();
        $officer = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => $data['role'] ?? 'officer',
        ]);

        return response()->json(['data' => $officer], 201);
    }

    public function update(Request $request, User $officer)
    {
        abort_unless(in_array($officer->role, ['officer', 'cashier'], true), 404);

        if (is_string($request->email)) {
            $request->merge(['email' => strtolower(trim($request->email))]);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users')->ignore($officer->id)],
            'password' => ['required', 'string', 'min:8', 'max:72', 'confirmed'],
        ]);

        $officer->update($validated);
        $officer->tokens()->delete();

        return response()->json([
            'data' => $officer->only(['id', 'name', 'email', 'role', 'created_at']),
            'message' => 'Officer password updated successfully.',
        ]);
    }

    public function destroy(Request $request, User $officer)
    {
        abort_unless(in_array($officer->role, ['officer', 'cashier'], true), 404);

        DB::transaction(function () use ($request, $officer) {
            $officer->tokens()->delete();
            DB::table('traffic_officers')->where('user_id', $officer->id)->delete();
            if ($request->user()) {
                Ticket::where('officer_id', $officer->id)->update(['officer_id' => $request->user()->id]);
            }
            $officer->delete();
        });

        return response()->noContent();
    }
}
