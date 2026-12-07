<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Lien de confirmation d'un e-mail ajouté depuis le profil. Envoyé à l'adresse EN ATTENTE
 * (users.pending_email) : elle ne devient l'e-mail du compte qu'après le clic.
 * Le lien signé est fabriqué au moment de la demande et chiffré dans la file d'attente.
 *
 * Aucun nom dans ce mail : l'adresse n'est pas encore vérifiée, et le nom du compte demandeur
 * (texte choisi par lui) arriverait dans un vrai mail Lumoo chez un inconnu. Comme EmailAlreadyRegistered.
 */
class ConfirmEmailLink extends Notification implements ShouldQueue, ShouldBeEncrypted
{
    use Queueable;

    public const MINUTES = 60;

    public function __construct(#[\SensitiveParameter] public readonly string $url) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Lumoo — Confirmez votre adresse e-mail')
            ->greeting('Bonjour,')
            ->line('Vous avez ajouté cette adresse e-mail à votre compte Lumoo.')
            ->action('Confirmer mon adresse', $this->url)
            ->line('Ce lien expire dans '.self::MINUTES.' minutes.')
            ->line("Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : l'adresse ne sera pas ajoutée.")
            ->salutation('L’équipe Lumoo');
    }
}
