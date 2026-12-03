<?php

namespace App\Support;

use Closure;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Images publiques (produits, publicités, avatars).
 * Chaque image reçue est décodée puis réencodée en WebP par GD : les métadonnées (position GPS
 * des photos, etc.) disparaissent, un fichier piégé déguisé en image ne survit pas, et le poids
 * baisse (data chère au Mali). Le nom de fichier est aléatoire et change à chaque envoi.
 */
class PublicImage
{
    public const MAX_SIZE = ['product' => 1200, 'ad' => 1600, 'avatar' => 512];

    public static function store(UploadedFile $file, string $kind): string
    {
        return self::storeContents((string) file_get_contents($file->getRealPath()), $kind);
    }

    /** Même traitement à partir des octets bruts (images importées depuis l'ancien stockage). */
    public static function storeContents(string $bytes, string $kind): string
    {
        $source = @imagecreatefromstring($bytes);
        if ($source === false) {
            throw ValidationException::withMessages(['file' => "Le fichier n'est pas une image lisible."]);
        }

        $max = self::MAX_SIZE[$kind];
        $width = imagesx($source);
        $height = imagesy($source);
        $ratio = min(1, $max / max($width, $height));
        $targetW = max(1, (int) round($width * $ratio));
        $targetH = max(1, (int) round($height * $ratio));

        $target = imagecreatetruecolor($targetW, $targetH);
        imagealphablending($target, false);
        imagesavealpha($target, true);
        imagecopyresampled($target, $source, 0, 0, 0, 0, $targetW, $targetH, $width, $height);

        ob_start();
        imagewebp($target, null, 80);
        $webp = (string) ob_get_clean();
        imagedestroy($source);
        imagedestroy($target);

        $path = "images/{$kind}/".Str::uuid().'.webp';
        Storage::disk('public')->put($path, $webp);

        return Storage::disk('public')->url($path);
    }

    /*
     * Adresse des images selon l'appareil.
     * En base, une image de l'API est toujours enregistrée avec APP_URL (forme canonique).
     * En réponse, elle est réécrite avec l'adresse par laquelle l'appareil a joint l'API :
     * le site appelle localhost:8091, le téléphone de test 192.168.x.x:8091, la production
     * son domaine. Sans cela, le téléphone chercherait « localhost », c'est-à-dire lui-même.
     */

    private const PATH = '#^/storage/images/(?:product|ad|avatar)/[A-Za-z0-9-]+\.webp$#';

    /** URL à renvoyer à l'appareil qui a fait la requête. Les URL externes ne changent pas. */
    public static function forRequest(?string $url): ?string
    {
        $path = self::ourPath($url);
        if ($path === null || app()->runningInConsole() && ! app()->runningUnitTests()) {
            return $url;
        }

        return request()->getSchemeAndHttpHost().$path;
    }

    /** Forme à enregistrer en base : une image de l'API reprend l'adresse canonique (APP_URL). */
    public static function toStored(?string $url): ?string
    {
        $path = self::ourPath($url);

        return $path === null ? $url : rtrim(Storage::disk('public')->url(''), '/').Str::after($path, '/storage');
    }

    /** Vrai si l'URL désigne une image servie par l'API elle-même. */
    public static function isOurs(string $url): bool
    {
        return self::ourPath($url) !== null;
    }

    /**
     * Chemin « /storage/images/… » si l'URL désigne une de nos images, quelle que soit l'adresse
     * de l'API utilisée (APP_URL ou celle de la requête en cours), sinon null.
     */
    private static function ourPath(?string $url): ?string
    {
        if (! $url) {
            return null;
        }

        $parts = parse_url($url);
        $path = $parts['path'] ?? '';
        if (! isset($parts['host']) || isset($parts['query']) || ! preg_match(self::PATH, $path)) {
            return null;
        }

        $origin = Str::lower($parts['host']).(isset($parts['port']) ? ':'.$parts['port'] : '');
        $known = [self::origin((string) config('app.url'))];
        if (! app()->runningInConsole() || app()->runningUnitTests()) {
            $known[] = Str::lower(request()->getHttpHost());
        }

        return in_array($origin, $known, true) ? $path : null;
    }

    private static function origin(string $url): string
    {
        $parts = parse_url($url);

        return Str::lower($parts['host'] ?? '').(isset($parts['port']) ? ':'.$parts['port'] : '');
    }

    /** Règle de validation : URL vide, ou image envoyée à l'API. */
    public static function rule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            if ($value !== null && $value !== '' && ! self::isOurs((string) $value)) {
                $fail("L'image doit être envoyée depuis l'application.");
            }
        };
    }
}
