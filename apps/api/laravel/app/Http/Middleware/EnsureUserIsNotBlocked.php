<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

/**
 * Un compte bloqué est refusé sur TOUTES les routes authentifiées, y compris un admin.
 * Sa session (web) est fermée et son jeton (mobile) révoqué : le blocage est réel,
 * pas seulement un masquage dans l'interface.
 */
class EnsureUserIsNotBlocked
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user?->blocked) {
            $token = $user->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            } elseif ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->json([
                'message' => 'Votre compte est bloqué. Contactez un administrateur.',
            ], 423);
        }

        return $next($request);
    }
}
