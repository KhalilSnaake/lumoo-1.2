<?php

namespace App\Support;

/**
 * Numéros de téléphone. Le Mali est le pays par défaut : 8 chiffres sans indicatif sont maliens.
 * Un numéro d'un autre pays s'écrit avec son indicatif (« +33 6 12 34 56 78 » ou « 0033… »).
 * En base, tout numéro valide est enregistré au format international sans espace (+22370112233,
 * +33612345678 : mutateurs de User::phone et Order::customer_phone) ; l'affichage groupé est fait
 * par les clients (formatPhone, packages/core/src/utils/phone.ts, mêmes règles). Un texte qui
 * n'est pas un numéro valide est gardé tel quel.
 */
final class PhoneNumber
{
    /**
     * Numéro au format international (+ et 8 à 15 chiffres, indicatif compris), ou null s'il n'est
     * pas valide. Un numéro malien (+223) a toujours exactement 8 chiffres après l'indicatif.
     */
    public static function normalize(string $phone): ?string
    {
        $phone = trim($phone);
        $digits = preg_replace('/\D/', '', $phone) ?? '';

        if (! str_starts_with($phone, '+') && ! str_starts_with($phone, '00')) {
            if (preg_match('/^\d{8}$/', $digits)) {
                return '+223'.$digits;
            }

            return preg_match('/^223\d{8}$/', $digits) ? '+'.$digits : null;
        }

        if (! str_starts_with($phone, '+')) {
            $digits = substr($digits, 2);
        }
        if (str_starts_with($digits, '223')) {
            return preg_match('/^223\d{8}$/', $digits) ? '+'.$digits : null;
        }

        return preg_match('/^[1-9]\d{7,14}$/', $digits) ? '+'.$digits : null;
    }

    /**
     * Numéro malien seulement (+223 et 8 chiffres), ou null. Gardé pour la migration
     * 2026_12_07_000001_normalize_phone_numbers, déjà jouée : ne pas changer son comportement.
     */
    public static function normalizeMali(string $phone): ?string
    {
        $digits = preg_replace('/\D/', '', $phone) ?? '';

        if (preg_match('/^223\d{8}$/', $digits)) {
            return '+'.$digits;
        }

        return preg_match('/^\d{8}$/', $digits) ? '+223'.$digits : null;
    }

    /** Valeur à enregistrer : forme normalisée si c'est un numéro valide, sinon telle quelle. */
    public static function forStorage(mixed $phone): mixed
    {
        return is_string($phone) ? (self::normalize($phone) ?? $phone) : $phone;
    }

    /**
     * Seuls les 4 derniers chiffres restent lisibles : « +223 •• •• 22 33 » pour le Mali,
     * « +33… •• 56 78 » ailleurs (l'indicatif n'est pas découpé côté API). Null si non valide.
     */
    public static function mask(?string $phone): ?string
    {
        $normalized = self::normalize((string) $phone);
        if ($normalized === null) {
            return null;
        }

        $last = substr($normalized, -4, 2).' '.substr($normalized, -2);
        if (str_starts_with($normalized, '+223')) {
            return '+223 •• •• '.$last;
        }

        return substr($normalized, 0, 3).'… •• '.$last;
    }
}
