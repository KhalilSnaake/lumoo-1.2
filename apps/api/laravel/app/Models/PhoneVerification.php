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

    /**
     * Un code a été envoyé il y a moins de `$seconds` secondes, qu'il soit encore valable ou non.
     * Seul `code_sent_at` compte : un code « brûlé » (5 essais faux → code_hash effacé) ou déjà
     * utilisé ne permet pas d'en redemander un aussitôt (sinon la règle des 60 s se contournait).
     * Un envoi en échec remet `code_sent_at` à null : on peut alors réessayer tout de suite.
     */
    public function hasRecentCode(int $seconds): bool
    {
        return $this->code_sent_at !== null
            && $this->code_sent_at->gt(now()->subSeconds($seconds));
    }

    /** Code à 6 chiffres. On ne garde qu'une empreinte liée au numéro et à la clé de l'application. */
    public static function hashCode(string $phone, string $code): string
    {
        return hash_hmac('sha256', $phone.'|'.$code, (string) config('app.key'));
    }
}
