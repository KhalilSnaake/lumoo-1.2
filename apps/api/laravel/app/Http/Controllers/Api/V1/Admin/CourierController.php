<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\CourierProfile;
use App\Models\User;
use App\Support\PrivateFile;
use App\Support\PersonName;
use App\Support\PublicImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Throwable;

/**
 * Livreurs : compte + dossier d'identité (pièce du livreur, garant, pièce du garant).
 * Les pièces vont sur le disque privé ; la photo de profil est publique (avatar).
 */
class CourierController extends Controller
{
    private const PHONE = 'regex:/^\+?[0-9 ]{8,16}$/';

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => PersonName::rules('required'),
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'phone' => ['required', 'string', self::PHONE],
            'password' => ['required', AuthController::passwordRule()],
            'address' => ['nullable', 'string', 'max:500'],
            ...$this->dossierRules(documentsRequired: true),
        ]);

        $stored = [];
        try {
            $user = DB::transaction(function () use ($request, $data, &$stored) {
                $user = new User([
                    'name' => $data['name'],
                    'email' => strtolower($data['email']),
                    'phone' => $data['phone'],
                    'password' => $data['password'],
                    'address' => $data['address'] ?? '',
                ]);
                $user->role = User::ROLE_COURIER;
                $user->save();

                if ($request->hasFile('profile_photo')) {
                    $user->avatar = $stored[] = PublicImage::store($request->file('profile_photo'), 'avatar');
                    $user->save();
                }

                $profile = new CourierProfile($this->guarantorFields($data));
                $profile->user_id = $user->id;
                $profile->identity_document_path = $stored[] = PrivateFile::store($request->file('identity_document'), "couriers/{$user->id}");
                $profile->guarantor_identity_document_path = $stored[] = PrivateFile::store($request->file('guarantor_identity_document'), "couriers/{$user->id}");
                $profile->save();

                return $user;
            });
        } catch (Throwable $e) {
            $this->cleanup($stored);
            throw $e;
        }

        return (new UserResource($user))->response()->setStatusCode(201);
    }

    /** Envoyé en POST + `_method=PATCH` (PHP ne lit pas les fichiers d'un vrai PATCH multipart). */
    public function update(Request $request, User $user): UserResource
    {
        abort_unless($user->role === User::ROLE_COURIER, 404);
        $profile = $user->courierProfile;

        $data = $request->validate([
            'name' => PersonName::rules('required', $user->name),
            'email' => ['required', 'string', 'email', 'max:254', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['required', 'string', self::PHONE],
            'password' => ['nullable', AuthController::passwordRule()],
            'address' => ['nullable', 'string', 'max:500'],
            // Pièces obligatoires seulement si le dossier n'en a pas encore.
            ...$this->dossierRules(documentsRequired: false),
            'identity_document' => PrivateFile::rules(required: ! $profile?->identity_document_path),
            'guarantor_identity_document' => PrivateFile::rules(required: ! $profile?->guarantor_identity_document_path),
        ]);

        $stored = [];
        $replaced = [];
        try {
            DB::transaction(function () use ($request, $data, $user, $profile, &$stored, &$replaced) {
                $user->fill([
                    'name' => $data['name'],
                    'email' => strtolower($data['email']),
                    'phone' => $data['phone'],
                    'address' => $data['address'] ?? '',
                ]);
                if (! empty($data['password'])) {
                    $user->password = $data['password'];
                }
                if ($request->hasFile('profile_photo')) {
                    $user->avatar = $stored[] = PublicImage::store($request->file('profile_photo'), 'avatar');
                }
                $user->save();
                if (! empty($data['password'])) {
                    $user->tokens()->delete(); // nouveau mot de passe : reconnexion sur ses appareils
                }

                $profile ??= tap(new CourierProfile, fn ($p) => $p->user_id = $user->id);
                $profile->fill($this->guarantorFields($data));
                foreach (['identity_document', 'guarantor_identity_document'] as $field) {
                    if ($request->hasFile($field)) {
                        $replaced[] = $profile->{$field.'_path'};
                        $profile->{$field.'_path'} = $stored[] = PrivateFile::store($request->file($field), "couriers/{$user->id}");
                    }
                }
                $profile->save();
            });
        } catch (Throwable $e) {
            $this->cleanup($stored);
            throw $e;
        }

        // Les anciennes pièces ne sont effacées qu'une fois les nouvelles enregistrées.
        foreach ($replaced as $path) {
            PrivateFile::delete($path);
        }

        return new UserResource($user->fresh());
    }

    /** Dossier d'identité avec des liens de lecture valables 5 minutes. 404 si pas de dossier. */
    public function verification(User $user): JsonResponse
    {
        abort_unless($user->role === User::ROLE_COURIER, 404);
        $profile = $user->courierProfile;
        abort_unless($profile, 404, "Ce livreur n'a pas encore de dossier.");

        return response()->json(['data' => [
            'guarantor_name' => $profile->guarantor_name,
            'guarantor_phone' => $profile->guarantor_phone,
            'guarantor_address' => $profile->guarantor_address,
            'guarantor_consent' => $profile->guarantor_consent,
            'identity_document' => PrivateFile::describe($profile->identity_document_path),
            'guarantor_identity_document' => PrivateFile::describe($profile->guarantor_identity_document_path),
        ]]);
    }

    private function dossierRules(bool $documentsRequired): array
    {
        return [
            'guarantor_name' => ['required', 'string', 'min:2', 'max:120'],
            'guarantor_phone' => ['required', 'string', self::PHONE],
            'guarantor_address' => ['required', 'string', 'min:3', 'max:500'],
            'guarantor_consent' => ['accepted'],
            'profile_photo' => ['nullable', 'file', 'mimetypes:image/jpeg,image/png,image/webp', 'max:5120'],
            'identity_document' => PrivateFile::rules($documentsRequired),
            'guarantor_identity_document' => PrivateFile::rules($documentsRequired),
        ];
    }

    private function guarantorFields(array $data): array
    {
        return [
            'guarantor_name' => $data['guarantor_name'],
            'guarantor_phone' => $data['guarantor_phone'],
            'guarantor_address' => $data['guarantor_address'],
            'guarantor_consent' => true,
        ];
    }

    /** Si l'enregistrement échoue, les fichiers déjà écrits ne doivent pas rester orphelins. */
    private function cleanup(array $paths): void
    {
        foreach ($paths as $path) {
            if (str_starts_with((string) $path, 'http')) {
                continue; // avatar public : laissé (sans lien en base, sans donnée sensible)
            }
            PrivateFile::delete($path);
        }
    }
}
