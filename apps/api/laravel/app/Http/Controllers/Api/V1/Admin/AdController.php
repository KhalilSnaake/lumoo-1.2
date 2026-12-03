<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\AdResource;
use App\Models\Ad;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class AdController extends Controller
{
    /** Toutes les publicités, y compris désactivées. */
    public function index(): AnonymousResourceCollection
    {
        return AdResource::collection(Ad::latest()->get());
    }

    public function store(Request $request): AdResource
    {
        return new AdResource(Ad::create($this->validated($request, true)));
    }

    public function update(Request $request, Ad $ad): AdResource
    {
        $ad->update($this->validated($request, false));

        return new AdResource($ad);
    }

    public function destroy(Ad $ad): Response
    {
        $ad->delete();

        return response()->noContent();
    }

    private function validated(Request $request, bool $creating): array
    {
        $required = $creating ? 'required' : 'sometimes';

        return $request->validate([
            'title' => [$required, 'string', 'min:2', 'max:150'],
            'image_url' => [$required, 'string', 'max:500', 'url:http,https'],
            'link_url' => ['sometimes', 'nullable', 'string', 'max:500', 'url:http,https'],
            'position' => [$required, Rule::in(Ad::POSITIONS)],
            'active' => ['sometimes', 'boolean'],
        ]);
    }
}
