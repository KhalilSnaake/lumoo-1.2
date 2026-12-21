<?php

namespace App\Support\Sourcing;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Réglages des suggestions de fournisseurs (onglet Fournisseurs de la console), dans la table
 * `settings` (clé « sourcing.<nom> »). Ils disent combien « coûte » un arrêt de plus et un
 * kilomètre de plus pour le livreur, pour comparer un fournisseur moins cher mais loin à un
 * fournisseur un peu plus cher mais proche.
 */
class SourcingSettings
{
    private const CACHE_KEY = 'sourcing.settings';

    public const DEFAULTS = [
        // Coût d'un arrêt de plus chez un fournisseur (temps du livreur, attente), en FCFA.
        'stop_cost' => 500,
        // Coût d'un kilomètre (carburant, temps), en FCFA.
        'km_cost' => 100,
    ];

    public static function rules(): array
    {
        return [
            'stop_cost' => ['sometimes', 'integer', 'min:0', 'max:100000'],
            'km_cost' => ['sometimes', 'integer', 'min:0', 'max:100000'],
        ];
    }

    /** @return array<string, int> */
    public static function all(): array
    {
        $stored = Cache::rememberForever(self::CACHE_KEY, fn () => DB::table('settings')
            ->where('key', 'like', 'sourcing.%')
            ->pluck('value', 'key')
            ->mapWithKeys(fn ($value, $key) => [substr($key, strlen('sourcing.')) => json_decode($value, true)])
            ->all());

        return array_merge(self::DEFAULTS, array_intersect_key($stored, self::DEFAULTS));
    }

    /** @param array<string, mixed> $values clés de DEFAULTS seulement (déjà validées) */
    public static function update(array $values): array
    {
        $now = now();
        foreach (array_intersect_key($values, self::DEFAULTS) as $key => $value) {
            DB::table('settings')->updateOrInsert(
                ['key' => 'sourcing.'.$key],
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
}
