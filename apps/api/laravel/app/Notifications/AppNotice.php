<?php

namespace App\Notifications;

use App\Notifications\Channels\ExpoPushChannel;
use Illuminate\Notifications\Notification;

/**
 * Notification affichée dans l'application (cloche du site, écran du mobile).
 * Stockée en base (le front l'interroge toutes les 30 secondes) et envoyée en push
 * aux téléphones rattachés au compte.
 */
class AppNotice extends Notification
{
    public const TYPES = ['new_order', 'assignment', 'status_change', 'general', 'new_message'];

    public function __construct(
        public readonly string $kind,
        public readonly string $title,
        public readonly string $message,
        public readonly ?string $orderId = null,
    ) {}

    /** En base (cloche, écran Notifications) et en push sur les téléphones du compte. */
    public function via(object $notifiable): array
    {
        return ['database', ExpoPushChannel::class];
    }

    /** Données lues par l'app mobile au tap : `orderId` ouvre la commande. */
    public function pushData(): array
    {
        return ['type' => $this->kind, 'orderId' => $this->orderId];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => $this->kind,
            'title' => $this->title,
            'message' => $this->message,
            'order_id' => $this->orderId,
        ];
    }
}
