<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\PublicImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UploadController extends Controller
{
    public function image(Request $request): JsonResponse
    {
        $data = $request->validate([
            'kind' => ['required', 'in:product,ad,avatar'],
            // Le type est déterminé à partir du contenu du fichier, pas de son nom.
            'file' => ['required', 'file', 'max:5120', 'mimetypes:image/jpeg,image/png,image/webp'],
        ]);

        // Images du catalogue et des publicités : réservées à l'admin. Avatar : tout compte connecté.
        if ($data['kind'] !== 'avatar' && ! $request->user()->isAdmin()) {
            abort(403, "Vous n'avez pas l'autorisation d'effectuer cette action.");
        }

        return response()->json(['url' => PublicImage::forRequest(PublicImage::store($request->file('file'), $data['kind']))], 201);
    }
}
