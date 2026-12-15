<?php

namespace App\Http\Middleware;

use App\Support\AdminConsole;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Administration et boutique ne se mélangent pas :
 * - une session d'administrateur n'existe que dans la console, une session client ou livreur que sur
 *   la boutique (une session ouverte avant cette règle est fermée) ;
 * - les routes /admin refusent les jetons de l'application mobile, qui n'a pas d'écran d'administration.
 * Le contrôle du rôle (EnsureRole) reste fait en plus.
 */
class EnsureConsoleSeparation
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user || ! AdminConsole::enforced()) {
            return $next($request);
        }

        if ($user->currentAccessToken() instanceof PersonalAccessToken) {
            abort_if($request->is('api/v1/admin', 'api/v1/admin/*'), 403, "L'administration se fait depuis la console Lumoo.");

            return $next($request);
        }

        if ($user->isAdmin() !== AdminConsole::isRequest($request)) {
            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json(['message' => 'Connectez-vous pour continuer.'], 401);
        }

        return $next($request);
    }
}
