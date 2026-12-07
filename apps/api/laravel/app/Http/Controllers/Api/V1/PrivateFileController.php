<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Support\PrivateFile;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Lecture d'un document privé par lien signé (middleware « signed » sur la route).
 * La signature prouve que le lien a été généré par l'API pour un admin, il y a peu.
 */
class PrivateFileController extends Controller
{
    public function show(string $file): StreamedResponse
    {
        $path = PrivateFile::decode($file);
        $disk = Storage::disk(PrivateFile::DISK);
        abort_if($path === null || ! $disk->exists($path), 404);

        return $disk->response($path, basename($path), [
            'Content-Type' => $disk->mimeType($path) ?: 'application/octet-stream',
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
            'Content-Security-Policy' => "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        ], 'inline');
    }
}
