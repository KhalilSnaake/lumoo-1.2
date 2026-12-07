<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Support\PublicImage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Miniatures 400 px des photos produits (data chère : les cartes n'ont pas besoin du 1 200 px). */
class ImageThumbnailTest extends TestCase
{
    use RefreshDatabase;

    private const BASE = 'http://localhost:8091';

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.url' => self::BASE]);
        Storage::fake('public', ['url' => self::BASE.'/storage']);
    }

    private static function jpeg(int $w, int $h): string
    {
        $img = imagecreatetruecolor($w, $h);
        ob_start();
        imagejpeg($img);

        return (string) ob_get_clean();
    }

    private static function webp(int $w, int $h): string
    {
        $img = imagecreatetruecolor($w, $h);
        ob_start();
        imagewebp($img);

        return (string) ob_get_clean();
    }

    private static function relative(string $url): string
    {
        return Str::after($url, '/storage/');
    }

    private function product(string $image): Product
    {
        return Product::create([
            'name' => 'Riz', 'price' => 1000, 'image_url' => $image,
            'category_id' => Category::firstOrCreate(['name' => 'Alimentaire'])->id,
        ]);
    }

    public function test_une_photo_produit_recoit_une_miniature_de_400_px(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $url = $this->post('/api/v1/uploads/images', [
            'kind' => 'product', 'file' => UploadedFile::fake()->image('riz.jpg', 1600, 800),
        ])->assertCreated()->json('url');

        $main = self::relative($url);
        $thumb = Str::beforeLast($main, '.webp').'-400.webp';
        Storage::disk('public')->assertExists([$main, $thumb]);
        [$w, $h] = getimagesizefromstring(Storage::disk('public')->get($thumb));
        $this->assertSame([400, 200], [$w, $h]);
        [$w] = getimagesizefromstring(Storage::disk('public')->get($main));
        $this->assertSame(1200, $w);
    }

    public function test_les_publicites_n_ont_pas_de_miniature(): void
    {
        $url = PublicImage::storeContents(self::jpeg(900, 300), 'ad');

        $this->assertCount(1, Storage::disk('public')->files('images/ad'));
        $this->assertNull(PublicImage::thumbForRequest($url));
    }

    public function test_le_catalogue_renvoie_l_adresse_de_la_miniature(): void
    {
        $url = PublicImage::storeContents(self::jpeg(800, 800), 'product');
        $this->product($url);

        $item = $this->getJson('/api/v1/products')->assertOk()->json('data.0');

        $this->assertSame($url, $item['image_url']);
        $this->assertSame(Str::beforeLast($url, '.webp').'-400.webp', $item['image_thumb_url']);
    }

    public function test_sans_miniature_ou_image_externe_le_champ_est_null(): void
    {
        $this->product(self::BASE.'/storage/images/product/0b1c2d3e-aaaa-bbbb-cccc-123456789abc.webp');
        Product::create([
            'name' => 'Huile', 'price' => 500, 'image_url' => 'https://cdn.exemple.com/huile.jpg',
            'category_id' => Category::first()->id,
        ]);

        $items = $this->getJson('/api/v1/products')->assertOk()->json('data');

        $this->assertSame([null, null], array_column($items, 'image_thumb_url'));
    }

    public function test_la_commande_cree_les_miniatures_manquantes_sans_les_refaire(): void
    {
        $main = 'images/product/0b1c2d3e-aaaa-bbbb-cccc-123456789abc.webp';
        Storage::disk('public')->put($main, self::webp(1000, 500));
        $this->product(self::BASE.'/storage/'.$main);
        $this->product('https://cdn.exemple.com/externe.jpg');

        $this->artisan('images:thumbnails')->expectsOutputToContain('1 miniature(s) créée(s).')->assertSuccessful();
        Storage::disk('public')->assertExists('images/product/0b1c2d3e-aaaa-bbbb-cccc-123456789abc-400.webp');

        $this->artisan('images:thumbnails')->expectsOutputToContain('0 miniature(s) créée(s).')->assertSuccessful();
    }
}
