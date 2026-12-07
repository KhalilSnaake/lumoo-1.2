<?php

namespace App\Support\Payment;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * API NG Pay v2 (https://xtransfert.net/api/documentation/#/developpeurs/documentation).
 * Login et mot de passe dans chaque appel ; seules les adresses IP autorisées par NG SYSTEM
 * reçoivent une réponse. Le rappel (callback) de NG Pay n'est pas signé : un paiement n'est
 * considéré comme fait qu'après checkStatus().
 */
final class NgPayClient
{
    public static function configured(): bool
    {
        return (bool) config('services.ngpay.login') && (bool) config('services.ngpay.password');
    }

    /** Lien de la page de paiement NG Pay pour cette référence (jamais envoyée deux fois). */
    public function payLink(string $reference, int $amount, string $description, string $callbackUrl): string
    {
        $data = $this->post('/ngpay/payLink', [
            'orderId' => $reference,
            'callback_url' => $callbackUrl,
            'description' => $description,
            'montant' => $amount,
        ]);

        $url = $data['response']['paymentUrl'] ?? null;
        if (($data['status'] ?? null) !== 'OK' || ! is_string($url) || ! str_starts_with($url, 'https://')) {
            throw new RuntimeException('NG Pay a refusé le lien de paiement : '.($data['message'] ?? 'réponse inattendue'));
        }

        return $url;
    }

    /**
     * État réel du paiement auprès de NG Pay.
     *
     * @return array{paid: bool, mode: ?string, transaction_id: ?string}
     */
    public function checkStatus(string $reference): array
    {
        $data = $this->post('/ngpay/check/status', ['orderId' => $reference]);
        $response = is_array($data['response'] ?? null) ? $data['response'] : [];
        $paid = ($data['status'] ?? null) === 'OK' && strtoupper((string) ($response['etat'] ?? '')) === 'VALIDE';

        return [
            'paid' => $paid,
            'mode' => $paid ? substr((string) ($response['modePayment'] ?? ''), 0, 30) ?: null : null,
            'transaction_id' => $paid ? substr((string) ($response['transaction_id'] ?? ''), 0, 100) ?: null : null,
        ];
    }

    /** @return array<string, mixed> */
    private function post(string $path, array $payload): array
    {
        if (! self::configured()) {
            throw new RuntimeException("NG Pay n'est pas configuré (NGPAY_LOGIN, NGPAY_PASSWORD).");
        }

        $response = Http::acceptJson()->asJson()->timeout(20)->connectTimeout(5)
            ->post(rtrim((string) config('services.ngpay.url'), '/').$path, [
                'login' => config('services.ngpay.login'),
                'password' => config('services.ngpay.password'),
                ...$payload,
            ]);

        $data = $response->json();
        if (! $response->successful() || ! is_array($data)) {
            // Le corps de la requête (identifiants) n'est jamais repris dans le message.
            throw new RuntimeException('NG Pay ne répond pas correctement (HTTP '.$response->status().') : '.mb_substr($response->body(), 0, 300));
        }
        // Adresse IP du serveur non déclarée à NG SYSTEM : ce n'est pas « pas encore payé ».
        if (($data['status'] ?? null) === 'KO' && str_contains(mb_strtolower((string) ($data['message'] ?? '')), 'adresse ip')) {
            throw new RuntimeException('NG Pay refuse l\'adresse IP du serveur : '.$data['message']);
        }

        return $data;
    }
}
