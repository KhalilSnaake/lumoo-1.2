<?php

namespace App\Providers;

use App\Http\Controllers\Api\V1\AuthController;
use App\Support\PhoneCode\CodeSender;
use App\Support\PhoneCode\GreenApiCodeSender;
use App\Support\PhoneCode\LogCodeSender;
use App\Support\PhoneCode\WhatsAppCodeSender;
use App\Support\StorageOwnership;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use RuntimeException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(CodeSender::class, function () {
            return match (config('lumoo.phone.driver')) {
                'whatsapp' => new WhatsAppCodeSender(),
                'greenapi' => new GreenApiCodeSender(),
                // Le mode « log » n'envoie rien : en production, on refuse plutôt que de faire croire que le code part.
                default => $this->app->isProduction()
                    ? throw new RuntimeException('PHONE_VERIFICATION_DRIVER=whatsapp ou greenapi est obligatoire en production.')
                    : new LogCodeSender(),
            };
        });
    }

    public function boot(): void
    {
        // En développement, une faute de frappe dans un nom de champ fait planter au lieu d'être ignorée.
        Model::preventSilentlyDiscardingAttributes(! $this->app->isProduction());

        $this->configureRateLimits();
        $this->forceCanonicalUrls();
        // Mail de mot de passe oublié : voir App\Notifications\ResetPasswordLink.

        // Commande artisan lancée en root : storage/app est rendu à www-data à la fin
        // (sinon l'API ne peut plus créer de dossier d'images ; voir StorageOwnership).
        if ($this->app->runningInConsole() && ! $this->app->runningUnitTests()) {
            $this->app->terminating(fn () => StorageOwnership::restoreIfRoot());
        }
    }

    /**
     * Toute adresse fabriquée par l'API (route(), url(), liens SIGNÉS : confirmation d'e-mail, documents
     * privés) part de APP_URL, jamais de l'en-tête Host de la requête. Sinon, avec « Host: site-pirate »,
     * le mail de confirmation contiendrait un lien vers le site pirate (qui récupère la signature).
     * La signature est vérifiée sur l'adresse reçue : un lien signé pour APP_URL ne passe pas avec un
     * autre Host. Les images publiques gardent volontairement l'adresse de la requête
     * (PublicImage::forRequest, sans signature).
     * Hôtes acceptés hors développement : trustHosts dans bootstrap/app.php.
     */
    private function forceCanonicalUrls(): void
    {
        $root = rtrim((string) config('app.url'), '/');
        if ($root === '') {
            return;
        }

        URL::forceRootUrl($root);
        if (str_starts_with($root, 'https://')) {
            URL::forceScheme('https');
        }
    }

    private function configureRateLimits(): void
    {
        // Toutes les routes de l'API.
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(120)->by($request->user()?->id ?: $request->ip()));

        // Connexion / inscription / changement de mot de passe (anti force brute), identifiant = e-mail
        // ou numéro normalisé (« 70 11 22 33 » et « +22370112233 » comptent ensemble) :
        // - 5 essais par minute pour un même couple (identifiant, IP) ;
        // - 20 par minute pour une même adresse IP.
        // Pas de compteur par identifiant seul ici (il bloquait aussi le « mot de passe oublié » du
        // titulaire) : les ÉCHECS de connexion par identifiant, toutes IP confondues, sont comptés
        // dans AuthController::login (10 par 15 minutes, remis à zéro après une connexion réussie).
        RateLimiter::for('auth', function (Request $request) {
            $login = AuthController::normalizeLogin(
                self::stringInput($request, 'login') ?: self::stringInput($request, 'email'),
            );

            return [
                Limit::perMinute(5)->by('login:'.$login.'|'.$request->ip()),
                Limit::perMinute(20)->by('ip:'.$request->ip()),
            ];
        });

        // Mot de passe oublié : compteurs propres (indépendants de la connexion). Pas de plafond par
        // adresse toutes IP confondues (il permettrait à un tiers de bloquer la récupération d'un
        // compte) ; le courtier de Laravel n'envoie de toute façon pas plus d'un mail par minute et par
        // compte (throttle de config/auth.php).
        RateLimiter::for('password-forgot', function (Request $request) {
            $email = strtolower(trim(self::stringInput($request, 'email')));

            return [
                Limit::perMinute(3)->by('forgot:'.$email.'|'.$request->ip()),
                Limit::perMinute(10)->by('forgot-ip:'.$request->ip()),
            ];
        });

        // Nouveau mot de passe avec le jeton du mail (64 caractères aléatoires : impossible à deviner).
        RateLimiter::for('password-reset', function (Request $request) {
            $email = strtolower(trim(self::stringInput($request, 'email')));

            return [
                Limit::perMinute(5)->by('reset:'.$email.'|'.$request->ip()),
                Limit::perMinute(20)->by('reset-ip:'.$request->ip()),
            ];
        });

        // Lien de confirmation d'e-mail (page + bouton) : par compte du lien ET adresse IP. Les liens
        // des autres comptes ouverts depuis le même réseau ne sont pas touchés.
        RateLimiter::for('email-confirm', fn (Request $request) => Limit::perMinute(10)
            ->by('email-confirm:'.self::routeParam($request, 'user').'|'.$request->ip()));

        // Passage de commande : 10 par minute et 60 par heure (compte ou adresse IP).
        RateLimiter::for('addresses', fn (Request $request) => Limit::perMinute(30)->by('addr:'.($request->user('sanctum')?->id ?: $request->ip())));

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

        // Paiement en ligne : demande de lien et vérification (le site vérifie toutes les 5 s pendant
        // que le client paie). Le rappel de NG Pay est limité par adresse IP.
        RateLimiter::for('payments', fn (Request $request) => Limit::perMinute(30)->by($request->user()?->id ?: $request->ip()));
        RateLimiter::for('payment-callback', fn (Request $request) => Limit::perMinute(60)->by($request->ip()));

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
    private static function routeParam(Request $request, string $key): string
    {
        $value = $request->route($key);

        return is_scalar($value) ? (string) $value : '';
    }

    private static function stringInput(Request $request, string $key): string
    {
        $value = $request->input($key);

        return is_string($value) ? $value : '';
    }
}
