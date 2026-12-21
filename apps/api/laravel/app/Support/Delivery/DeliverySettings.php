<?php

namespace App\Support\Delivery;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Réglages de la livraison, modifiables dans la console (onglet Livraison), rangés dans la table
 * `settings` (clé « delivery.<nom> »). Valeurs par défaut : tout éteint, donc aucune différence
 * avec le fonctionnement d'avant tant qu'un admin n'a rien activé.
 */
class DeliverySettings
{
    /** Heure de référence de toutes les règles (Bamako : UTC+0, sans changement d'heure). */
    public const TIMEZONE = 'Africa/Bamako';

    private const CACHE_KEY = 'delivery.settings';

    public const DEFAULTS = [
        // Zones et frais par quartier : le client choisit son quartier, les frais suivent sa zone.
        'zones_enabled' => false,
        // Frais uniques quand les zones sont éteintes (0 = livraison gratuite).
        'default_fee' => 0,
        // Livraison offerte dès ce total d'articles (null = jamais). Une zone peut avoir le sien.
        'free_delivery_threshold' => null,
        // Total d'articles minimum pour commander (null = pas de minimum).
        'min_order_amount' => null,
        // Offre de lancement : livraison offerte partout jusqu'à cette date incluse (AAAA-MM-JJ).
        'launch_offer_ends_on' => null,
        // Créneaux : le client choisit quand il sera livré.
        'slots_enabled' => false,
        // Propose aussi « Dès que possible » (sans créneau) quand les créneaux sont activés.
        'asap_enabled' => false,
        // Délai de préparation : un créneau se ferme ce nombre de minutes avant son début.
        'slot_lead_minutes' => 120,
        // Nombre de jours proposés à l'avance (aujourd'hui compris).
        'slot_horizon_days' => 3,
    ];

    /** Règles de validation des réglages (PUT /admin/delivery/settings, tous facultatifs). */
    public static function rules(): array
    {
        return [
            'zones_enabled' => ['sometimes', 'boolean'],
            'default_fee' => ['sometimes', 'integer', 'min:0', 'max:1000000'],
            'free_delivery_threshold' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100000000'],
            'min_order_amount' => ['sometimes', 'nullable', 'integer', 'min:0', 'max:100000000'],
            'launch_offer_ends_on' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'slots_enabled' => ['sometimes', 'boolean'],
            'asap_enabled' => ['sometimes', 'boolean'],
            'slot_lead_minutes' => ['sometimes', 'integer', 'min:0', 'max:2880'],
            'slot_horizon_days' => ['sometimes', 'integer', 'min:1', 'max:14'],
        ];
    }

    /** @return array<string, mixed> */
    public static function all(): array
    {
        $stored = Cache::rememberForever(self::CACHE_KEY, fn () => DB::table('settings')
            ->where('key', 'like', 'delivery.%')
            ->pluck('value', 'key')
            ->mapWithKeys(fn ($value, $key) => [substr($key, strlen('delivery.')) => json_decode($value, true)])
            ->all());

        return array_merge(self::DEFAULTS, array_intersect_key($stored, self::DEFAULTS));
    }

    public static function get(string $key): mixed
    {
        return self::all()[$key] ?? null;
    }

    /** @param array<string, mixed> $values clés de DEFAULTS seulement (déjà validées) */
    public static function update(array $values): array
    {
        $now = now();
        foreach (array_intersect_key($values, self::DEFAULTS) as $key => $value) {
            DB::table('settings')->updateOrInsert(
                ['key' => 'delivery.'.$key],
                ['value' => json_encode($value), 'updated_at' => $now, 'created_at' => $now],
            );
        }
        self::forget();

        return self::all();
    }

    public static function forget(): void
    {
        Cache::forget(self::CACHE_KEY);
    }

    public static function now(): CarbonImmutable
    {
        return CarbonImmutable::now(self::TIMEZONE);
    }

    /** Offre de lancement en cours (aujourd'hui, heure de Bamako, jusqu'à la date de fin incluse). */
    public static function launchOfferActive(?CarbonImmutable $now = null): bool
    {
        $ends = self::get('launch_offer_ends_on');

        return is_string($ends) && $ends !== '' && ($now ?? self::now())->toDateString() <= $ends;
    }
}
