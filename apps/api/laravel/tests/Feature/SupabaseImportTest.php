<?php

namespace Tests\Feature;

use App\Models\Ad;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class SupabaseImportTest extends TestCase
{
    use RefreshDatabase;

    private const SB = 'https://projet.supabase.co';

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');
        config(['services.supabase.url' => self::SB, 'services.supabase.key' => 'sb_publishable_test']);
    }

    private static function png(): string
    {
        $img = imagecreatetruecolor(40, 30);
        ob_start();
        imagepng($img);

        return (string) ob_get_clean();
    }

    private function fakeSupabase(array $products, array $ads = [], array $extra = []): void
    {
        Http::fake($extra + [
            self::SB.'/rest/v1/categories*' => Http::response([['id' => 7, 'name' => 'Fruits']]),
            self::SB.'/rest/v1/products*' => Http::response($products),
            self::SB.'/rest/v1/ads*' => Http::response($ads),
            self::SB.'/storage/v1/object/public/images/*' => Http::response(self::png(), 200, ['Content-Type' => 'image/png']),
            'https://cdn.exemple.com/*' => Http::response(self::png(), 200, ['Content-Type' => 'image/png']),
        ]);
    }

    private function localProduct(string $name, string $image = ''): Product
    {
        $category = Category::create(['name' => 'Alimentaire']);

        return Product::create(['name' => $name, 'price' => 1000, 'category_id' => $category->id, 'image_url' => $image]);
    }

    public function test_refuse_sans_identifiants(): void
    {
        config(['services.supabase.url' => null]);

        $this->artisan('supabase:import-images')->assertFailed();
    }

    public function test_rapatrie_l_image_d_un_produit_de_meme_nom(): void
    {
        $product = $this->localProduct('Riz Premium 5kg');
        $this->fakeSupabase([
            ['id' => 1, 'name' => 'riz  premium 5KG', 'image_url' => self::SB.'/storage/v1/object/public/images/produits/riz%20blanc.jpg'],
        ]);

        $this->artisan('supabase:import-images')->assertSuccessful();

        $url = $product->fresh()->image_url;
        $this->assertStringNotContainsString('supabase', $url);
        $this->assertStringEndsWith('.webp', $url);
        Storage::disk('public')->assertExists(Str::after($url, '/storage/'));

        // Téléchargé par l'API authentifiée du stockage, nom de fichier encodé.
        Http::assertSent(fn (Request $r) => $r->url() === self::SB.'/storage/v1/object/public/images/produits/riz%20blanc.jpg'
            && $r->hasHeader('apikey', 'sb_publishable_test') && ! $r->hasHeader('Authorization'));
    }

    public function test_relance_sans_retelecharger(): void
    {
        $this->localProduct('Riz');
        $this->fakeSupabase([['id' => 1, 'name' => 'Riz', 'image_url' => self::SB.'/storage/v1/object/public/images/riz.jpg']]);

        $this->artisan('supabase:import-images')->assertSuccessful();
        $this->artisan('supabase:import-images')->assertSuccessful();

        Http::assertSentCount(3 + 3 + 1); // 2 passages × 3 tables + 1 seul téléchargement
        // Une seule photo (sa miniature « -400.webp » à part) : rien n'a été retéléchargé.
        $this->assertCount(1, array_filter(Storage::disk('public')->allFiles('images/product'), fn ($f) => ! str_ends_with($f, '-400.webp')));
    }

    public function test_la_cle_n_est_jamais_envoyee_a_un_autre_site(): void
    {
        $this->localProduct('Mangue');
        $this->fakeSupabase([['id' => 1, 'name' => 'Mangue', 'image_url' => 'https://cdn.exemple.com/mangue.jpg']]);

        $this->artisan('supabase:import-images')->assertSuccessful();

        Http::assertSent(fn (Request $r) => Str::startsWith($r->url(), 'https://cdn.exemple.com/')
            && ! $r->hasHeader('apikey') && ! $r->hasHeader('Authorization'));
    }

    public function test_produit_absent_liste_sans_creation_par_defaut(): void
    {
        $this->fakeSupabase([['id' => 1, 'name' => 'Mangue', 'image_url' => self::SB.'/storage/v1/object/public/images/m.jpg', 'price' => 500]]);

        $this->artisan('supabase:import-images')
            ->expectsOutputToContain('Produit absent en local : « Mangue »')
            ->assertSuccessful();

        $this->assertDatabaseCount('products', 0);
    }

    public function test_create_missing_cree_produit_categorie_et_publicite(): void
    {
        $this->fakeSupabase(
            [['id' => 1, 'name' => 'Mangue', 'image_url' => self::SB.'/storage/v1/object/public/images/m.jpg',
                'price' => 500, 'promo_price' => 900, 'category_id' => 7, 'bg_color' => 'url(javascript:x)', 'published' => true]],
            [['id' => 'a1', 'title' => 'Promo fruits', 'image_url' => self::SB.'/storage/v1/object/public/images/ad.png',
                'link_url' => 'javascript:alert(1)', 'position' => 'middle', 'active' => true]],
        );

        $this->artisan('supabase:import-images --create-missing')->assertSuccessful();

        $product = Product::with('category')->firstOrFail();
        $this->assertSame('Fruits', $product->category->name);
        $this->assertNull($product->promo_price);   // promo ≥ prix : ignorée
        $this->assertSame('', $product->bg_color);   // style douteux : vidé
        $this->assertStringEndsWith('.webp', $product->image_url);

        $ad = Ad::firstOrFail();
        $this->assertNull($ad->link_url);
        $this->assertSame('middle', $ad->position);
        $this->assertStringContainsString('/images/ad/', $ad->image_url);
    }

    public function test_un_fichier_qui_n_est_pas_une_image_est_signale(): void
    {
        $product = $this->localProduct('Riz', 'https://ancienne.exemple/riz.jpg');
        $this->fakeSupabase(
            [['id' => 1, 'name' => 'Riz', 'image_url' => 'https://cdn.exemple.com/faux.jpg']],
            extra: ['https://cdn.exemple.com/*' => Http::response('<?php echo 1;', 200)],
        );

        $this->artisan('supabase:import-images')->assertFailed();

        $this->assertSame('https://ancienne.exemple/riz.jpg', $product->fresh()->image_url);
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    public function test_simulation_ne_modifie_rien(): void
    {
        $product = $this->localProduct('Riz');
        $this->fakeSupabase([['id' => 1, 'name' => 'Riz', 'image_url' => self::SB.'/storage/v1/object/public/images/riz.jpg']]);

        $this->artisan('supabase:import-images --dry-run')->assertSuccessful();

        $this->assertSame('', $product->fresh()->image_url);
        Http::assertSentCount(3);
    }

    public function test_archive_un_bucket_prive_avec_ses_sous_dossiers(): void
    {
        $this->fakeSupabase([], extra: [
            self::SB.'/storage/v1/object/list/documents' => function (Request $r) {
                return Http::response($r['prefix'] === ''
                    ? [['name' => 'commande-1', 'id' => null], ['name' => 'a.pdf', 'id' => 'x1'], ['name' => '..', 'id' => 'x9']]
                    : [['name' => 'preuve.png', 'id' => 'x2']]);
            },
            self::SB.'/storage/v1/object/documents/*' => Http::response('contenu'),
        ]);

        $this->artisan('supabase:import-images --archive=documents')->assertSuccessful();

        Storage::disk('local')->assertExists('supabase-archive/documents/a.pdf');
        Storage::disk('local')->assertExists('supabase-archive/documents/commande-1/preuve.png');
        $this->assertSame([], Storage::disk('public')->allFiles());
    }
}
