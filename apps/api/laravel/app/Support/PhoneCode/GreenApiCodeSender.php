<?php

namespace App\Support\PhoneCode;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Code envoyé par WhatsApp via Green API (green-api.com) : un compte WhatsApp ordinaire relié à une
 * « instance » (QR code scanné dans la console Green API). Message texte simple, sans modèle à faire
 * approuver ; il part vers n'importe quel numéro WhatsApp, dans la limite du forfait Green API
 * (le forfait gratuit « Developer » n'écrit qu'à 3 numéros).
 * Réglages dans le .env : GREEN_API_URL, GREEN_API_ID_INSTANCE, GREEN_API_TOKEN.
 */
final class GreenApiCodeSender implements CodeSender
{
    public function send(string $phone, string $code): void
    {
        $cfg = config('services.greenapi');

        if (! $cfg['id_instance'] || ! $cfg['token']) {
            throw new RuntimeException("Green API n'est pas configuré (GREEN_API_ID_INSTANCE, GREEN_API_TOKEN).");
        }

        $minutes = (int) config('lumoo.phone.code_minutes');
        $url = rtrim($cfg['url'], '/')."/waInstance{$cfg['id_instance']}/sendMessage/{$cfg['token']}";

        $response = Http::acceptJson()->asJson()->timeout(15)->connectTimeout(5)->post($url, [
            // Identifiant WhatsApp d'un contact : le numéro international sans « + », suivi de @c.us.
            'chatId' => preg_replace('/\D/', '', $phone).'@c.us',
            'message' => "Votre code Lumoo : *{$code}*\n\nIl est valable {$minutes} minutes. Ne le donnez à personne, même à quelqu'un qui dit travailler pour Lumoo.",
        ]);

        if ($response->failed() || ! $response->json('idMessage')) {
            // HTTP 466 : limite du forfait Green API atteinte (forfait gratuit : 3 numéros).
            // Le détail reste dans les journaux, sans le jeton (il est dans l'adresse, pas dans la réponse).
            throw new RuntimeException('Envoi Green API refusé (HTTP '.$response->status().') : '.$response->body());
        }
    }
}
