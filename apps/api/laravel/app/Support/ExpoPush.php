<?php

namespace App\Support;

use App\Jobs\SendExpoPush;
use App\Models\DeviceToken;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/**
 * Envoi de notifications push via le service Expo Push.
 * Les envois passent par la file d'attente (Redis) : une requête de l'API n'attend jamais
 * les serveurs d'Expo, et un échec réseau est réessayé sans bloquer personne.
 */
final class ExpoPush
{
    /** Expo accepte 100 messages par requête. */
    public const BATCH = 100;

    /**
     * Met en file un push pour chacun des jetons, par paquets de 100.
     *
     * @param  iterable<string>  $tokens
     * @param  array{type?: string, orderId?: string|null}  $data  Lu par l'app au tap (ouvre la commande).
     */
    public static function queue(iterable $tokens, string $title, string $body, array $data = []): void
    {
        collect($tokens)->unique()->values()->chunk(self::BATCH)->each(
            fn ($chunk) => SendExpoPush::dispatch($chunk->values()->all(), $title, $body, array_filter($data, fn ($v) => $v !== null)),
        );
    }

    public static function client(): PendingRequest
    {
        $request = Http::acceptJson()->asJson()->timeout(15)->connectTimeout(5);
        $token = config('services.expo.access_token');

        return $token ? $request->withToken($token) : $request;
    }

    /** Le téléphone a désinstallé l'app ou retiré l'autorisation : on oublie son jeton. */
    public static function forget(array $tokens): void
    {
        if ($tokens) {
            DeviceToken::whereIn('token', $tokens)->delete();
        }
    }
}
