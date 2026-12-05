<?php

namespace App\Support;

final class PhoneNumber
{
    /** Numéro malien au format international (+223 et 8 chiffres), ou null s'il n'est pas valide. */
    public static function normalizeMali(string $phone): ?string
    {
        $digits = preg_replace('/\D/', '', $phone) ?? '';

        if (preg_match('/^223\d{8}$/', $digits)) {
            return '+'.$digits;
        }

        return preg_match('/^\d{8}$/', $digits) ? '+223'.$digits : null;
    }
}
