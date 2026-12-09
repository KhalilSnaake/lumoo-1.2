<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\PersonName;
use App\Support\PublicImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    /** Message quand on tente de créer un livreur (ou d'y passer un compte) hors du formulaire dédié. */
    private const COURIER_MESSAGE = [
        'role.in' => 'Un livreur se crée uniquement depuis l\'onglet Livreurs du tableau de bord, avec sa pièce d\'identité et son garant.',
    ];

    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'per_page' => ['nullable', 'integer', 'min:1', 'max:500'],
            'role' => ['nullable', Rule::in(User::ROLES)],
        ]);

        return UserResource::collection(
            User::query()
                ->when($request->filled('role'), fn ($q) => $q->where('role', $request->string('role')))
                ->latest()
                ->paginate($request->integer('per_page', 100)),
        );
    }

    /** Création d'un compte par l'admin (ex. livreur ou autre admin). */
    public function store(Request $request): UserResource
    {
        $data = $request->validate([
            'name' => PersonName::rules('required'),
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'phone' => ['required', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            'password' => ['required', AuthController::passwordRule()],
            // Un livreur se crée uniquement par le formulaire « Nouveau livreur » du tableau de bord
            // (POST /admin/couriers), avec sa pièce d'identité et son garant.
            'role' => ['required', Rule::in([User::ROLE_CLIENT, User::ROLE_ADMIN])],
            'address' => ['nullable', 'string', 'max:500'],
        ], self::COURIER_MESSAGE);

        // `role` n'est pas remplissable en masse : il est affecté à part, après validation.
        $user = new User([
            ...collect($data)->except('role')->all(),
            'email' => strtolower($data['email']),
            'address' => $data['address'] ?? '',
        ]);
        $user->role = $data['role'];
        $user->save();

        return new UserResource($user);
    }

    public function update(Request $request, User $user): UserResource
    {
        $data = $request->validate([
            'name' => PersonName::rules('sometimes', $user->name),
            'phone' => ['sometimes', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            // Devenir livreur exige un dossier d'identité : pas de changement de rôle vers « livreur » ici.
            'role' => ['sometimes', Rule::in($user->role === User::ROLE_COURIER ? User::ROLES : [User::ROLE_CLIENT, User::ROLE_ADMIN])],
            'blocked' => ['sometimes', 'boolean'],
            'avatar' => ['sometimes', 'nullable', 'string', 'max:500', PublicImage::rule()],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'city' => ['sometimes', 'nullable', 'string', 'max:100'],
        ], self::COURIER_MESSAGE);

        // Garde-fou : un admin ne peut ni se bloquer ni se retirer son propre rôle (perte d'accès).
        $self = $request->user()->is($user);
        if ($self && (($data['blocked'] ?? false) || (isset($data['role']) && $data['role'] !== User::ROLE_ADMIN))) {
            abort(422, 'Vous ne pouvez pas bloquer votre propre compte ni retirer votre rôle administrateur.');
        }

        $user->fill(array_map(fn ($v) => $v ?? '', array_intersect_key($data, array_flip(['name', 'phone', 'avatar', 'address', 'city']))));
        if (isset($data['role'])) $user->role = $data['role'];
        if (isset($data['blocked'])) $user->blocked = $data['blocked'];

        DB::transaction(function () use ($user) {
            $user->save();
            // Compte bloqué ou rôle changé : ses jetons sont révoqués (reconnexion obligatoire).
            if ($user->wasChanged(['blocked', 'role'])) {
                $user->tokens()->delete();
            }
        });

        return new UserResource($user);
    }

    public function destroy(Request $request, User $user): Response
    {
        // Garde-fou : un admin ne se supprime pas lui-même (il reste donc toujours au moins un admin).
        // Supprimer un AUTRE admin est permis : c'était déjà possible en lui retirant d'abord son rôle.
        if ($request->user()->is($user)) {
            abort(422, 'Vous ne pouvez pas supprimer votre propre compte depuis l’administration.');
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete();
        });

        return response()->noContent();
    }
}
