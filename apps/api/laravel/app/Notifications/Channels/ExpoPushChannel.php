<?php

namespace App\Notifications\Channels;

use App\Notifications\AppNotice;
use App\Support\ExpoPush;
use Illuminate\Notifications\Notification;

/** Canal « push » : le même message que la notification dans l'app, sur les téléphones du compte. */
class ExpoPushChannel
{
    public function send(object $notifiable, Notification $notification): void
    {
        if (! $notification instanceof AppNotice || ! method_exists($notifiable, 'deviceTokens')) {
            return;
        }

        $tokens = $notifiable->deviceTokens()->orderBy('id')->pluck('token');
        if ($tokens->isNotEmpty()) {
            ExpoPush::queue($tokens, $notification->title, $notification->message, $notification->pushData());
        }
    }
}
