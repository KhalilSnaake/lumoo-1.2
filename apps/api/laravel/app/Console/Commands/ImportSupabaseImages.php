<?php

namespace App\Console\Commands;

use App\Models\Ad;
use App\Models\Category;
use App\Models\Product;
use App\Support\PublicImage;
use Illuminate\Console\Command;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

/**
 * Rapatrie les images de l'ancien projet Supabase vers l'API.
 *
 * - Produits et publicités : chaque image est téléchargée, réencodée en WebP (PublicImage),
 *   rangée sur le disque public, puis l'image_url de l'élément local de même nom pointe dessus.
 *   Plus aucun lien vers Supabase ne reste en base.
 * - --archive : copie brute de buckets entiers sur le disque privé (sauvegarde, jamais servie).
 *
 * Relançable sans doublon : la correspondance « ancienne URL → nouvelle URL » est mémorisée.
 */
class ImportSupabaseImages extends Command
{
    protected $signature = 'supabase:import-images
        {--create-missing : Crée les produits et publicités absents en local (sinon ils sont seulement listés)}
        {--archive=* : Buckets à copier tels quels sur le disque privé (ex. --archive=images --archive=documents)}
        {--dry-run : Affiche ce qui serait fait, sans rien télécharger ni modifier}';

    protected $description = "Rapatrie les images de l'ancien projet Supabase (produits, publicités) dans le stockage de l'API";

    private const MAP_PATH = 'supabase-import/map.json';

    private const ARCHIVE_DIR = 'supabase-archive';

    private const MAX_BYTES = 15 * 1024 * 1024;

    private const PAGE = 1000;

    private string $base;

    private string $key;

    /** @var array<string, string> ancienne URL → URL locale */
    private array $map = [];

    /** @var array<string, int> */
    private array $stats = ['importées' => 0, 'déjà à jour' => 0, 'créés' => 0, 'sans correspondance' => 0, 'échecs' => 0];

    /** @var list<string> */
    private array $problems = [];

    public function handle(): int
    {
        $this->base = rtrim((string) config('services.supabase.url'), '/');
        $this->key = (string) config('services.supabase.key');

        if ($this->base === '' || $this->key === '') {
            $this->error('SUPABASE_URL et SUPABASE_KEY doivent être renseignés dans le .env.');
            $this->line('Supabase > Project Settings > API. Pensez à les retirer après l\'import.');

            return self::FAILURE;
        }

        $this->loadMap();

        try {
            $categories = collect($this->fetchTable('categories'))->keyBy('id');
            $this->importProducts($this->fetchTable('products'), $categories->all());
            $this->importAds($this->fetchTable('ads'));

            foreach ((array) $this->option('archive') as $bucket) {
                $this->archiveBucket((string) $bucket);
            }
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        } finally {
            $this->saveMap();
        }

        $this->newLine();
        $this->table(['Résultat', 'Nombre'], collect($this->stats)->map(fn ($n, $k) => [$k, $n])->values()->all());
        foreach ($this->problems as $problem) {
            $this->warn($problem);
        }
        if ($this->option('dry-run')) {
            $this->info('Simulation : rien n\'a été téléchargé ni modifié.');
        }

        return $this->stats['échecs'] > 0 ? self::FAILURE : self::SUCCESS;
    }

    // ── Produits ────────────────────────────────────────────────────────────

    /** @param array<int|string, array<string, mixed>> $remoteCategories */
    private function importProducts(array $rows, array $remoteCategories): void
    {
        $this->info(count($rows).' produit(s) dans Supabase.');
        $local = Product::all()->keyBy(fn (Product $p) => self::normalize($p->name));

        foreach ($rows as $row) {
            $name = trim((string) ($row['name'] ?? ''));
            $source = trim((string) ($row['image_url'] ?? ''));
            if ($name === '' || $source === '') {
                continue;
            }

            $product = $local->get(self::normalize($name));
            if (! $product && ! $this->option('create-missing')) {
                $this->stats['sans correspondance']++;
                $this->problems[] = "Produit absent en local : « {$name} » (ajoutez --create-missing pour le créer).";

                continue;
            }

            $url = $this->localImage($source, 'product', "produit « {$name} »");
            if ($url === null) {
                continue;
            }

            if ($product) {
                $this->apply($product, $url);
            } elseif (! $this->option('dry-run')) {
                $product = Product::create($this->productAttributes($row, $remoteCategories) + ['image_url' => $url]);
                $local->put(self::normalize($name), $product);
                $this->stats['créés']++;
            } else {
                $this->stats['créés']++;
            }
        }
    }

