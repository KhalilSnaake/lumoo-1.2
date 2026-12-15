<?php

namespace App\Http\Middleware;

use App\Support\AdminConsole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Requête venue de la console d'administration : elle utilise son propre cookie de session.
 * Être connecté à la console ne connecte donc jamais à la boutique, et inversement.
 */
class UseConsoleSession
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! AdminConsole::isRequest($request)) {
            return $next($request);
        }

        $shopCookie = config('session.cookie');
        $name = AdminConsole::sessionCookie($shopCookie);
        config(['session.cookie' => $name]);
        app('session')->driver()->setName($name);

        try {
            return $next($request);
        } finally {
            // Processus réutilisé pour une autre requête (tests) : on remet le nom de la boutique.
            config(['session.cookie' => $shopCookie]);
            app('session')->driver()->setName($shopCookie);
        }
    }
}
