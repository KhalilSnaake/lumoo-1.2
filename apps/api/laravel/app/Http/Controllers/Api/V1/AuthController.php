<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\PublicImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Sleep;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * Comptes et sessions.
 * - Web : session Laravel dans un cookie HttpOnly (le front n'envoie pas `device_name`).
 * - Mobile : jeton personnel Sanctum (le front envoie `device_name`), renvoyé une seule fois.
 */
class AuthController extends Controller
{
    public static function passwordRule(): Password
    {
        return Password::min(8)->letters()->numbers();
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'phone' => ['required', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            'password' => ['required', 'confirmed', self::passwordRule()],
            'address' => ['nullable', 'string', 'max:500'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        // Le rôle n'est jamais lu dans la requête : un compte créé ici est toujours « client ».
        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'phone' => $data['phone'],
            'password' => $data['password'],
            'address' => $data['address'] ?? '',
        ]);

        return $this->startSession($request, $user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ]);

        $user = User::where('email', strtolower($data['email']))->first();

        // Email inconnu : on calcule quand même un hachage (factice), pour que le temps de réponse
        // ne révèle pas quels comptes existent.
        if (! $user) {
            Hash::check($data['password'], self::dummyHash());
        }

        // Même message, que l'email existe ou non : on ne révèle pas quels comptes existent.
        if (! $user || ! self::checkPassword($data['password'], $user)) {
            throw ValidationException::withMessages(['email' => 'Email ou mot de passe incorrect.']);
        }

        if ($user->blocked) {
            return response()->json(['message' => 'Votre compte est bloqué. Contactez un administrateur.'], 423);
        }

        return $this->startSession($request, $user);
    }

    public function logout(Request $request): Response
    {
        $token = $request->user()->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        } else {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }

    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    public function updateMe(Request $request): UserResource
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'phone' => ['sometimes', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            // Avatar : uniquement une image envoyée à l'API (pas d'URL externe arbitraire).
            'avatar' => ['sometimes', 'nullable', 'string', 'max:500', PublicImage::rule()],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'city' => ['sometimes', 'nullable', 'string', 'max:100'],
            'gps_lat' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'gps_lng' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
        ]);

        $user = $request->user();
        $user->fill(array_map(fn ($v) => $v ?? '', array_diff_key($data, ['gps_lat' => 1, 'gps_lng' => 1])));
        if (array_key_exists('gps_lat', $data)) $user->gps_lat = $data['gps_lat'];
        if (array_key_exists('gps_lng', $data)) $user->gps_lng = $data['gps_lng'];
        $user->save();

        return new UserResource($user);
    }

    public function updatePassword(Request $request): Response
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', self::passwordRule()],
        ]);

        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Le mot de passe actuel est incorrect.']);
        }

        $user->password = $data['password'];
        $user->save();

        // Les autres appareils connectés sont déconnectés.
        $current = $user->currentAccessToken();
        $user->tokens()
            ->when($current instanceof PersonalAccessToken, fn ($q) => $q->whereKeyNot($current->getKey()))
            ->delete();

        return response()->noContent();
    }

    /** Suppression de son propre compte (exigence Google Play). */
    public function destroyMe(Request $request): Response
    {
        $user = $request->user();

        if ($user->isAdmin()) {
            abort(403, "Un compte administrateur ne peut pas être supprimé depuis l'application.");
        }

        // Le dossier d'un livreur (pièces d'identité, garant) doit rester disponible pour Lumoo :
        // seul un admin peut supprimer un compte livreur.
        if ($user->role === User::ROLE_COURIER) {
            abort(403, 'Pour supprimer un compte livreur, contactez Lumoo.');
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete(); // les commandes passées seront conservées, détachées du compte
        });

        if ($request->hasSession()) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->noContent();
    }

    /**
     * Vérifie le mot de passe d'un compte existant, en un temps qui ne dépend pas du coût du hash
     * enregistré (comptes importés de Supabase : bcrypt coût 10, contre 12 configuré).
     *
     * - Bon mot de passe sur un hash d'un autre coût : il est réenregistré au coût configuré
     *   (migration progressive, sans réinitialisation forcée).
     * - Mauvais mot de passe sur un hash moins coûteux : la réponse est complétée par une pause
     *   jusqu'au temps d'une vérification au coût configuré. Le temps de bcrypt est proportionnel
     *   à 2^coût : t(configuré) ≈ t(mesuré) × 2^(configuré − enregistré). Une pause plutôt qu'un
     *   second hachage factice : celui-ci s'ajouterait au premier (coût 10 + coût 12) et le compte
     *   resterait repérable, plus lent cette fois ; la pause, elle, ne consomme pas de processeur.
     */
    private static function checkPassword(#[\SensitiveParameter] string $password, User $user): bool
    {
        $stored = (string) $user->getAuthPassword();
        $started = hrtime(true);
        $ok = Hash::check($password, $stored);
        $elapsedMicro = (hrtime(true) - $started) / 1000;

        if ($ok) {
            if (Hash::needsRehash($stored)) {
                // Écriture directe : le cast « hashed » refuse un hash d'un autre coût, et un
                // changement technique n'a pas à toucher updated_at.
                $hash = Hash::make($password);
                User::whereKey($user->getKey())->toBase()->update(['password' => $hash]);
                $user->setRawAttributes([...$user->getAttributes(), 'password' => $hash], true);
            }

            return true;
        }

        $storedCost = password_get_info($stored)['options']['cost'] ?? null;
        $configuredCost = (int) config('hashing.bcrypt.rounds');
        if (config('hashing.driver') === 'bcrypt' && is_int($storedCost) && $storedCost < $configuredCost) {
            $factor = 2 ** min($configuredCost - $storedCost, 8); // borne : pas de pause démesurée
            Sleep::usleep((int) ($elapsedMicro * ($factor - 1)));
        }

        return false;
    }

    /**
     * Hachage d'un mot de passe aléatoire, au même coût que les vrais. Gardé en cache (PHP-FPM ne
     * garde rien d'une requête à l'autre) : sinon le calcul s'ajouterait au temps de réponse et
     * trahirait justement un email inconnu. La clé suit le coût configuré.
     */
    private static function dummyHash(): string
    {
        return Cache::rememberForever(
            'auth:dummy-hash:'.config('hashing.driver').':'.config('hashing.bcrypt.rounds'),
            fn () => Hash::make(bin2hex(random_bytes(16))),
        );
    }

    private function startSession(Request $request, User $user, int $status = 200): JsonResponse
    {
        $payload = ['user' => new UserResource($user)];

        if ($request->filled('device_name')) {
            $payload['token'] = $user->createToken($request->string('device_name')->limit(100)->toString())->plainTextToken;
        } else {
            Auth::guard('web')->login($user);
            $request->session()->regenerate(); // protection contre la fixation de session
        }

        return response()->json($payload, $status);
    }
}
