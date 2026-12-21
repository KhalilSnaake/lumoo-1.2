<?php

namespace App\Http\Resources;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Livraison vue par le livreur : seulement ce qu'il lui faut pour livrer.
 * Jamais le code de livraison (le client le donne à la remise), ni le numéro de paiement,
 * ni la preuve de paiement, ni le compte du client.
 * Une fois la commande livrée ou annulée, téléphone, adresse et GPS du client sont masqués.
 *
 * @mixin \App\Models\Order
 */
class DeliveryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $open = ! in_array($this->status, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED], true);

        return [
            'id' => $this->id,
            'status' => $this->status,
            'items' => OrderItemResource::collection($this->whenLoaded('items')),
            'customer_name' => $this->customer_name,
            'customer_phone' => $open ? $this->customer_phone : null,
            'address' => $open ? $this->address : null,
            'city' => $this->city,
            'gps_lat' => $open ? $this->gps_lat : null,
            'gps_lng' => $open ? $this->gps_lng : null,
            'payment_method' => $this->payment_method,
            'total_price' => $this->total_price,
            'delivery_fee' => (int) $this->delivery_fee,
            'amount_due' => $this->amountDue(),
            'delivery_district' => (string) $this->delivery_district,
            'delivery_slot' => $this->deliverySlotPayload(),
            'received_by' => $this->received_by,
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
