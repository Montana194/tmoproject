<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreOfficerRequest;
use App\Models\User;
use Illuminate\Http\Request;

class OfficerController extends Controller
{
    public function index(Request $request)
    {
        $input = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);
        $query = User::where('role', 'officer');
        $search = trim($input['search'] ?? '');
        if ($search !== '') {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%"));
        }

        return $query->select('id', 'name', 'email', 'role', 'created_at')
            ->orderByDesc('id')->paginate(15);
    }

    public function store(StoreOfficerRequest $request)
    {
        $data = $request->validated();
        $officer = User::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $data['password'],
            'role' => 'officer',
        ]);

        return response()->json(['data' => $officer], 201);
    }
}
