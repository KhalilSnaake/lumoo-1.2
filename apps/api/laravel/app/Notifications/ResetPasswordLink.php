<?php

namespace App\Notifications;

use App\Support\AdminConsole;
use App\Support\MailText;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;

/**
 * Mail de réinitialisation du mot de passe, en français.
 *
 * La destination du lien (écran de l'application ou page du site) est fixée au moment
 * de la demande, pas au moment de l'écriture du mail : le lien reste juste même si
 * l'envoi passe un jour par une file d'attente. Les deux adresses viennent de la
 * configuration serveur, jamais de la requête (pas de redirection vers un site tiers).
 *
 * Envoi par la file d'attente (conteneur queue) : la réponse de « mot de passe oublié » met le
 * même temps que le compte existe ou non. Le jeton est chiffré dans la file (ShouldBeEncrypted).
 */
class ResetPasswordLink extends ResetPassword implements ShouldQueue, ShouldBeEncrypted
{
    use Queueable;

    public function __construct(#[\SensitiveParameter] string $token, public readonly string $platform = 'web')
    {
        parent::__construct($token);
    }

    protected function resetUrl($notifiable): string
    {
        $email = $notifiable->getEmailForPasswordReset();
        // Un administrateur choisit son nouveau mot de passe dans la console, pas sur la boutique.
        $site = $notifiable->isAdmin() ? (AdminConsole::origins()[0] ?? config('lumoo.frontend_url')) : config('lumoo.frontend_url');

        return $this->platform === 'mobile'
            ? config('lumoo.mobile_reset_url').'?'.http_build_query(['token' => $this->token, 'email' => $email])
            : rtrim($site, '/').'/?'.http_build_query(['reset_token' => $this->token, 'email' => $email]);
    }

    /** Lien envoyé, exposé pour les tests. */
    public function url(object $notifiable): string
    {
        return $this->resetUrl($notifiable);
    }

    public function toMail($notifiable): MailMessage
    {
        $minutes = config('auth.passwords.'.config('auth.defaults.passwords').'.expire');

        return (new MailMessage)
            ->subject('Lumoo — Réinitialisation de votre mot de passe')
            ->greeting(MailText::line('Bonjour {name},', ['name' => $notifiable->name]))
            ->line('Vous avez demandé à réinitialiser le mot de passe de votre compte Lumoo.')
            ->action('Choisir un nouveau mot de passe', $this->resetUrl($notifiable))
            ->line("Ce lien expire dans {$minutes} minutes.")
            ->line("Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe reste inchangé.")
            ->salutation('L’équipe Lumoo');
    }
}
