<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['phone', 'code_hash', 'code_expires_at', 'attempts', 'verified_at'])]
class PhoneVerification extends Model
{
    public const MAX_ATTEMPTS = 5;

    protected function casts(): array
    {
        return [
            'code_expires_at' => 'datetime',
            'verified_at' => 'datetime',
            'attempts' => 'integer',
        ];
    }

    /** Le numéro a prouvé qu'il est joignable, il y a moins de `lumoo.phone.verified_days` jours. */
    public static function isVerified(string $phone): bool
    {
        return static::where('phone', $phone)
            ->where('verified_at', '>=', now()->subDays((int) config('lumoo.phone.verified_days')))
            ->exists();
    }

    /** Code à 6 chiffres. On ne garde qu'une empreinte liée au numéro et à la clé de l'application. */
    public static function hashCode(string $phone, string $code): string
    {
        return hash_hmac('sha256', $phone.'|'.$code, (string) config('app.key'));
    }
}
