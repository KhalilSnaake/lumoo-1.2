<?php

namespace App\Jobs;

use App\Support\ExpoPush;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use RuntimeException;

/**
 * Envoie un paquet de push (100 au plus) au service Expo.
 * - Panne d'Expo (5xx, 429, réseau) : exception → la file réessaie plus tard.
 * - Jeton invalide (DeviceNotRegistered) : supprimé tout de suite.
 * - Les accusés de réception sont relus 15 minutes plus tard (CheckExpoPushReceipts) :
 *   certains appareils désinstallés ne sont signalés qu'à ce moment-là.
 */
class SendExpoPush implements ShouldQueue
{
    use Queueable;

    /**
     * Son signature Lumoo et canal Android « Commandes Lumoo », créés par l'app
     * (apps/mobile/src/lib/push.ts). Un canal absent du téléphone = notification non affichée :
     * ne changer ces valeurs qu'avec une nouvelle version de l'app.
     */
    public const CHANNEL = 'lumoo';

    public const SOUND = 'lumoo_notif.wav';

    public int $tries = 4;

    /** Délais entre les essais, en secondes. */
    public array $backoff = [30, 120, 600];

    /** @param  list<string>  $tokens */
    public function __construct(
        public readonly array $tokens,
        public readonly string $title,
        public readonly string $body,
        public readonly array $data = [],
    ) {}

    public function handle(): void
    {
        $messages = array_map(fn (string $token) => [
            'to' => $token,
            'title' => $this->title,
            'body' => $this->body,
            'data' => (object) $this->data,
            'sound' => self::SOUND, // iOS ; sur Android, c'est le canal qui porte le son
            'priority' => 'high',
            'channelId' => self::CHANNEL,
        ], $this->tokens);

        $response = ExpoPush::client()->post(config('services.expo.push_url'), $messages);

        if ($response->serverError() || $response->status() === 429) {
            throw new RuntimeException("Expo Push indisponible (HTTP {$response->status()}).");
        }
        if ($response->failed()) {
            // Requête refusée (400…) : la renvoyer telle quelle échouerait encore.
            report(new RuntimeException("Expo Push a refusé l'envoi (HTTP {$response->status()}) : ".$response->body()));

            return;
        }

        // Un ticket par message, dans le même ordre que l'envoi.
        $invalid = [];
        $receipts = [];
        foreach ((array) $response->json('data', []) as $i => $ticket) {
            $token = $this->tokens[$i] ?? null;
            if (! $token) {
                continue;
            }
            if (($ticket['status'] ?? null) === 'ok' && isset($ticket['id'])) {
                $receipts[$ticket['id']] = $token;
            } elseif (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered') {
                $invalid[] = $token;
            }
        }

        ExpoPush::forget($invalid);
        if ($receipts) {
            CheckExpoPushReceipts::dispatch($receipts)->delay(now()->addMinutes(15));
        }
    }
}
