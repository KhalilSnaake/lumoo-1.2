<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\DeliveryDistrict;
use App\Support\Delivery\DeliverySchedule;
use App\Support\Delivery\DeliverySettings;
use Illuminate\Http\JsonResponse;

/**
 * GET /delivery/options : tout ce qu'il faut à l'écran de commande, en un seul appel (réseau lent) :
 * réglages publics, quartiers livrables avec leurs frais, créneaux des prochains jours.
 *
 * Sert seulement à l'AFFICHAGE : POST /orders refait tous les contrôles et le calcul des frais.
 */
class DeliveryOptionsController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $settings = DeliverySettings::all();
        $now = DeliverySettings::now();

        $districts = ! $settings['zones_enabled'] ? [] : DeliveryDistrict::query()
            ->with('zone')
            ->where('is_active', true)
            ->whereHas('zone', fn ($q) => $q->where('is_active', true))
            ->orderBy('commune')->orderBy('name')
            ->get()
            ->map(fn (DeliveryDistrict $d) => [
                'id' => $d->id,
                'name' => $d->name,
                'commune' => $d->commune,
                'zone' => $d->zone->name,
                // Prix de la zone, avant offre de lancement et livraison offerte.
                'fee' => $d->zone->fee,
                // Seuil de livraison offerte propre à la zone (null : seuil général).
                'free_from' => $d->zone->free_from,
            ])
            ->all();

        return response()->json(['data' => [
            'zones_enabled' => (bool) $settings['zones_enabled'],
            'slots_enabled' => (bool) $settings['slots_enabled'],
            'asap_enabled' => (bool) $settings['asap_enabled'],
            // Frais quand les zones sont éteintes.
            'default_fee' => (int) $settings['default_fee'],
            'free_delivery_threshold' => $settings['free_delivery_threshold'],
            'min_order_amount' => $settings['min_order_amount'],
            'launch_offer' => DeliverySettings::launchOfferActive($now)
                ? ['ends_on' => $settings['launch_offer_ends_on']]
                : null,
            'districts' => $districts,
            // Créneaux complets compris (open = false) : le client voit qu'ils existent.
            'slots' => $settings['slots_enabled'] ? DeliverySchedule::upcoming($now, includeFull: true) : [],
            'now' => $now->toIso8601String(),
        ]]);
    }
}
