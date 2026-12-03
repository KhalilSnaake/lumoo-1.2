<?php

return [
    // Adresse du site (lien des emails « mot de passe oublié » côté web).
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),

    // Lien profond de l'application mobile pour la réinitialisation du mot de passe.
    'mobile_reset_url' => env('MOBILE_RESET_URL', 'lumoo://reset-password'),
];
