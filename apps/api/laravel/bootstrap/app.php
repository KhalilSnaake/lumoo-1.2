<?php

use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\EnsureUserIsNotBlocked;
use App\Support\WaitDelay;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Le site web (même site que l'API) s'authentifie par cookie de session Sanctum ;
        // l'application mobile par jeton. Les deux passent par le garde « sanctum ».
        $middleware->statefulApi();
        $middleware->throttleApi('api');
        $middleware->alias([
            'role' => EnsureRole::class,
            'not_blocked' => EnsureUserIsNotBlocked::class,
        ]);
        // Compte bloqué et rôle vérifiés AVANT la liaison des modèles ({user}, {product}…) :
        // sinon un non-admin recevrait 404 au lieu de 403 et pourrait sonder les identifiants existants.
        $middleware->prependToPriorityList(SubstituteBindings::class, EnsureUserIsNotBlocked::class);
        $middleware->prependToPriorityList(SubstituteBindings::class, EnsureRole::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // 404 en français, sans révéler le nom du modèle recherché.
        $exceptions->render(function (NotFoundHttpException $e, Request $request) {
            if ($request->is('api/*')) {
                $message = $e->getPrevious() instanceof ModelNotFoundException || $e->getMessage() === ''
                    ? 'Élément introuvable.'
                    : $e->getMessage();

                return response()->json(['message' => $message], 404);
            }
        });

        // Non connecté (ex. POST /orders sans session ni jeton) : message en français.
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Connectez-vous pour continuer.'], 401);
            }
        });

        // Limite de fréquence (middleware throttle) : message en français avec le délai d'attente,
        // au lieu de « Too Many Attempts. ». Les en-têtes Retry-After / X-RateLimit-* sont gardés.
        $exceptions->render(function (ThrottleRequestsException $e, Request $request) {
            if ($request->is('api/*')) {
                $retryAfter = (int) ($e->getHeaders()['Retry-After'] ?? 60);

                return response()->json([
                    'message' => 'Trop de demandes. Réessayez '.WaitDelay::human($retryAfter).'.',
                    'retry_after' => $retryAfter,
                ], 429, $e->getHeaders());
            }
        });
    })->create();
