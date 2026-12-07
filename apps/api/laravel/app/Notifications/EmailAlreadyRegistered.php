<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Envoyé À LA PLACE du lien de confirmation quand l'adresse ajoutée depuis le profil appartient
 * déjà à un compte Lumoo. La réponse de PATCH /auth/me est la même dans les deux cas : le profil ne
 * permet pas de tester quelles adresses ont un compte. Seul le titulaire de la boîte l'apprend.
 * Aucune donnée du compte demandeur dans le mail (pas même son nom).
 */
class EmailAlreadyRegistered extends Notification implements ShouldQueue, ShouldBeEncrypted
{
    use Queueable;

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Lumoo — Cette adresse a déjà un compte')
            ->greeting('Bonjour,')
            ->line("Quelqu'un a demandé à ajouter cette adresse e-mail à un compte Lumoo. Elle est déjà utilisée par un compte Lumoo : elle n'a pas été ajoutée.")
            ->line('Si c’est vous, connectez-vous avec cette adresse. Mot de passe oublié ? Utilisez « Mot de passe oublié » sur l’écran de connexion.')
            ->line("Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien n'a changé sur votre compte.")
            ->salutation('L’équipe Lumoo');
    }
}