    /**
     * Champs d'un produit Supabase, nettoyés comme le ferait la validation admin.
     *
     * @param  array<string, mixed>  $row
     * @param  array<int|string, array<string, mixed>>  $remoteCategories
     */
    private function productAttributes(array $row, array $remoteCategories): array
    {
        $price = max(0, (int) ($row['price'] ?? 0));
        $promo = isset($row['promo_price']) ? (int) $row['promo_price'] : null;
        $bg = (string) ($row['bg_color'] ?? '');

        return [
            'name' => Str::limit(trim((string) $row['name']), 150, ''),
            'description' => (string) ($row['description'] ?? ''),
            'price' => $price,
            'promo_price' => $promo !== null && $promo > 0 && $promo < $price ? $promo : null,
            'unit' => Str::limit((string) ($row['unit'] ?? ''), 50, ''),
            'labels' => Str::limit((string) ($row['labels'] ?? ''), 255, ''),
            'stock_quantity' => max(0, (int) ($row['stock_quantity'] ?? 0)),
            'bg_color' => preg_match('/^[#a-zA-Z0-9(),.%\s-]*$/', $bg) ? Str::limit($bg, 255, '') : '',
            'in_stock' => (bool) ($row['in_stock'] ?? true),
            'published' => (bool) ($row['published'] ?? true),
            'is_popular' => (bool) ($row['is_popular'] ?? false),
            'category_id' => $this->localCategoryId($remoteCategories[$row['category_id'] ?? ''] ?? null),
        ];
    }

    /** Catégorie locale de même nom (créée au besoin) ; « Divers » si le produit n'en avait pas. */
    private function localCategoryId(?array $remote): int
    {
        $name = trim((string) ($remote['name'] ?? '')) ?: 'Divers';
        $category = Category::where('slug', Str::slug($name))->first()
            ?? Category::whereRaw('lower(name) = ?', [Str::lower($name)])->first()
            ?? Category::create(['name' => $name]);

        return $category->id;
    }

    // ── Publicités ──────────────────────────────────────────────────────────

    private function importAds(array $rows): void
    {
        $this->info(count($rows).' publicité(s) dans Supabase.');
        $local = Ad::all()->keyBy(fn (Ad $a) => self::normalize($a->title));

        foreach ($rows as $row) {
            $title = trim((string) ($row['title'] ?? ''));
            $source = trim((string) ($row['image_url'] ?? ''));
            if ($title === '' || $source === '') {
                continue;
            }

            $ad = $local->get(self::normalize($title));
            if (! $ad && ! $this->option('create-missing')) {
                $this->stats['sans correspondance']++;
                $this->problems[] = "Publicité absente en local : « {$title} » (ajoutez --create-missing pour la créer).";

                continue;
            }

            $url = $this->localImage($source, 'ad', "publicité « {$title} »");
            if ($url === null) {
                continue;
            }

            if ($ad) {
                $this->apply($ad, $url);

                continue;
            }

            $this->stats['créés']++;
            if (! $this->option('dry-run')) {
                $link = (string) ($row['link_url'] ?? '');
                $local->put(self::normalize($title), Ad::create([
                    'title' => Str::limit($title, 150, ''),
                    'image_url' => $url,
                    'link_url' => preg_match('#^https?://#i', $link) ? Str::limit($link, 500, '') : null,
                    'position' => in_array($row['position'] ?? null, Ad::POSITIONS, true) ? $row['position'] : 'top',
                    'active' => (bool) ($row['active'] ?? true),
                ]));
            }
        }
    }

