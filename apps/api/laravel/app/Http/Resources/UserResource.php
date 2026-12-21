<?php

namespace App\Http\Resources;

use App\Support\PublicImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\User */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            // E-mail ajouté depuis le profil, en attente du clic sur le lien de confirmation.
            'pending_email' => $this->pending_email,
            'phone' => $this->phone,
            // Numéro prouvé par un code WhatsApp (connexion par code possible).
            'phone_verified' => $this->phone_verified_at !== null,
            // Faux pour un compte créé par code : il peut définir un mot de passe sans l'actuel.
            'has_password' => (bool) $this->has_password,
            'role' => $this->role,
            'avatar' => PublicImage::forRequest($this->avatar),
            'blocked' => $this->blocked,
            'address' => $this->address,
            'city' => $this->city,
            'gps_lat' => $this->gps_lat,
            'gps_lng' => $this->gps_lng,
            // Carnet d'adresses : seulement pour le compte connecté lui-même (par défaut en premier).
            'addresses' => $this->when(
                $request->user()?->id === $this->id,
                fn () => $this->addresses()->orderByDesc('is_default')->orderBy('id')->get()->map(fn ($a) => [
                    'id' => $a->id,
                    'label' => $a->label,
                    'address' => $a->address,
                    'city' => $a->city,
                    'gps_lat' => $a->gps_lat,
                    'gps_lng' => $a->gps_lng,
                    'is_default' => $a->is_default,
                    'delivery_district_id' => $a->delivery_district_id,
                ])->all(),
            ),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
