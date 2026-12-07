<?php

namespace App\Support;

use App\Http\Controllers\Api\V1\AuthController;
use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Compteurs de connexion d'un compte, à remettre à zéro quand le titulaire a prouvé qui il est :
 * connexion réussie, mot de passe réinitialisé par le lien du mail, connexion par code WhatsApp.
 *
 * - `login-fail:<identifiant>` : échecs par identifiant, toutes IP confondues (AuthController::login) ;
 * - limite `auth` (5 par minute pour un couple identifiant + IP, AppServiceProvider) : vidée pour
 *   l'IP de la personne qui vient de se prouver, sinon elle attendrait encore une minute.
 * Identifiants d'un compte : son e-mail et son numéro VÉRIFIÉ (les deux ouvrent la connexion).
 */
final class LoginThrottle
{
    public static function failureKey(string $normalizedLogin): string
    {
        return 'login-fail:'.$normalizedLogin;
    }

    /** @return list<string> identifiants normalisés du compte */
    public static function identifiers(User $user): array
    {
        return array_values(array_filter([
            $user->email ? AuthController::normalizeLogin($user->email) : null,
            $user->hasVerifiedPhone() && $user->phone ? AuthController::normalizeLogin($user->phone) : null,
        ]));
    }

    public static function clearFor(User $user, ?string $ip = null): void
    {
        foreach (self::identifiers($user) as $login) {
            RateLimiter::clear(self::failureKey($login));
            if ($ip !== null) {
                // Même clé que le middleware throttle:auth (ThrottleRequests : md5(nom + clé)).
                RateLimiter::clear(md5('auth'.'login:'.$login.'|'.$ip));
            }
        }
    }
}
