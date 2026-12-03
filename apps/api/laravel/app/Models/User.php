<?php

namespace App\Models;

use App\Notifications\ResetPasswordLink;
use App\Support\PrivateFile;
use App\Support\PublicImage;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\HasApiTokens;

// `role` et `blocked` ne sont PAS remplissables en masse : ils ne changent que par des
// affectations explicites dans le code admin, jamais à partir des données d'une requête.
#[Fillable(['name', 'email', 'password', 'phone', 'avatar', 'address', 'city', 'gps_lat', 'gps_lng'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_CLIENT = 'client';
    public const ROLE_COURIER = 'livreur';
    public const ROLE_ADMIN = 'admin';
    public const ROLES = [self::ROLE_CLIENT, self::ROLE_COURIER, self::ROLE_ADMIN];

    protected $attributes = [
        'role' => self::ROLE_CLIENT,
        'blocked' => false,
        'notify_order_updates' => true,
        'notify_promotions' => true,
        'notify_admin_ops' => true,
    ];

    /** Une image de l'API est toujours enregistrée avec l'adresse canonique (voir PublicImage). */
    protected function avatar(): Attribute
    {
        return Attribute::make(set: fn (?string $value) => PublicImage::toStored($value));
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'blocked' => 'boolean',
            'notify_order_updates' => 'boolean',
            'notify_promotions' => 'boolean',
            'notify_admin_ops' => 'boolean',
            'gps_lat' => 'float',
            'gps_lng' => 'float',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    protected static function booted(): void
    {
        // Compte supprimé (par l'admin ou par lui-même) : ses pièces d'identité privées partent avec.
        static::deleted(function (User $user) {
            Storage::disk(PrivateFile::DISK)->deleteDirectory("couriers/{$user->id}");
        });
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /** Livraisons assignées (comptes livreurs). */
    public function deliveries(): HasMany
    {
        return $this->hasMany(Order::class, 'livreur_id');
    }

    public function deviceTokens(): HasMany
    {
        return $this->hasMany(DeviceToken::class);
    }

    /** Dossier d'identité (comptes livreurs). */
    public function courierProfile(): HasOne
    {
        return $this->hasOne(CourierProfile::class);
    }

    /** Mail de réinitialisation en français (lien vers le site par défaut). */
    public function sendPasswordResetNotification(#[\SensitiveParameter] $token): void
    {
        $this->notify(new ResetPasswordLink($token));
    }
}