    // ── Images ──────────────────────────────────────────────────────────────

    private function apply(Product|Ad $model, string $url): void
    {
        if ($model->image_url === $url) {
            $this->stats['déjà à jour']++;

            return;
        }

        if (! $this->option('dry-run')) {
            $model->update(['image_url' => $url]);
        }
        $this->stats['importées']++;
    }

    /** URL locale de l'image (téléchargée au besoin), ou null en cas d'échec. */
    private function localImage(string $source, string $kind, string $label): ?string
    {
        if ($this->option('dry-run')) {
            return $this->map[$source] ?? '(nouvelle image)';
        }

        $known = $this->map[$source] ?? null;
        if ($known !== null && Storage::disk('public')->exists($this->publicPath($known))) {
            return $known;
        }

        try {
            $url = PublicImage::storeContents($this->download($source), $kind);
        } catch (ValidationException) {
            return $this->recordFailure("{$label} : le fichier téléchargé n'est pas une image lisible ({$source}).");
        } catch (Throwable $e) {
            return $this->recordFailure("{$label} : téléchargement impossible ({$e->getMessage()}).");
        }

        $this->map[$source] = $url;
        $this->line("  ✓ {$label}");

        return $url;
    }

    private function recordFailure(string $message): null
    {
        $this->stats['échecs']++;
        $this->problems[] = $message;

        return null;
    }

    /**
     * Télécharge une image. Fichier d'un bucket public : lien public (suffit avec la clé publishable).
     * Sinon : API authentifiée du stockage (bucket privé, clé secrète nécessaire).
     * La clé n'est jamais envoyée à un autre site.
     */
    private function download(string $url): string
    {
        $object = $this->storageObject($url);
        $response = match (true) {
            $object === null => Http::timeout(30)->connectTimeout(10)->get($url),
            $object['public'] => $this->supabase()->get("{$this->base}/storage/v1/object/public/{$object['path']}"),
            default => $this->supabase()->get("{$this->base}/storage/v1/object/{$object['path']}"),
        };

        if (! $response->successful()) {
            throw new RuntimeException("HTTP {$response->status()}");
        }

        $body = $response->body();
        if (strlen($body) > self::MAX_BYTES) {
            throw new RuntimeException('fichier trop volumineux');
        }

        return $body;
    }

    /**
     * « bucket/chemin » (encodé) si l'URL désigne un fichier de ce projet Supabase, sinon null.
     * Une URL de redimensionnement (render/image) renvoie au fichier d'origine.
     *
     * @return array{public: bool, path: string}|null
     */
    private function storageObject(string $url): ?array
    {
        if (! Str::startsWith($url, $this->base.'/storage/v1/')) {
            return null;
        }

        $path = (string) parse_url($url, PHP_URL_PATH);
        if (! preg_match('#^/storage/v1/(?:object|render/image)/(public|sign|authenticated)/(.+)$#', $path, $m)) {
            return null;
        }

        return [
            'public' => $m[1] === 'public',
            'path' => implode('/', array_map('rawurlencode', explode('/', rawurldecode($m[2])))),
        ];
    }

    private function publicPath(string $url): string
    {
        return ltrim(Str::after($url, rtrim(Storage::disk('public')->url(''), '/')), '/');
    }

    // ── Archive brute d'un bucket ───────────────────────────────────────────

