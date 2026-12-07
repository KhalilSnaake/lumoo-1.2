<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Les images de l'API doivent s'afficher quelle que soit l'adresse par laquelle l'appareil joint l'API. */
class PublicImageUrlTest extends TestCase
{
    use RefreshDatabase;

    private const PATH = '/storage/images/product/0b1c2d3e-aaaa-bbbb-cccc-123456789abc.webp';

    private const PHONE = 'http://192.168.1.14:8091';

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.url' => 'http://localhost:8091', 'filesystems.disks.public.url' => 'http://localhost:8091/storage']);
    }

    private function product(string $image): Product
    {
        return Product::create([
            'name' => 'Riz', 'price' => 1000, 'image_url' => $image,
            'category_id' => Category::create(['name' => 'Alimentaire'])->id,
        ]);
    }

    public function test_le_telephone_recoit_l_adresse_par_laquelle_il_joint_l_api(): void
    {
        $this->product('http://localhost:8091'.self::PATH);

        $this->getJson(self::PHONE.'/api/v1/products')
            ->assertOk()->assertJsonPath('data.0.image_url', self::PHONE.self::PATH);

        $this->getJson('http://localhost:8091/api/v1/products')
            ->assertJsonPath('data.0.image_url', 'http://localhost:8091'.self::PATH);
    }

    public function test_une_image_externe_n_est_pas_modifiee(): void
    {
        $this->product('https://images.unsplash.com/photo.jpg');

        $this->getJson(self::PHONE.'/api/v1/products')
            ->assertJsonPath('data.0.image_url', 'https://images.unsplash.com/photo.jpg');
    }

    public function test_une_adresse_recue_du_telephone_est_enregistree_sous_forme_canonique(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $product = $this->product('');

        $this->patchJson(self::PHONE."/api/v1/admin/products/{$product->id}", ['image_url' => self::PHONE.self::PATH])
            ->assertOk()->assertJsonPath('data.image_url', self::PHONE.self::PATH);

        $this->assertSame('http://localhost:8091'.self::PATH, $product->fresh()->getRawOriginal('image_url'));
    }

    public function test_un_autre_site_qui_imite_le_chemin_n_est_pas_reecrit(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $product = $this->product('');

        $this->patchJson(self::PHONE."/api/v1/admin/products/{$product->id}", ['image_url' => 'https://pirate.example'.self::PATH])
            ->assertOk();

        $this->assertSame('https://pirate.example'.self::PATH, $product->fresh()->image_url);
    }

    public function test_l_envoi_depuis_le_telephone_renvoie_une_adresse_joignable(): void
    {
        Storage::fake('public', ['url' => 'http://localhost:8091/storage']);
        Sanctum::actingAs(User::factory()->admin()->create());

        $url = $this->post(self::PHONE.'/api/v1/uploads/images', [
            'kind' => 'product', 'file' => UploadedFile::fake()->image('riz.jpg', 50, 50),
        ])->assertCreated()->json('url');

        $this->assertStringStartsWith(self::PHONE.'/storage/images/product/', $url);
    }
}
