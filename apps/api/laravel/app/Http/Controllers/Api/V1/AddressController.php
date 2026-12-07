<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\UserAddress;
use App\Support\AddressBook;
use Illuminate\Http\Request;

/**
 * Carnet d'adresses de livraison du client connecté (/auth/me/addresses).
 * Chaque route renvoie le compte à jour (UserResource, avec `addresses`) : l'adresse par défaut
 * change aussi users.address / city.
 */
class AddressController extends Controller
{
    public function store(Request $request): UserResource
    {
        $user = $request->user();
        AddressBook::create($user, $request->validate(AddressBook::rules()));

        return new UserResource($user->refresh());
    }

    public function update(Request $request, int $id): UserResource
    {
        $user = $request->user();
        $address = $this->own($request, $id);
        AddressBook::update($user, $address, $request->validate(AddressBook::rules('sometimes')));

        return new UserResource($user->refresh());
    }

    public function destroy(Request $request, int $id): UserResource
    {
        $user = $request->user();
        AddressBook::delete($user, $this->own($request, $id));

        return new UserResource($user->refresh());
    }

    public function makeDefault(Request $request, int $id): UserResource
    {
        $user = $request->user();
        AddressBook::makeDefault($user, $this->own($request, $id));

        return new UserResource($user->refresh());
    }

    /** Adresse du compte connecté seulement : celle d'un autre compte répond 404. */
    private function own(Request $request, int $id): UserAddress
    {
        return $request->user()->addresses()->whereKey($id)->firstOrFail();
    }
}
