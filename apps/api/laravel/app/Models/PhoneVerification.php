<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * Code à usage unique envoyé par WhatsApp (une ligne par numéro). Le code ne prouve le numéro qu'au
 * moment où il est saisi : c'est alors le COMPTE qui devient vérifié (users.phone_verified_at).
 */
#[Fillable(['phone', 'code_hash', 'code_expires_at', 'code_sent_at', 'attempts'])]
class PhoneVerification extends Model
{
    public const MAX_ATTEMPTS = 5;

    protected function casts(): array
    {
        return [
            'code_expires_at' => 'datetime',
            'code_sent_at' => 'datetime',
            'attempts' => 'integer',
        ];
    }

    /** Un code encore valable a été envoyé il y a moins de `$seconds` secondes. */
    public function hasRecentCode(int $seconds): bool
    {
        return $this->code_hash !== null
            && $this->code_expires_at?->isFuture()
            && $this->code_sent_at !== null
            && $this->code_sent_at->gt(now()->subSeconds($seconds));
    }

    /** Code à 6 chiffres. On ne garde qu'une empreinte liée au numéro et à la clé de l'application. */
    public static function hashCode(string $phone, string $code): string
    {
        return hash_hmac('sha256', $phone.'|'.$code, (string) config('app.key'));
    }
}
