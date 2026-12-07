<?php

namespace App\Jobs;

use App\Models\User;
use App\Notifications\ResetPasswordLink;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Password;

/**
 * « Mot de passe oublié », traité par la file d'attente.
 *
 * La requête HTTP ne fait que mettre ce travail en file, que l'email existe ou non : même travail,
 * même temps de réponse. Ici seulement, on cherche le compte, on crée le jeton (bcrypt) et on met
 * le mail en file (ResetPasswordLink). Le courtier de Laravel garde ses protections : jeton à usage
 * unique, demandes rapprochées absorbées (throttle de config/auth.php).
 * Payload chiffré : il contient l'adresse email.
 */
class SendPasswordResetLink implements ShouldQueue, ShouldBeEncrypted
{
    use Queueable;

    public int $tries = 3;

    public array $backoff = [30, 120];

    public function __construct(
        public readonly string $email,
        public readonly string $platform = 'web',
    ) {}

    public function handle(): void
    {
        $platform = $this->platform === 'mobile' ? 'mobile' : 'web';

        Password::sendResetLink(
            ['email' => $this->email],
            function (User $user, string $token) use ($platform) {
                $user->notify(new ResetPasswordLink($token, $platform));
            },
        );
    }
}
