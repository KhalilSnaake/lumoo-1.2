<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\PaymentMethodResource;
use App\Models\PaymentMethod;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PaymentMethodController extends Controller
{
    public function update(Request $request, PaymentMethod $paymentMethod): PaymentMethodResource
    {
        $data = $request->validate([
            'label' => ['sometimes', 'string', 'min:2', 'max:100'],
            'description' => ['sometimes', 'nullable', 'string', 'max:255'],
            'enabled' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:1000'],
            'type' => ['sometimes', Rule::in(PaymentMethod::TYPES)],
            'pay_url' => ['sometimes', 'nullable', 'string', 'max:500', 'url:https'],
        ]);
        // Paiement en ligne NG Pay : son type et son lien ne se changent pas.
        if ($paymentMethod->type === PaymentMethod::TYPE_ONLINE) {
            unset($data['type'], $data['pay_url']);
        }
        if (array_key_exists('description', $data)) {
            $data['description'] ??= '';
        }

        $paymentMethod->update($data);

        return new PaymentMethodResource($paymentMethod);
    }
}
