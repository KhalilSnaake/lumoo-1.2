<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\OrderItem */
class OrderItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'product_id' => $this->product_id,
            'name' => $this->name,
            'emoji' => $this->emoji,
            'price' => $this->price,
            'quantity' => $this->quantity,
            'unit' => $this->unit,
        ];
    }
}
