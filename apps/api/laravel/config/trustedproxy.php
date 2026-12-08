<?php

/*
| Relais de confiance (lu par le middleware TrustProxies de Laravel).
|
| En production, les requêtes passent par Caddy (HTTPS) puis nginx, dans le réseau Docker : sans ce
| réglage, l'API verrait l'adresse de Caddy pour tous les visiteurs, et les limites par IP (connexion,
| codes WhatsApp, commandes) s'appliqueraient à tout le monde à la fois. Caddy ne transmet pas un
| X-Forwarded-For envoyé par le visiteur : il le remplace par la vraie adresse du visiteur.
|
| TRUSTED_PROXIES : plages du réseau Docker, séparées par des virgules (voir deploy/env.production.example).
| Vide en local : aucun relais n'est cru (un téléphone du Wi-Fi ne peut pas se faire passer pour un autre).
*/

$proxies = array_values(array_filter(array_map('trim', explode(',', (string) env('TRUSTED_PROXIES', '')))));

return [
    'proxies' => $proxies ?: null,
];
