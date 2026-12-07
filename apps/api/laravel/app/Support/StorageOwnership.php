<?php

namespace App\Support;

use FilesystemIterator;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use Throwable;

/**
 * Une commande artisan lancée en root (`docker compose exec php php artisan …`) crée ses dossiers
 * dans storage/ au nom de root. Le serveur web (www-data) ne peut ensuite plus y écrire : par exemple,
 * l'envoi d'une photo de livreur échoue sur « mkdir(): Permission denied » si images/ appartient à root.
 *
 * À la fin d'une commande lancée en root, on rend à l'utilisateur du serveur web ce qui appartient
 * à root dans storage/app. Sans effet si la commande ne tourne pas en root ou si cet utilisateur n'existe pas.
 */
class StorageOwnership
{
    public const WEB_USER = 'www-data';

    /** @return int nombre d'éléments rendus à l'utilisateur web */
    public static function restoreIfRoot(?string $root = null): int
    {
        if (! function_exists('posix_geteuid') || posix_geteuid() !== 0) {
            return 0;
        }
        $web = function_exists('posix_getpwnam') ? posix_getpwnam(self::WEB_USER) : false;
        if (! $web) {
            return 0;
        }

        $root ??= storage_path('app');
        if (! is_dir($root)) {
            return 0;
        }

        $fixed = 0;
        $items = new RecursiveIteratorIterator(
            new RecursiveDirectoryIterator($root, FilesystemIterator::SKIP_DOTS),
            RecursiveIteratorIterator::SELF_FIRST,
        );
        try {
            foreach ($items as $item) {
                $path = $item->getPathname();
                if (@fileowner($path) === 0 && @chown($path, $web['uid']) && @chgrp($path, $web['gid'])) {
                    $fixed++;
                }
            }
        } catch (Throwable) {
            // Dossier illisible : on n'empêche jamais la commande de se terminer.
        }

        return $fixed;
    }
}
