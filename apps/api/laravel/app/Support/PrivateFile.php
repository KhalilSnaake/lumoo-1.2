<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Documents sensibles (pièces d'identité, preuves de paiement) : disque « local »
 * (storage/app/private), hors du dossier servi par nginx. Ils ne sont lisibles
 * que par un lien signé valable quelques minutes, généré pour un admin.
 */
final class PrivateFile
{
    public const DISK = 'local';

    public const MAX_KB = 5120;

    private const EXTENSIONS = [
        'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'application/pdf' => 'pdf',
    ];

    /** Règles de validation d'un document : type réel lu dans le contenu, jamais d'après le nom. */
    public static function rules(bool $required): array
    {
        return [
            $required ? 'required' : 'nullable', 'file', 'max:'.self::MAX_KB,
            function (string $attribute, mixed $value, \Closure $fail) {
                if ($value instanceof UploadedFile && ! isset(self::EXTENSIONS[self::detect($value)])) {
                    $fail('Le document doit être une image (JPEG, PNG, WebP) ou un PDF.');
                }
            },
        ];
    }

    /** Type MIME détecté sur les octets du fichier (finfo), indépendamment du nom et de l'en-tête envoyé. */
    public static function detect(UploadedFile $file): string
    {
        return (string) (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());
    }

    /** Range le fichier sous un nom aléatoire ; renvoie son chemin sur le disque privé. */
    public static function store(UploadedFile $file, string $directory): string
    {
        $extension = self::EXTENSIONS[self::detect($file)] ?? 'bin';

        return $file->storeAs($directory, Str::uuid().'.'.$extension, self::DISK);
    }

    public static function delete(?string $path): void
    {
        if ($path) {
            Storage::disk(self::DISK)->delete($path);
        }
    }

    /**
     * Lien de lecture signé, valable $minutes minutes. Toujours sur APP_URL (URL::forceRootUrl dans
     * AppServiceProvider), jamais sur l'en-tête Host : un appareil qui joint l'API par une autre
     * adresse (IP du réseau local) reçoit donc un lien vers APP_URL.
     */
    public static function temporaryUrl(string $path, int $minutes = 5): string
    {
        return URL::temporarySignedRoute('private-file', now()->addMinutes($minutes), [
            'file' => rtrim(strtr(base64_encode($path), '+/', '-_'), '='),
        ]);
    }

    /** Description pour l'API : lien temporaire + indication PDF (l'écran admin n'affiche pas un PDF comme une image). */
    public static function describe(?string $path): ?array
    {
        if (! $path || ! Storage::disk(self::DISK)->exists($path)) {
            return null;
        }

        return ['url' => self::temporaryUrl($path), 'is_pdf' => str_ends_with($path, '.pdf')];
    }

    public static function decode(string $file): ?string
    {
        $path = base64_decode(strtr($file, '-_', '+/'), true);

        // Garde-fou : jamais de remontée de dossier, même avec une signature valide.
        return $path === false || str_contains($path, '..') ? null : $path;
    }
}
