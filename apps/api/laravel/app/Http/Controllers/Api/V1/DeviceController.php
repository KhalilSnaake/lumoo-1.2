<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\DeviceToken;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/**
 * Jeton push d'un appareil (application mobile). Ouvert aux invités ; si l'appel porte
 * un jeton de connexion, l'appareil est rattaché au compte. Un même jeton n'appartient
 * qu'à un appareil à la fois : on le réattribue au dernier qui l'envoie.
 */
class DeviceController extends Controller
{
    public function store(Request $request): Response
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'max:255', 'regex:/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/'],
            'device_id' => ['required', 'string', 'max:100'],
            'platform' => ['required', Rule::in(['ios', 'android'])],
        ], [
            'token.regex' => "Ce jeton n'est pas un jeton Expo Push.",
        ]);

        // Écriture atomique (INSERT … ON CONFLICT) : l'appli envoie souvent le même jeton deux fois
        // en même temps (lancement + connexion) ; « chercher puis créer » finissait en doublon refusé.
        DeviceToken::upsert(
            [[
                'token' => $data['token'],
                'device_id' => $data['device_id'],
                'platform' => $data['platform'],
                'user_id' => $request->user('sanctum')?->id,
            ]],
            ['token'],
            ['device_id', 'platform', 'user_id', 'updated_at'],
        );

        return response()->noContent();
    }
}
