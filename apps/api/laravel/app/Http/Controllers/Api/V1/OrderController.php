<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderItemResource;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Support\OrderCart;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public const PHONE_REGEX = 'regex:/^\+?[0-9 ]{8,16}$/';

    /**
     * Passage de commande, connecté ou invité.
     * Le client n'envoie que produits, quantités et coordonnées : numéro, prix, total
     * et code de livraison sont calculés ici.
     */
    public function store(Request $request): JsonResponse
    {
        // Route publique : on regarde quand même si une session ou un jeton est présent.
        $user = $request->user('sanctum');
        if ($user?->blocked) {
            abort(423, 'Votre compte est bloqué. Contactez Lumoo.');
        }

        $data = $request->validate([
            ...OrderCart::rules(),
            'device_id' => ['nullable', 'string', 'max:100'],
            'customer_name' => ['required', 'string', 'min:2', 'max:120'],
            'customer_phone' => ['required', 'string', self::PHONE_REGEX],
            'address' => ['required', 'string', 'min:3', 'max:500'],
            'city' => ['required', 'string', 'min:2', 'max:100'],
            'gps_lat' => ['nullable', 'numeric', 'between:-90,90'],
            'gps_lng' => ['nullable', 'numeric', 'between:-180,180'],
            'payment_method' => [
                'required', 'string',
                Rule::exists('payment_methods', 'id')->where('enabled', true),
            ],
            'payment_phone' => ['nullable', 'string', self::PHONE_REGEX],
        ], [
            'payment_method.exists' => "Ce moyen de paiement n'est pas disponible.",
        ]);

        ['lines' => $lines, 'total' => $total] = OrderCart::price($data['items']);

        $order = DB::transaction(function () use ($data, $lines, $total, $user) {
            $order = new Order(collect($data)->except('items')->all());
            $order->id = Order::newId();
            $order->user_id = $user?->id;
            $order->payment_phone = $data['payment_phone'] ?? '';
            $order->total_price = $total;
            $order->status = Order::STATUS_PENDING;
            $order->delivery_code = Order::newDeliveryCode();
            $order->save();
            $order->items()->createMany($lines);

            return $order;
        });

        // Le code est montré une fois au client (invité compris) : il le donnera au livreur.
        return (new OrderResource($order->load('items')))
            ->revealDeliveryCode()
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Suivi par numéro (invité compris).
     * Numéro seul → vue limitée (statut, articles, total, ville) ; numéro + bon code → vue complète.
     * Numéro inconnu ou code faux : même réponse 404, pour ne rien révéler.
     */
    public function track(Request $request): JsonResponse
    {
        $data = $request->validate([
            'order_id' => ['required', 'string', 'max:40'],
            'delivery_code' => ['nullable', 'string', 'regex:/^\d{4}$/'],
        ]);

        $order = Order::with(['items', 'livreur'])
            ->whereKey(strtoupper(trim($data['order_id'])))
            ->first();

        $code = $data['delivery_code'] ?? null;
        if (! $order || ($code !== null && ! hash_equals($order->delivery_code, $code))) {
            return response()->json(['message' => 'Commande introuvable. Vérifiez le numéro et le code.'], 404);
        }

        $base = [
            'id' => $order->id,
            'status' => $order->status,
            'city' => $order->city,
            'payment_method' => $order->payment_method,
            'total_price' => $order->total_price,
            'created_at' => $order->created_at?->toIso8601String(),
            'items' => OrderItemResource::collection($order->items),
        ];

        if ($code === null) {
            return response()->json(['data' => [...$base, 'limited' => true]]);
        }

        return response()->json(['data' => [
            ...$base,
            'limited' => false,
            'delivery_code' => $order->delivery_code,
            'customer_name' => $order->customer_name,
            'address' => $order->address,
            'gps_lat' => $order->gps_lat,
            'gps_lng' => $order->gps_lng,
            'livreur' => $order->livreur ? ['name' => $order->livreur->name, 'phone' => $order->livreur->phone] : null,
        ]]);
    }

    /** Commandes du client connecté. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['per_page' => ['nullable', 'integer', 'min:1', 'max:200']]);

        return OrderResource::collection(
            $request->user()->orders()
                ->with(['items', 'livreur'])
                ->latest()
                ->paginate($request->integer('per_page', 50)),
        );
    }

    /** Détail d'une commande du client connecté (404 si elle n'est pas à lui). */
    public function show(Request $request, string $id): OrderResource
    {
        $order = $request->user()->orders()->with(['items', 'livreur'])->findOrFail(strtoupper($id));

        return new OrderResource($order);
    }
}
