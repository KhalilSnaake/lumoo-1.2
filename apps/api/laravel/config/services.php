<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Notifications push de l'application mobile (service Expo Push).
    // Le jeton d'accès est facultatif : il devient obligatoire si « Enhanced Security for Push »
    // est activé dans le projet Expo (recommandé en production).
    'expo' => [
        'access_token' => env('EXPO_ACCESS_TOKEN'),
        'push_url' => 'https://exp.host/--/api/v2/push/send',
        'receipts_url' => 'https://exp.host/--/api/v2/push/getReceipts',
    ],

    // Ancien projet Supabase : uniquement pour la commande « supabase:import-images »
    // (rapatriement des images). À retirer du .env une fois l'import terminé.
    'supabase' => [
        'url' => env('SUPABASE_URL'),
        'key' => env('SUPABASE_KEY'),
    ],

    // Code de vérification du téléphone envoyé par WhatsApp (API Cloud de Meta), avec un modèle de
    // message « Authentification » approuvé. Voir App\Support\PhoneCode\WhatsAppCodeSender.
    'whatsapp' => [
        'token' => env('WHATSAPP_TOKEN'),
        'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
        'template' => env('WHATSAPP_TEMPLATE', 'lumoo_code'),
        'template_language' => env('WHATSAPP_TEMPLATE_LANGUAGE', 'fr'),
        'api_version' => env('WHATSAPP_API_VERSION', 'v21.0'),
    ],

    // Autre façon d'envoyer le code par WhatsApp : Green API (compte WhatsApp relié à une instance,
    // message texte sans modèle). Voir App\Support\PhoneCode\GreenApiCodeSender.
    'greenapi' => [
        'url' => env('GREEN_API_URL', 'https://api.green-api.com'),
        'id_instance' => env('GREEN_API_ID_INSTANCE'),
        'token' => env('GREEN_API_TOKEN'),
    ],

    // Paiement en ligne NG Pay (NG SYSTEM, plateforme XTRANSFERT) : Orange Money, Moov Money,
    // Sama Money, Wave et carte bancaire sur une seule page. Seules les adresses IP déclarées à
    // NG SYSTEM peuvent appeler l'API. Voir App\Support\Payment\NgPayClient.
    'ngpay' => [
        'url' => env('NGPAY_URL', 'https://xtransfert.net/cross-transfert-service'),
        'login' => env('NGPAY_LOGIN'),
        'password' => env('NGPAY_PASSWORD'),
        // Adresse publique appelée par NG Pay quand un paiement réussit. Par défaut : APP_URL.
        'callback_url' => env('NGPAY_CALLBACK_URL'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
