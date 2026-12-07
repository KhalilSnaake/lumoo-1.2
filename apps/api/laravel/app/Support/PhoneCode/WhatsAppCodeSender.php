<?php

namespace App\Support\PhoneCode;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Code envoyé par WhatsApp (API Cloud de Meta) avec un modèle de message « Authentification »
 * (corps = le code, bouton « Copier le code »). Le modèle doit être créé et approuvé dans
 * Meta Business Manager ; son nom et sa langue sont réglés dans le .env (WHATSAPP_*).
 */
final class WhatsAppCodeSender implements CodeSender
{
    public function send(string $phone, string $code): void
    {
        $cfg = config('services.whatsapp');

        if (! $cfg['token'] || ! $cfg['phone_number_id']) {
            throw new RuntimeException("WhatsApp n'est pas configuré (WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID).");
        }

        $response = Http::withToken($cfg['token'])->acceptJson()->asJson()->timeout(15)->connectTimeout(5)
            ->post("https://graph.facebook.com/{$cfg['api_version']}/{$cfg['phone_number_id']}/messages", [
                'messaging_product' => 'whatsapp',
                'to' => ltrim($phone, '+'),
                'type' => 'template',
                'template' => [
                    'name' => $cfg['template'],
                    'language' => ['code' => $cfg['template_language']],
                    'components' => [
                        ['type' => 'body', 'parameters' => [['type' => 'text', 'text' => $code]]],
                        ['type' => 'button', 'sub_type' => 'url', 'index' => '0', 'parameters' => [['type' => 'text', 'text' => $code]]],
                    ],
                ],
            ]);

        if ($response->failed()) {
            // Le détail (réponse de Meta) reste dans les journaux, pas dans la réponse au client.
            throw new RuntimeException('Envoi WhatsApp refusé (HTTP '.$response->status().') : '.$response->body());
        }
    }
}
