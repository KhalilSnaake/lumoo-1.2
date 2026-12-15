<?php

namespace App\Support;

use Illuminate\Http\Request;

/**
 * Console d'administration (office.<domaine>) : application séparée de la boutique.
 *
 * Le navigateur écrit lui-même l'en-tête Origin ; une page de la boutique, même piratée, ne peut pas
 * se faire passer pour la console. On s'en sert pour donner à la console SA session et SON jeton CSRF,
 * et pour n'accepter les routes /admin que depuis elle (EnsureConsoleSeparation).
 */
final class AdminConsole
{
    /** Jeton CSRF de la console, lu par apps/admin (initCore : csrfCookie). */
    public const CSRF_COOKIE = 'XSRF-TOKEN-CONSOLE';

    /** @return list<string> adresses de la console, ex. https://office.lumoo.ml */
    public static function origins(): array
    {
        return config('lumoo.admin_origins', []);
    }

    /**
     * Séparation active dès qu'une adresse est connue. En production elle l'est toujours : sans
     * adresse réglée, l'administration est fermée plutôt qu'ouverte à la boutique.
     */
    public static function enforced(): bool
    {
        return self::origins() !== [] || app()->isProduction();
    }

    public static function isRequest(Request $request): bool
    {
        $source = $request->headers->get('origin') ?: $request->headers->get('referer');
        if (! is_string($source) || ! preg_match('#^https?://[^/]+#i', $source, $m)) {
            return false;
        }

        return in_array(strtolower($m[0]), self::origins(), true);
    }

    /** Nom du cookie de session : un pour la boutique, un autre pour la console. */
    public static function sessionCookie(string $base): string
    {
        return $base.'-console';
    }
}
