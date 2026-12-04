<?php

namespace Tests\Feature;

use App\Support\StorageOwnership;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class StorageOwnershipTest extends TestCase
{
    public function test_les_dossiers_crees_en_root_sont_rendus_au_serveur_web(): void
    {
        $web = function_exists('posix_getpwnam') ? posix_getpwnam(StorageOwnership::WEB_USER) : false;
        if (! function_exists('posix_geteuid') || posix_geteuid() !== 0 || ! $web) {
            $this->markTestSkipped('Nécessite root et l\'utilisateur www-data (conteneur Docker).');
        }

        $root = storage_path('framework/testing/ownership-'.uniqid());
        File::ensureDirectoryExists("{$root}/images/avatar");
        file_put_contents("{$root}/images/avatar/photo.webp", 'x');

        try {
            $this->assertSame(3, StorageOwnership::restoreIfRoot($root));
            $this->assertSame($web['uid'], fileowner("{$root}/images"));
            $this->assertSame($web['uid'], fileowner("{$root}/images/avatar/photo.webp"));
            // Deuxième passage : rien à corriger.
            $this->assertSame(0, StorageOwnership::restoreIfRoot($root));
        } finally {
            File::deleteDirectory($root);
        }
    }
}
