<?php

namespace App\Providers;

use App\Support\StorageOwnership;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // En développement, une faute de frappe dans un nom de champ fait planter au lieu d'être ignorée.
        Model::preventSilentlyDiscardingAttributes(! $this->app->isProduction());

        $this->configureRateLimits();
        // Mail de mot de passe oublié : voir App\Notifications\ResetPasswordLink.

        // Commande artisan lancée en root : storage/app est rendu à www-data à la fin
        // (sinon l'API ne peut plus créer de dossier d'images ; voir StorageOwnership).
        if ($this->app->runningInConsole() && ! $this->app->runningUnitTests()) {
            $this->app->terminating(fn () => StorageOwnership::restoreIfRoot());
        }
    }

    private function configureRateLimits(): void
    {
        // Toutes les routes de l'API.
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));

        // Connexion / inscription / mot de passe : 5 essais par minute pour un même email,
        // 20 par minute pour une même adresse IP (anti force brute).
        RateLimiter::for('auth', fn (Request $request) => [
            Limit::perMinute(5)->by('email:'.strtolower((string) $request->input('email')).'|'.$request->ip()),
            Limit::perMinute(20)->by('ip:'.$request->ip()),
        ]);

        // Passage de commande : 10 par minute et 60 par heure (compte ou adresse IP).
        RateLimiter::for('orders', fn (Request $request) => [
            Limit::perMinute(10)->by('m:'.($request->user('sanctum')?->id ?: $request->ip())),
            Limit::perHour(60)->by('h:'.($request->user('sanctum')?->id ?: $request->ip())),
        ]);

        // Suivi par numéro : 10 essais par minute par IP (empêche de balayer les numéros ou les codes).
        RateLimiter::for('track', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        // Validation de livraison par le livreur (en plus des 5 essais maximum par commande).
        RateLimiter::for('deliveries', fn (Request $request) => Limit::perMinute(20)->by($request->user()?->id ?: $request->ip()));

        // Formulaire de contact : 3 par minute et 10 par heure par adresse IP (anti spam).
        RateLimiter::for('contact', fn (Request $request) => [
            Limit::perMinute(3)->by('m:'.$request->ip()),
            Limit::perHour(10)->by('h:'.$request->ip()),
        ]);

        // Réponses aux messages : chacune envoie un e-mail.
        RateLimiter::for('contact-reply', fn (Request $request) => Limit::perMinute(10)->by($request->user()?->id ?: $request->ip()));

        // Enregistrement d'un jeton push : l'application le fait au démarrage et à la connexion.
        RateLimiter::for('devices', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));

        RateLimiter::for('uploads', fn (Request $request) => Limit::perMinute(30)->by($request->user()?->id ?: $request->ip()));
    }
}
