<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Cookie;

/**
 * « Appareil connu » : preuve qu'un compte s'est déjà connecté avec succès depuis cet appareil.
 *
 * Sert uniquement quand l'identifiant est bloqué après trop d'échecs (AuthController::login) : le
 * titulaire, sur un appareil où il s'est déjà connecté, peut encore entrer avec le BON mot de passe ;
 * un tiers (qui n'a pas cette preuve) reçoit 429 sans qu'aucun mot de passe ne soit vérifié.
 * Ce n'est pas un identifiant de connexion : le mot de passe reste exigé.
 *
 * Contenu chiffré et authentifié avec APP_KEY (Crypt) : {u: id du compte, d: id aléatoire de
 * l'appareil, e: expiration}. Impossible à fabriquer ou à modifier.
 * - Site : cookie HttpOnly `lumoo_device` (SameSite=Lax, limité à /api/v1/auth, 180 jours), exclu de
 *   EncryptCookies (il est déjà chiffré ici) ;
 * - Application : champ `device_trust` renvoyé à la connexion, renvoyé par l'application au login.
 */
final class DeviceTrust
{
    public const COOKIE = 'lumoo_device';

    public const FIELD = 'device_trust';

    public const DAYS = 180;

    public static function issue(User $user): string
    {
        return Crypt::encryptString(json_encode([
            'u' => $user->getKey(),
            'd' => Str::random(24),
            'e' => now()->addDays(self::DAYS)->getTimestamp(),
        ]));
    }

    /** @return array{u: int, d: string, e: int}|null preuve valable envoyée avec la requête */
    public static function fromRequest(Request $request): ?array
    {
        $raw = $request->cookie(self::COOKIE);
        if (! is_string($raw) || $raw === '') {
            $raw = $request->input(self::FIELD);
        }
        if (! is_string($raw) || $raw === '' || strlen($raw) > 2000) {
            return null;
        }

        try {
            $data = json_decode(Crypt::decryptString($raw), true);
        } catch (DecryptException) {
            return null;
        }

        if (! is_array($data) || ! is_int($data['u'] ?? null) || ! is_string($data['d'] ?? null)
            || ! is_int($data['e'] ?? null) || $data['e'] < now()->getTimestamp()) {
            return null;
        }

        return $data;
    }

    /** Cookie du site qui porte la preuve. */
    public static function cookie(Request $request, string $proof): Cookie
    {
        return new Cookie(
            self::COOKIE, $proof, now()->addDays(self::DAYS), '/api/v1/auth', null,
            $request->isSecure(), true, false, Cookie::SAMESITE_LAX,
        );
    }
}
