<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\PublicImage;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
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
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:254', 'unique:users,email'],
            'phone' => ['required', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            'password' => ['required', AuthController::passwordRule()],
            'role' => ['required', Rule::in(User::ROLES)],
            'address' => ['nullable', 'string', 'max:500'],
        ]);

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
            'name' => ['sometimes', 'string', 'min:2', 'max:120'],
            'phone' => ['sometimes', 'string', 'regex:/^\+?[0-9 ]{8,16}$/'],
            'role' => ['sometimes', Rule::in(User::ROLES)],
            'blocked' => ['sometimes', 'boolean'],
            'avatar' => ['sometimes', 'nullable', 'string', 'max:500', PublicImage::rule()],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'city' => ['sometimes', 'nullable', 'string', 'max:100'],
        ]);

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
        if ($user->isAdmin()) {
            abort(403, 'Un administrateur ne peut pas être supprimé.');
        }

        DB::transaction(function () use ($user) {
            $user->tokens()->delete();
            $user->delete();
        });

        return response()->noContent();
    }
}
