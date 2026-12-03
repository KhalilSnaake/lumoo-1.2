<?php

namespace App\Jobs;

use App\Support\ExpoPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use RuntimeException;

/**
 * Relit les accusés de réception d'Expo pour oublier les appareils qui n'existent plus
 * (Expo demande de cesser d'écrire aux jetons « DeviceNotRegistered »).
 */
class CheckExpoPushReceipts implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public array $backoff = [300, 1800];

    /** @param  array<string, string>  $receipts  identifiant du ticket → jeton */
    public function __construct(public readonly array $receipts) {}

    public function handle(): void
    {
        $response = ExpoPush::client()->post(config('services.expo.receipts_url'), [
            'ids' => array_keys($this->receipts),
        ]);

        if ($response->serverError() || $response->status() === 429) {
            throw new RuntimeException("Expo Push indisponible (HTTP {$response->status()}).");
        }
        if ($response->failed()) {
            return; // accusés illisibles : sans gravité, on réessaiera au prochain envoi
        }

        $invalid = [];
        foreach ((array) $response->json('data', []) as $id => $receipt) {
            if (($receipt['details']['error'] ?? null) === 'DeviceNotRegistered' && isset($this->receipts[$id])) {
                $invalid[] = $this->receipts[$id];
            }
        }

        ExpoPush::forget($invalid);
    }
}
