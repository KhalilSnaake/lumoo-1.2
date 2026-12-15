<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\OrderController as ClientOrderController;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use App\Support\OrderCart;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:200'],
            'status' => ['nullable', Rule::in(Order::STATUSES)],
            'livreur_id' => ['nullable', 'integer'],
            'without_livreur' => ['nullable', 'boolean'],
            'from' => ['nullable', 'date_format:Y-m-d'],
            'to' => ['nullable', 'date_format:Y-m-d'],
            'search' => ['nullable', 'string', 'max:100'],
        ]);

        $query = Order::with(['items', 'livreur'])
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('livreur_id'), fn ($q) => $q->where('livreur_id', $request->integer('livreur_id')))
            // Commandes à préparer ou à livrer qui n'ont pas encore de livreur.
            ->when($request->boolean('without_livreur'), fn ($q) => $q->whereNull('livreur_id')
                ->whereIn('status', [Order::STATUS_CONFIRMED, Order::STATUS_PREPARING]))
            ->when($request->filled('from'), fn ($q) => $q->where('created_at', '>=', Carbon::parse($request->string('from'))->startOfDay()))
            ->when($request->filled('to'), fn ($q) => $q->where('created_at', '<', Carbon::parse($request->string('to'))->startOfDay()->addDay()))
            ->when($request->filled('search'), function ($q) use ($request) {
                $term = '%'.addcslashes(mb_strtolower(trim($request->string('search'))), '%_\\').'%';
                $q->where(fn ($w) => $w
                    ->whereRaw('LOWER(id) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(customer_name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(customer_phone) LIKE ?', [$term]));
            });

        return OrderResource::collection(
            $query->orderByDesc('created_at')->orderByDesc('id')->paginate($request->integer('per_page', 50)),
        );
    }

    public function show(string $id): OrderResource
    {
        return new OrderResource(Order::with(['items', 'livreur'])->findOrFail(strtoupper($id)));
    }

    /**
     * Modification par l'admin : coordonnées, livreur, statut, articles.
     * Si des articles sont envoyés, prix et total sont recalculés au tarif actuel.
     */
    public function update(Request $request, string $id): OrderResource
    {
        $order = Order::findOrFail(strtoupper($id));
        $phone = ClientOrderController::PHONE_REGEX;

        $data = $request->validate([
            ...OrderCart::rules(required: false),
            'customer_name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'customer_phone' => ['sometimes', 'string', $phone],
            'address' => ['sometimes', 'string', 'min:3', 'max:500'],
            'city' => ['sometimes', 'string', 'min:2', 'max:100'],
            'gps_lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'gps_lng' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'payment_method' => ['sometimes', 'string', Rule::exists('payment_methods', 'id')],
            'payment_phone' => ['sometimes', 'nullable', 'string', $phone],
            'status' => ['sometimes', Rule::in(Order::STATUSES)],
            'livreur_id' => [
                'sometimes', 'nullable', 'integer',
                Rule::exists('users', 'id')->where('role', User::ROLE_COURIER)->where('blocked', false),
            ],
        ], [
            'livreur_id.exists' => "Ce compte n'est pas un livreur actif.",
        ]);

        $pricing = null;
        if (array_key_exists('items', $data)) {
            if (! in_array($order->status, Order::EDITABLE_STATUSES, true)) {
                throw ValidationException::withMessages([
                    'items' => 'Les articles ne peuvent plus être modifiés une fois la commande en livraison.',
                ]);
            }
            $pricing = OrderCart::price($data['items']);
        }

        $order->fill(collect($data)->only([
            'customer_name', 'customer_phone', 'address', 'city', 'gps_lat', 'gps_lng', 'payment_method',
        ])->all());
        if (array_key_exists('payment_phone', $data)) {
            $order->payment_phone = $data['payment_phone'] ?? '';
        }
        if (array_key_exists('livreur_id', $data)) {
            $order->livreur_id = $data['livreur_id'];
        }
        if (isset($data['status'])) {
            $this->applyStatus($order, $data['status']);
        }

        DB::transaction(function () use ($order, $pricing) {
            if ($pricing) {
                $order->items()->delete();
                $order->items()->createMany($pricing['lines']);
                $order->total_price = $pricing['total'];
            }
            $order->save();
        });

        return new OrderResource($order->load(['items', 'livreur']));
    }

    public function updateStatus(Request $request, string $id): OrderResource
    {
        $order = Order::findOrFail(strtoupper($id));
        $data = $request->validate(['status' => ['required', Rule::in(Order::STATUSES)]]);

        $this->applyStatus($order, $data['status']);
        $order->save();

        return new OrderResource($order->load(['items', 'livreur']));
    }

    public function destroy(string $id): Response
    {
        // Les articles suivent (clé étrangère en cascade), la preuve de paiement aussi (Order::booted).
        Order::findOrFail(strtoupper($id))->delete();

        return response()->noContent();
    }

    /** Règles de changement de statut, communes à update() et updateStatus(). */
    private function applyStatus(Order $order, string $status): void
    {
        if ($status === $order->status) {
            return;
        }
        if ($order->isDelivered()) {
            throw ValidationException::withMessages([
                'status' => 'Une commande livrée ne peut plus changer de statut.',
            ]);
        }
        if ($status === Order::STATUS_DELIVERING && ! $order->livreur_id) {
            throw ValidationException::withMessages([
                'status' => "Assignez d'abord un livreur avant de passer la commande en livraison.",
            ]);
        }

        $order->status = $status;
        if ($status === Order::STATUS_DELIVERED) {
            $order->delivered_at = now();
        }
    }
}
