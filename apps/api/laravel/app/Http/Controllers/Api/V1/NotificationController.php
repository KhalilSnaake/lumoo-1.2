<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Notifications de l'utilisateur connecté. Chaque requête est limitée à ses propres
 * notifications : celles d'un autre compte renvoient 404.
 */
class NotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate(['per_page' => ['nullable', 'integer', 'min:1', 'max:100']]);
        $user = $request->user();

        $page = $user->notifications()->paginate($request->integer('per_page', 50));

        return response()->json([
            'data' => collect($page->items())->map(fn (DatabaseNotification $n) => [
                'id' => $n->id,
                'user_id' => $user->id,
                'type' => $n->data['type'] ?? 'general',
                'title' => $n->data['title'] ?? '',
                'message' => $n->data['message'] ?? '',
                'order_id' => $n->data['order_id'] ?? null,
                'read' => $n->read_at !== null,
                'created_at' => $n->created_at?->toIso8601String(),
            ]),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'unread' => $user->unreadNotifications()->count(),
            ],
        ]);
    }

    public function read(Request $request, string $id): Response
    {
        $request->user()->notifications()->whereKey($id)->firstOrFail()->markAsRead();

        return response()->noContent();
    }

    public function readAll(Request $request): Response
    {
        $request->user()->unreadNotifications()->update(['read_at' => now()]);

        return response()->noContent();
    }

    public function destroy(Request $request, string $id): Response
    {
        $request->user()->notifications()->whereKey($id)->firstOrFail()->delete();

        return response()->noContent();
    }

    public function preferences(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json(['data' => [
            'order_updates' => $user->notify_order_updates,
            'promotions' => $user->notify_promotions,
            'admin_ops' => $user->notify_admin_ops,
        ]]);
    }

    public function updatePreferences(Request $request): Response
    {
        $data = $request->validate([
            'order_updates' => ['sometimes', 'boolean'],
            'promotions' => ['sometimes', 'boolean'],
            'admin_ops' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();
        foreach ($data as $key => $value) {
            $user->{'notify_'.$key} = $value;
        }
        $user->save();

        return response()->noContent();
    }
}