    private function archiveBucket(string $bucket): void
    {
        if (! preg_match('/^[a-z0-9._-]+$/i', $bucket)) {
            $this->recordFailure("Nom de bucket invalide : {$bucket}");

            return;
        }

        $files = $this->listBucket($bucket, '');
        $this->info(count($files)." fichier(s) dans le bucket « {$bucket} ».");
        if ($this->option('dry-run')) {
            return;
        }

        $disk = Storage::disk('local');
        $copied = 0;
        foreach ($files as $path) {
            $target = self::ARCHIVE_DIR."/{$bucket}/{$path}";
            if ($disk->exists($target)) {
                continue;
            }

            $encoded = implode('/', array_map('rawurlencode', explode('/', $path)));
            $response = $this->supabase()->get("{$this->base}/storage/v1/object/{$bucket}/{$encoded}");
            if (! $response->successful()) {
                $this->recordFailure("Archive {$bucket}/{$path} : HTTP {$response->status()}");

                continue;
            }
            $disk->put($target, $response->body());
            $copied++;
        }

        $this->line("  {$copied} fichier(s) copié(s) dans storage/app/private/".self::ARCHIVE_DIR."/{$bucket}");
    }

    /** @return list<string> chemins de tous les fichiers du bucket (sous-dossiers compris) */
    private function listBucket(string $bucket, string $prefix): array
    {
        $files = [];
        for ($offset = 0; ; $offset += self::PAGE) {
            $response = $this->supabase()->post("{$this->base}/storage/v1/object/list/{$bucket}", [
                'prefix' => $prefix, 'limit' => self::PAGE, 'offset' => $offset,
                'sortBy' => ['column' => 'name', 'order' => 'asc'],
            ]);
            if (! $response->successful()) {
                throw new RuntimeException("Impossible de lister le bucket « {$bucket} » (HTTP {$response->status()}).");
            }

            $entries = (array) $response->json();
            foreach ($entries as $entry) {
                $name = (string) ($entry['name'] ?? '');
                // Pas de remontée de dossier dans le chemin d'archive.
                if ($name === '' || $name === '.emptyFolderPlaceholder' || str_contains($name, '..') || str_contains($name, '/')) {
                    continue;
                }
                $path = $prefix === '' ? $name : "{$prefix}/{$name}";
                // Un dossier n'a pas d'identifiant : on descend dedans.
                array_push($files, ...(($entry['id'] ?? null) === null ? $this->listBucket($bucket, $path) : [$path]));
            }

            if (count($entries) < self::PAGE) {
                return $files;
            }
        }
    }

    // ── Accès Supabase ──────────────────────────────────────────────────────

    private function supabase(): PendingRequest
    {
        $request = Http::withHeaders(['apikey' => $this->key]);
        // Anciennes clés (JWT « eyJ… ») : aussi en Bearer. Les nouvelles clés (sb_publishable_ /
        // sb_secret_) ne passent que par l'en-tête apikey.
        if (str_starts_with($this->key, 'eyJ')) {
            $request->withToken($this->key);
        }

        return $request
            ->acceptJson()
            ->timeout(30)
            ->connectTimeout(10)
            ->retry(2, 500, throw: false);
    }

    /** @return list<array<string, mixed>> toutes les lignes de la table (par pages de 1000) */
    private function fetchTable(string $table): array
    {
        $rows = [];
        for ($offset = 0; ; $offset += self::PAGE) {
            $response = $this->supabase()->get("{$this->base}/rest/v1/{$table}", [
                'select' => '*', 'order' => 'id', 'limit' => self::PAGE, 'offset' => $offset,
            ]);
            if (! $response->successful()) {
                throw new RuntimeException(
                    "Lecture de la table « {$table} » impossible (HTTP {$response->status()}). "
                    .'Vérifiez SUPABASE_URL, la clé, et que le projet n\'est pas en pause.'
                );
            }

            $page = (array) $response->json();
            array_push($rows, ...$page);
            if (count($page) < self::PAGE) {
                return $rows;
            }
        }
    }

    private function loadMap(): void
    {
        $json = Storage::disk('local')->get(self::MAP_PATH);
        $this->map = $json ? (array) json_decode($json, true) : [];
    }

    private function saveMap(): void
    {
        if (! $this->option('dry-run') && $this->map !== []) {
            Storage::disk('local')->put(self::MAP_PATH, json_encode($this->map, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
        }
    }

    private static function normalize(string $text): string
    {
        return Str::lower(Str::ascii(Str::squish($text)));
    }
}
