<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\PaymentMethodResource;
use App\Models\PaymentMethod;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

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
        // Paiement en ligne NG Pay : seulement pour le mobile money (pas le paiement à la livraison).
        if (($data['type'] ?? null) === PaymentMethod::TYPE_ONLINE && ! in_array($paymentMethod->id, PaymentMethod::ONLINE_CAPABLE, true)) {
            throw ValidationException::withMessages([
                'type' => "Ce moyen de paiement ne peut pas passer par NG Pay.",
            ]);
        }
        if (array_key_exists('description', $data)) {
            $data['description'] ??= '';
        }

        $paymentMethod->update($data);

        return new PaymentMethodResource($paymentMethod);
    }
}
