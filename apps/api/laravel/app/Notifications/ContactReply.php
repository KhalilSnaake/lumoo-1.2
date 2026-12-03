<?php

namespace App\Notifications;

use App\Models\ContactMessage;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Réponse de l'équipe Lumoo à un message du formulaire de contact. */
class ContactReply extends Notification
{
    public function __construct(
        public readonly ContactMessage $contact,
        public readonly string $response,
    ) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $subject = $this->contact->subject ? 'Re : '.$this->contact->subject : 'Réponse à votre message';

        // Texte brut découpé en lignes : MailMessage échappe le contenu (pas d'injection HTML).
        $mail = (new MailMessage)
            ->subject($subject)
            ->greeting('Bonjour '.$this->contact->name.',');

        foreach (preg_split('/\R/', $this->response) as $line) {
            $mail->line($line);
        }

        return $mail
            ->line('—')
            ->line('Votre message du '.$this->contact->created_at?->format('d/m/Y').' :')
            ->line('« '.mb_strimwidth($this->contact->message, 0, 500, '…').' »')
            ->salutation("L'équipe Lumoo");
    }
}
