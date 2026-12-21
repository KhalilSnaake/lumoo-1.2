<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Commande. Le code de livraison n'est renvoyé qu'au client propriétaire, à l'admin,
 * ou une seule fois à la création (le client invité doit pouvoir le noter).
 * Jamais au livreur : c'est le client qui le lui donne à la remise du colis.
 *
 * @mixin \App\Models\Order
 */
class OrderResource extends JsonResource
{
    private bool $revealCode = false;

    public function revealDeliveryCode(bool $reveal = true): static
    {
        $this->revealCode = $reveal;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $showCode = $this->revealCode
            || ($viewer && ($viewer->isAdmin() || $viewer->id === $this->user_id));

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'status' => $this->status,
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'customer_name' => $this->customer_name,
            'customer_phone' => $this->customer_phone,
            'address' => $this->address,
            'city' => $this->city,
            'gps_lat' => $this->gps_lat,
            'gps_lng' => $this->gps_lng,
            'payment_method' => $this->payment_method,
            'payment_phone' => $this->payment_phone,
            // Paiement en ligne confirmé par NG Pay (null sinon) et moyen utilisé (WAVE, ORANGE_MONEY…).
            'paid_at' => $this->paid_at?->toIso8601String(),
            'paid_via' => $this->paid_via,
            // Se paie en ligne par NG Pay (Orange Money, Moov Money ou Wave réglé sur « en ligne »).
            'pay_online' => (bool) $this->pay_online,
            // total_price = articles seuls ; amount_due = articles + livraison (montant à payer).
            'total_price' => $this->total_price,
            'delivery_fee' => (int) $this->delivery_fee,
            'amount_due' => $this->amountDue(),
            'delivery_district' => (string) $this->delivery_district,
            'delivery_zone' => (string) $this->delivery_zone,
            'delivery_slot' => $this->deliverySlotPayload(),
            'livreur_id' => $this->livreur_id,
            'livreur' => $this->whenLoaded('livreur', fn () => $this->livreur
                ? ['id' => $this->livreur->id, 'name' => $this->livreur->name, 'phone' => $this->livreur->phone]
                : null),
            'delivery_code' => $showCode ? $this->delivery_code : null,
            'received_by' => $this->received_by,
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            // Le chemin du fichier (disque privé) n'est jamais exposé : lien temporaire via
            // GET /admin/orders/{id}/payment-proof.
            'has_payment_proof' => $this->payment_proof_path !== null,
            'payment_proof_file_name' => $this->payment_proof_file_name,
            'payment_proof_uploaded_at' => $this->payment_proof_uploaded_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
