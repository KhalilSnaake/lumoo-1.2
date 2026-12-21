<?php

namespace App\Support\Delivery;

use App\Models\DeliveryDistrict;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

/**
 * Frais de livraison, toujours calculés par le serveur (le client n'envoie que son quartier).
 *
 * Ordre des règles :
 *  1. zones activées : le quartier doit être actif et rattaché à une zone active, sinon refus ;
 *     prix de base = prix de la zone. Zones éteintes : prix de base = frais uniques (default_fee) ;
 *  2. offre de lancement en cours → 0 ;
 *  3. total des articles ≥ seuil de la zone (ou, à défaut, seuil général) → 0 ;
 *  4. sinon le prix de base.
 */
class DeliveryPricing
{
    /** Refuse un panier sous le minimum de commande (message en français sur le champ `items`). */
    public static function assertMinimum(int $subtotal): void
    {
        $min = DeliverySettings::get('min_order_amount');
        if ($min !== null && $subtotal < (int) $min) {
            throw ValidationException::withMessages([
                'items' => 'Commande minimum : '.self::money((int) $min).'. Il manque '.self::money((int) $min - $subtotal).'.',
            ]);
        }
    }

    /**
     * Quartier choisi par le client, vérifié. Zones éteintes : null est accepté (aucun quartier exigé).
     *
     * @throws ValidationException quartier inconnu ou non livrable
     */
    public static function district(?int $districtId): ?DeliveryDistrict
    {
        $zonesOn = (bool) DeliverySettings::get('zones_enabled');
        if ($districtId === null) {
            if ($zonesOn) {
                throw ValidationException::withMessages(['delivery_district_id' => 'Choisissez votre quartier.']);
            }

            return null;
        }

        $district = DeliveryDistrict::with('zone')->find($districtId);
        if (! $district) {
            throw ValidationException::withMessages(['delivery_district_id' => 'Ce quartier est inconnu.']);
        }
        if ($zonesOn && ! $district->isDeliverable()) {
            throw ValidationException::withMessages([
                'delivery_district_id' => "Nous ne livrons pas encore ce quartier. Contactez-nous sur WhatsApp pour trouver une solution.",
            ]);
        }

        return $district;
    }

    /**
     * @return array{fee: int, base_fee: int, free_reason: ?string, zone: ?string}
     *   free_reason : « launch_offer », « threshold » ou null (livraison payante)
     */
    public static function quote(?DeliveryDistrict $district, int $subtotal, ?CarbonImmutable $now = null): array
    {
        $settings = DeliverySettings::all();
        $zone = $settings['zones_enabled'] ? $district?->zone : null;
        $base = $zone ? (int) $zone->fee : (int) $settings['default_fee'];
        $threshold = $zone?->free_from ?? $settings['free_delivery_threshold'];

        $reason = null;
        if (DeliverySettings::launchOfferActive($now)) {
            $reason = 'launch_offer';
        } elseif ($threshold !== null && $subtotal >= (int) $threshold) {
            $reason = 'threshold';
        }

        return [
            'fee' => $reason || $base === 0 ? 0 : $base,
            'base_fee' => $base,
            'free_reason' => $base === 0 ? null : $reason,
            'zone' => $zone?->name,
        ];
    }

    public static function money(int $amount): string
    {
        return number_format($amount, 0, ',', ' ').' FCFA';
    }
}
