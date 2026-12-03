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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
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

        // Même message, que l'email existe ou non : on ne révèle pas quels comptes existent.
        if (! $user || ! Hash::check($data['password'], $user->password)) {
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
