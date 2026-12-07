<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\SendPasswordResetLink;
use App\Models\User;
use App\Support\LoginThrottle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\ValidationException;

class PasswordResetController extends Controller
{
    /**
     * Envoie le lien de réinitialisation. Réponse identique que l'email existe ou non.
     * `platform` choisit le lien du mail (site ou application), parmi des adresses
     * configurées côté serveur : impossible de rediriger vers un site tiers.
     */
    public function forgot(Request $request): JsonResponse
    {
        $request->validate([
            'email' => ['required', 'string', 'email'],
            'platform' => ['nullable', 'in:web,mobile'],
        ]);

        // Tout le travail (recherche du compte, jeton, mail) se fait dans la file : la réponse est
        // immédiate et la même que le compte existe ou non (pas de différence de temps).
        SendPasswordResetLink::dispatch(
            strtolower($request->string('email')),
            $request->input('platform') === 'mobile' ? 'mobile' : 'web',
        );

        return response()->json([
            'message' => 'Si un compte existe avec cet email, un lien de réinitialisation vient d’être envoyé.',
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'confirmed', AuthController::passwordRule()],
        ]);

        $status = Password::reset(
            [...$data, 'email' => strtolower($data['email'])],
            function (User $user, string $password) use ($request) {
                $user->password = $password;
                $user->has_password = true; // compte créé par code qui a ajouté un e-mail
                $user->save();
                $user->tokens()->delete(); // déconnecte tous les appareils
                // Le lien du mail prouve le titulaire : ses échecs de connexion (blocage de 15 min) et la
                // limite d'une minute de cette IP sont vidés, il se connecte tout de suite.
                LoginThrottle::clearFor($user, $request->ip());
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'Le lien est invalide ou a expiré. Demandez-en un nouveau.']);
        }

        return response()->json(['message' => 'Mot de passe mis à jour. Vous pouvez vous connecter.']);
    }
}
