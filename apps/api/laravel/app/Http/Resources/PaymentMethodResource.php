<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\PaymentMethod */
class PaymentMethodResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'description' => $this->description,
            'enabled' => $this->enabled,
            'sort_order' => $this->sort_order,
            'type' => $this->type,
            'pay_url' => $this->pay_url,
        ];
    }
}
