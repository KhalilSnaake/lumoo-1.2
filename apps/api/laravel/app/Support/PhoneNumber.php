<?php

namespace App\Support;

/**
 * Numéros maliens. En base, tout numéro malien valide est enregistré au format normalisé
 * +223XXXXXXXX (mutateurs de User::phone et Order::customer_phone) ; l'affichage « +223 70 11 22 33 »
 * est fait par les clients (formatMaliPhone). Un numéro qui n'est pas un numéro malien valide
 * est gardé tel quel.
 */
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

    /** Valeur à enregistrer : forme normalisée si c'est un numéro malien valide, sinon telle quelle. */
    public static function forStorage(mixed $phone): mixed
    {
        return is_string($phone) ? (self::normalizeMali($phone) ?? $phone) : $phone;
    }

    /** « +223 •• •• 22 33 » : seuls les 4 derniers chiffres restent lisibles. Null si non malien. */
    public static function mask(?string $phone): ?string
    {
        $normalized = self::normalizeMali((string) $phone);
        if ($normalized === null) {
            return null;
        }

        return '+223 •• •• '.substr($normalized, 8, 2).' '.substr($normalized, 10, 2);
    }
}
