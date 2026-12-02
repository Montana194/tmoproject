<?php

namespace App\Http\Controllers;

use App\Models\TmoAnnouncement;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AnnouncementController extends Controller
{
    public function index(): JsonResponse
    {
        $items = TmoAnnouncement::with('author:id,name')
            ->orderByDesc('is_pinned')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $input = $request->validate([
            'title' => ['required', 'string', 'max:180'],
            'body' => ['required', 'string', 'max:3000'],
            'category' => ['nullable', 'in:Advisory,Traffic Alert,Urgent,Policy'],
            'is_pinned' => ['nullable', 'boolean'],
        ]);

        $announcement = TmoAnnouncement::create([
            'title' => trim($input['title']),
            'body' => trim($input['body']),
            'category' => $input['category'] ?? 'Advisory',
            'is_pinned' => (bool) ($input['is_pinned'] ?? false),
            'created_by' => $request->user()->id,
            'published_at' => now(),
        ]);

        return response()->json([
            'data' => $announcement->load('author:id,name'),
            'message' => 'TMO announcement published.',
        ], 201);
    }

    public function destroy(TmoAnnouncement $announcement): JsonResponse
    {
        $announcement->delete();

        return response()->json(['message' => 'Announcement removed.']);
    }
}
