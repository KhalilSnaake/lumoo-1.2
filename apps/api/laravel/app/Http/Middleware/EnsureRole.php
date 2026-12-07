<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restreint une route à un ou plusieurs rôles : ->middleware('role:admin') ou 'role:admin,livreur'.
 * Le contrôle est fait ici, côté serveur : masquer un bouton dans le front ne protège rien.
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! $user->hasRole(...$roles)) {
            abort(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
        }

        return $next($request);
    }
}
