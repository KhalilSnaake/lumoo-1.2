<?php

return [
    // Adresse du site (lien des emails « mot de passe oublié » côté web).
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    // Page de la boutique (index.html de la dernière mise en ligne), reprise pour les pages produits
    // servies à Google et WhatsApp (App\Http\Controllers\SeoController). En production, le dossier
    // du site est monté en lecture seule dans le conteneur php (docker-compose.prod.yml).
    'web_index' => env('WEB_INDEX_PATH', '/srv/web/current/index.html'),

    // Adresses de la console d'administration, séparées par des virgules. Sans réglage : les adresses
    // « office.… » déjà autorisées dans CORS_ALLOWED_ORIGINS (cas de la production).
    'admin_origins' => array_values(array_filter(
        array_map(fn ($o) => strtolower(rtrim(trim($o), '/')), explode(',', (string) (env('ADMIN_ORIGINS') ?: env('CORS_ALLOWED_ORIGINS', '')))),
        fn ($o) => $o !== '' && (env('ADMIN_ORIGINS') || str_contains($o, '://office.')),
    )),

    // Lien profond de l'application mobile pour la réinitialisation du mot de passe.
    'mobile_reset_url' => env('MOBILE_RESET_URL', 'lumoo://reset-password'),

    // Vérification du numéro de téléphone (code reçu par WhatsApp).
    'phone' => [
        // « log » : le code est écrit dans les journaux (développement). Envoi réel par WhatsApp :
        // « whatsapp » (API Cloud de Meta, modèle approuvé) ou « greenapi » (Green API, message texte).
        'driver' => env('PHONE_VERIFICATION_DRIVER', 'log'),
        // Commander exige toujours une connexion. true : en plus, le numéro de la commande doit être
        // le numéro VÉRIFIÉ du compte. false : la vérification reste facultative pour un compte connecté.
        'required' => (bool) env('PHONE_VERIFICATION_REQUIRED', false),
        'code_minutes' => 10,
        // Limites d'envoi (chaque envoi coûte un message WhatsApp ; voir PhoneVerificationController::sendCode).
        // Un code encore valable, envoyé il y a moins de N secondes, n'est pas remplacé (aucun nouvel envoi).
        'resend_seconds' => 60,
        // Envois par heure pour un même couple (numéro, adresse IP).
        'max_sends_per_phone_ip_hour' => 5,
        // Envois par jour pour un même numéro, toutes adresses confondues (plafond de coût).
        'max_sends_per_phone_day' => 10,
    ],
];
