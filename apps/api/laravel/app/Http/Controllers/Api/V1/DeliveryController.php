<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\DeliveryResource;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

/**
 * Espace livreur. Le livreur voit ses livraisons SANS le code : c'est le client qui
 * le lui donne à la remise du colis, et c'est l'API qui le vérifie.
 */
class DeliveryController extends Controller
{
    /** Livraisons assignées au livreur connecté, plus récentes d'abord. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate(['per_page' => ['nullable', 'integer', 'min:1', 'max:200']]);

        // DeliveryResource : champs utiles à la livraison seulement (ni code, ni paiement, ni compte client).
        return DeliveryResource::collection(
            $request->user()->deliveries()
                ->with('items')
                ->orderByDesc('created_at')
                ->paginate($request->integer('per_page', 100)),
        );
    }

    /**
     * Validation de la remise : le livreur saisit le code donné par le client.
     * 5 codes faux au maximum par commande, ensuite seul l'admin peut clôturer.
     */
    public function confirm(Request $request, string $id): Response|JsonResponse
    {
        $data = $request->validate([
            'delivery_code' => ['required', 'string', 'regex:/^\d{4}$/'],
            'received_by' => ['required', 'string', 'min:2', 'max:120'],
        ], [
            'delivery_code.regex' => 'Le code de livraison comporte 4 chiffres.',
        ]);

        return DB::transaction(function () use ($request, $id, $data) {
            // Verrou de ligne : deux validations simultanées ne peuvent pas contourner la limite d'essais.
            $order = $request->user()->deliveries()->whereKey(strtoupper($id))->lockForUpdate()->firstOrFail();

            if ($order->status !== Order::STATUS_DELIVERING) {
                return response()->json([
                    'message' => $order->isDelivered()
                        ? 'Cette commande est déjà livrée.'
                        : "Cette commande n'est pas encore en livraison.",
                ], 409);
            }

            if ($order->delivery_code_attempts >= Order::MAX_DELIVERY_CODE_ATTEMPTS) {
                return response()->json([
                    'message' => "Trop de codes incorrects pour cette commande. Contactez l'administrateur Lumoo.",
                ], 429);
            }

            if (! hash_equals($order->delivery_code, $data['delivery_code'])) {
                $order->increment('delivery_code_attempts');
                $left = Order::MAX_DELIVERY_CODE_ATTEMPTS - $order->delivery_code_attempts;

                return response()->json([
                    'message' => 'Code incorrect.',
                    'errors' => ['delivery_code' => [
                        $left > 0
                            ? "Code incorrect. Demandez le code à 4 chiffres au client ({$left} essai(s) restant(s))."
                            : "Code incorrect. Plus aucun essai : contactez l'administrateur Lumoo.",
                    ]],
                ], 422);
            }

            $order->status = Order::STATUS_DELIVERED;
            $order->received_by = trim($data['received_by']);
            $order->delivered_at = now();
            $order->save();

            return response()->noContent();
        });
    }
}
