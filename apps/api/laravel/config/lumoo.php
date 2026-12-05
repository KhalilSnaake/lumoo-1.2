<?php

return [
    // Adresse du site (lien des emails « mot de passe oublié » côté web).
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    // Lien profond de l'application mobile pour la réinitialisation du mot de passe.
    'mobile_reset_url' => env('MOBILE_RESET_URL', 'lumoo://reset-password'),

    // Vérification du numéro de téléphone (code reçu par WhatsApp).
    'phone' => [
        // « log » : le code est écrit dans les journaux (développement). « whatsapp » : envoi réel.
        'driver' => env('PHONE_VERIFICATION_DRIVER', 'log'),
        // true : une commande exige un numéro vérifié. false : la vérification reste facultative.
        'required' => (bool) env('PHONE_VERIFICATION_REQUIRED', false),
        'code_minutes' => 10,
        // Un numéro vérifié le reste ce nombre de jours (le client ne revérifie pas à chaque commande).
        'verified_days' => 90,
        'max_sends_per_hour' => 3,
    ],
];
