<?php

namespace App\Notifications;

use App\Models\ContactMessage;
use App\Support\MailText;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Réponse de l'équipe Lumoo à un message du formulaire de contact.
 *
 * L'adresse du visiteur n'est pas vérifiée : n'importe qui peut saisir celle d'un autre. Le message
 * du visiteur n'est donc PLUS cité dans la réponse (sinon 500 caractères choisis par un inconnu
 * partiraient dans un vrai mail Lumoo) : seule sa date est rappelée. Restent l'objet (MailText::subject :
 * une ligne, adresses désamorcées, 80 caractères) et le nom (format PersonName + MailText).
 */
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
        $subject = filled($this->contact->subject)
            ? 'Re : '.MailText::subject($this->contact->subject, 80)
            : 'Réponse à votre message';

        $mail = (new MailMessage)
            ->subject($subject)
            ->greeting(MailText::line('Bonjour {name},', ['name' => $this->contact->name]));

        // La réponse, écrite par l'équipe Lumoo, est laissée telle quelle (lignes Markdown).
        foreach (preg_split('/\R/', $this->response) as $line) {
            $mail->line($line);
        }

        $date = $this->contact->created_at?->format('d/m/Y');

        return $mail
            ->line('—')
            ->line($date ? "Réponse à votre message envoyé le {$date} depuis le formulaire de contact Lumoo." : 'Réponse à votre message envoyé depuis le formulaire de contact Lumoo.')
            ->salutation("L'équipe Lumoo");
    }
}
