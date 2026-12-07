<?php

namespace App\Providers;

use App\Http\Controllers\Api\V1\AuthController;
use App\Support\PhoneCode\CodeSender;
use App\Support\PhoneCode\LogCodeSender;
use App\Support\PhoneCode\WhatsAppCodeSender;
use App\Support\StorageOwnership;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(CodeSender::class, function () {
            return match (config('lumoo.phone.driver')) {
                'whatsapp' => new WhatsAppCodeSender(),
                // Le mode « log » n'envoie rien : en production, on refuse plutôt que de faire croire que le code part.
                default => $this->app->isProduction()
                    ? throw new RuntimeException('PHONE_VERIFICATION_DRIVER=whatsapp est obligatoire en production.')
                    : new LogCodeSender(),
            };
        });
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

        // Connexion / inscription / mot de passe (anti force brute), identifiant = e-mail ou numéro
        // normalisé (« 70 11 22 33 » et « +22370112233 » comptent ensemble) :
        // - 5 essais par minute pour un même couple (identifiant, IP) ;
        // - 10 essais par 15 minutes pour un même identifiant, toutes IP confondues (attaque répartie) ;
        // - 20 par minute pour une même adresse IP.
        RateLimiter::for('auth', function (Request $request) {
            $login = AuthController::normalizeLogin(
                self::stringInput($request, 'login') ?: self::stringInput($request, 'email'),
            );

            return array_values(array_filter([
                Limit::perMinute(5)->by('login:'.$login.'|'.$request->ip()),
                // Sans identifiant (ex. changement de mot de passe connecté) : pas de compteur commun à tous.
                $login !== '' ? Limit::perMinutes(15, 10)->by('login-all:'.$login) : null,
                Limit::perMinute(20)->by('ip:'.$request->ip()),
            ]));
        });

        // Passage de commande : 10 par minute et 60 par heure (compte ou adresse IP).
        RateLimiter::for('orders', fn (Request $request) => [
            Limit::perMinute(10)->by('m:'.($request->user('sanctum')?->id ?: $request->ip())),
            Limit::perHour(60)->by('h:'.($request->user('sanctum')?->id ?: $request->ip())),
        ]);

        // Suivi par numéro : 10 essais par minute par IP (empêche de balayer les numéros ou les codes).
        // Les essais AVEC un code sont en plus limités à 30 par heure pour un même numéro de commande,
        // quelle que soit l'IP (attaque répartie). Les consultations sans code n'y comptent pas :
        // sinon quelqu'un qui connaît le numéro pourrait bloquer le suivi du client pendant une heure.
        // Les codes faux sont aussi comptés par commande (OrderController::track : 5, puis 24 h).
        RateLimiter::for('track', fn (Request $request) => array_filter([
            Limit::perMinute(10)->by('ip:'.$request->ip()),
            $request->filled('delivery_code')
                ? Limit::perHour(30)->by('order:'.strtoupper(trim(self::stringInput($request, 'order_id'))))
                : null,
        ]));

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

        // Envoi d'un code WhatsApp, par adresse IP. Limite volontairement large : au Mali, beaucoup de
        // clients d'un même opérateur sortent par la même adresse (NAT d'opérateur). Le vrai frein est
        // dans PhoneVerificationController::sendCode (code récent non remplacé, couple numéro + IP,
        // plafond quotidien par numéro).
        RateLimiter::for('phone-send', fn (Request $request) => [
            Limit::perMinute(10)->by('m:'.$request->ip()),
            Limit::perHour(30)->by('h:'.$request->ip()),
        ]);
        RateLimiter::for('phone-verify', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
    }

    /**
     * Champ de la requête lu comme texte pour une clé de limite. Un tableau ou un objet
     * (ex. {"order_id": ["x"]}) donne une chaîne vide : la validation répond ensuite 422,
     * au lieu d'une erreur 500 « Array to string conversion ».
     */
    private static function stringInput(Request $request, string $key): string
    {
        $value = $request->input($key);

        return is_string($value) ? $value : '';
    }
}
