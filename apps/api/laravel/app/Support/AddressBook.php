<?php

namespace App\Support;

use App\Models\User;
use App\Models\UserAddress;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Carnet d'adresses de livraison d'un client.
 * Règles : 10 adresses au plus ; toujours exactement une adresse par défaut dès qu'il y en a une ;
 * l'adresse par défaut est recopiée dans users.address / city / gps (profil, commande pré-remplie).
 */
class AddressBook
{
    /** Règles de validation d'une adresse (création, ou modification avec $prefix = 'sometimes'). */
    public static function rules(?string $prefix = null): array
    {
        $req = $prefix ?? 'required';

        return [
            'label' => ['sometimes', 'nullable', 'string', 'max:40'],
            'address' => [$req, 'string', 'min:3', 'max:500'],
            'city' => [$req, 'string', 'min:2', 'max:100'],
            'gps_lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'gps_lng' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'is_default' => ['sometimes', 'boolean'],
            // Quartier de livraison (zones et frais, onglet Livraison de la console).
            'delivery_district_id' => ['sometimes', 'nullable', 'integer', 'exists:delivery_districts,id'],
        ];
    }

    public static function create(User $user, array $data): UserAddress
    {
        return DB::transaction(function () use ($user, $data) {
            // Verrou sur le compte : deux ajouts simultanés ne dépassent pas la limite.
            User::whereKey($user->id)->lockForUpdate()->first();
            $count = $user->addresses()->count();
            if ($count >= UserAddress::MAX_PER_USER) {
                throw ValidationException::withMessages([
                    'address' => 'Vous avez déjà '.UserAddress::MAX_PER_USER.' adresses. Supprimez-en une pour en ajouter une autre.',
                ]);
            }

            $address = new UserAddress();
            $address->user_id = $user->id;
            self::fill($address, $data);
            $address->save();

            if ($count === 0 || ! empty($data['is_default'])) {
                self::makeDefault($user, $address);
            }

            return $address;
        });
    }

    public static function update(User $user, UserAddress $address, array $data): UserAddress
    {
        return DB::transaction(function () use ($user, $address, $data) {
            self::fill($address, $data);
            $address->save();
            if (! empty($data['is_default']) || $address->is_default) {
                self::makeDefault($user, $address);
            }

            return $address;
        });
    }

    public static function delete(User $user, UserAddress $address): void
    {
        DB::transaction(function () use ($user, $address) {
            $wasDefault = $address->is_default;
            $address->delete();
            if (! $wasDefault) {
                return;
            }
            $next = $user->addresses()->orderBy('id')->first();
            if ($next) {
                self::makeDefault($user, $next);
            } else {
                $user->forceFill(['address' => '', 'city' => '', 'gps_lat' => null, 'gps_lng' => null])->save();
            }
        });
    }

    /** Une seule adresse par défaut, recopiée dans le profil. */
    public static function makeDefault(User $user, UserAddress $address): void
    {
        DB::transaction(function () use ($user, $address) {
            $user->addresses()->whereKeyNot($address->id)->where('is_default', true)->update(['is_default' => false]);
            if (! $address->is_default) {
                $address->is_default = true;
                $address->save();
            }
            $user->forceFill([
                'address' => $address->address,
                'city' => $address->city,
                'gps_lat' => $address->gps_lat,
                'gps_lng' => $address->gps_lng,
            ])->save();
        });
    }

    /**
     * Le profil (PATCH /auth/me) a changé l'adresse ou la ville : l'adresse par défaut suit, ou elle
     * est créée si le carnet est vide (et qu'une adresse est renseignée).
     */
    public static function syncFromProfile(User $user): void
    {
        $default = $user->addresses()->where('is_default', true)->first();
        if (! $default) {
            if (trim((string) $user->address) === '' || $user->addresses()->exists()) {
                return;
            }
            $default = new UserAddress();
            $default->user_id = $user->id;
            $default->label = 'Maison';
            $default->is_default = true;
        }
        $default->address = (string) $user->address;
        $default->city = (string) $user->city;
        $default->gps_lat = $user->gps_lat;
        $default->gps_lng = $user->gps_lng;
        if (trim($default->address) === '') {
            // Adresse effacée depuis le profil : l'adresse par défaut disparaît du carnet.
            if ($default->exists) {
                self::delete($user, $default);
            }

            return;
        }
        $default->save();
    }

    /**
     * Commande passée avec « enregistrer cette adresse » : ajoutée au carnet si elle n'y est pas déjà
     * et s'il reste de la place (sinon ignorée : la commande ne doit pas échouer pour ça).
     */
    public static function remember(User $user, array $data): void
    {
        $address = trim($data['address'] ?? '');
        $city = trim($data['city'] ?? '');
        if ($address === '') {
            return;
        }
        $sameText = $user->addresses()->get()->filter(
            fn (UserAddress $a) => mb_strtolower(trim($a->address)) === mb_strtolower($address)
        );
        $existing = $sameText->first(fn (UserAddress $a) => mb_strtolower(trim($a->city)) === mb_strtolower($city));
        $districtId = $data['delivery_district_id'] ?? null;
        // Adresse enregistrée avant les quartiers : elle prend celui de la commande, demandé une seule fois
        // (et sa ville, déduite du quartier). Un quartier déjà enregistré n'est jamais remplacé ici.
        $incomplete = $districtId === null ? null
            : ($existing ? ($existing->delivery_district_id === null ? $existing : null)
                : $sameText->first(fn (UserAddress $a) => $a->delivery_district_id === null));
        if ($incomplete) {
            self::update($user, $incomplete, ['city' => $city, 'delivery_district_id' => $districtId]);

            return;
        }
        if ($existing || $user->addresses()->count() >= UserAddress::MAX_PER_USER) {
            return;
        }
        self::create($user, [
            'label' => $data['address_label'] ?? '',
            'address' => $address,
            'city' => $city,
            'gps_lat' => $data['gps_lat'] ?? null,
            'gps_lng' => $data['gps_lng'] ?? null,
            'delivery_district_id' => $data['delivery_district_id'] ?? null,
        ]);
    }

    private static function fill(UserAddress $address, array $data): void
    {
        foreach (['label', 'address', 'city'] as $field) {
            if (array_key_exists($field, $data)) {
                $address->{$field} = trim((string) ($data[$field] ?? ''));
            }
        }
        foreach (['gps_lat', 'gps_lng', 'delivery_district_id'] as $field) {
            if (array_key_exists($field, $data)) {
                $address->{$field} = $data[$field];
            }
        }
    }
}
