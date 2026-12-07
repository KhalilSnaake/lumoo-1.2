<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CatalogTest extends TestCase
{
    use RefreshDatabase;

    private function product(array $attrs = []): Product
    {
        $category = Category::firstOrCreate(['name' => 'Alimentaire']);

        return Product::create([
            'name' => 'Riz 25kg', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id, ...$attrs,
        ]);
    }

    public function test_le_catalogue_public_ne_montre_que_les_produits_publies(): void
    {
        $this->product(['name' => 'Visible']);
        $this->product(['name' => 'Caché', 'published' => false]);

        $this->getJson('/api/v1/products')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Visible')
            ->assertJsonPath('data.0.category.slug', 'alimentaire')
            ->assertJsonStructure(['data', 'meta' => ['current_page', 'last_page', 'per_page', 'total']]);
    }

    public function test_un_produit_non_publie_est_introuvable_publiquement(): void
    {
        $hidden = $this->product(['published' => false]);

        $this->getJson("/api/v1/products/{$hidden->id}")
            ->assertNotFound()
            ->assertJsonPath('message', 'Élément introuvable.');
    }

    public function test_recherche_insensible_a_la_casse_et_sans_injection(): void
    {
        $this->product(['name' => 'Huile Dinor']);
        $this->product(['name' => 'Sucre']);

        $this->getJson('/api/v1/products?search=HUILE')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/products?search='.urlencode("%' OR 1=1 --"))->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_populaires_en_premier(): void
    {
        $this->product(['name' => 'Normal']);
        $this->product(['name' => 'Populaire', 'is_popular' => true]);

        $this->getJson('/api/v1/products?popular_first=1')->assertJsonPath('data.0.name', 'Populaire');
    }

    public function test_un_client_ne_peut_pas_modifier_le_catalogue(): void
    {
        $product = $this->product();
        Sanctum::actingAs(User::factory()->create());

        $this->patchJson("/api/v1/admin/products/{$product->id}", ['price' => 1])->assertForbidden();
        $this->postJson('/api/v1/admin/categories', ['name' => 'Pirate'])->assertForbidden();
        $this->assertSame(15000, $product->fresh()->price);
    }

    public function test_l_admin_cree_un_produit_et_le_slug_de_categorie_est_calcule(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $category = $this->postJson('/api/v1/admin/categories', ['name' => 'Légumes frais'])
            ->assertCreated()->assertJsonPath('data.slug', 'legumes-frais')->json('data');

        $this->postJson('/api/v1/admin/products', [
            'name' => 'Tomates', 'price' => 1000, 'promo_price' => 800, 'category_id' => $category['id'],
            'image_url' => 'https://cdn.example.com/tomates.webp', 'published' => false,
        ])->assertCreated()->assertJsonPath('data.promo_price', 800)->assertJsonPath('data.published', false);
    }

    public function test_prix_promo_superieur_au_prix_refuse(): void
    {
        $product = $this->product();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/products/{$product->id}", ['promo_price' => 20000])
            ->assertUnprocessable()->assertJsonValidationErrors('promo_price');
    }

    public function test_lien_image_javascript_refuse(): void
    {
        $product = $this->product();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/products/{$product->id}", ['image_url' => 'javascript:alert(1)'])
            ->assertUnprocessable()->assertJsonValidationErrors('image_url');
    }

    public function test_l_admin_voit_les_produits_non_publies(): void
    {
        $this->product(['published' => false]);
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->getJson('/api/v1/admin/products')->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_moyens_de_paiement_publics_et_modifiables_par_l_admin_seulement(): void
    {
        $method = new PaymentMethod(['label' => 'Wave', 'type' => 'manual', 'sort_order' => 1]);
        $method->id = 'wave';
        $method->save();

        $this->getJson('/api/v1/payment-methods')->assertOk()->assertJsonPath('data.0.id', 'wave');

        Sanctum::actingAs(User::factory()->create());
        $this->patchJson('/api/v1/admin/payment-methods/wave', ['enabled' => false])->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->patchJson('/api/v1/admin/payment-methods/wave', ['enabled' => false])
            ->assertOk()->assertJsonPath('data.enabled', false);
    }

    public function test_envoi_d_image_reencodee_en_webp(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->admin()->create());

        $url = $this->post('/api/v1/uploads/images', [
            'kind' => 'product',
            'file' => UploadedFile::fake()->image('riz.jpg', 2400, 1200),
        ], ['Accept' => 'application/json'])->assertCreated()->json('url');

        $this->assertStringEndsWith('.webp', $url);
        // La photo et sa miniature 400 px (« -400.webp »).
        $files = array_values(array_filter(Storage::disk('public')->allFiles('images/product'), fn ($f) => ! str_ends_with($f, '-400.webp')));
        $this->assertCount(1, $files);
        [$width] = getimagesizefromstring(Storage::disk('public')->get($files[0]));
        $this->assertSame(1200, $width); // redimensionnée
    }

    public function test_un_client_ne_peut_envoyer_qu_un_avatar(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());

        $this->post('/api/v1/uploads/images', ['kind' => 'product', 'file' => UploadedFile::fake()->image('x.png')],
            ['Accept' => 'application/json'])->assertForbidden();
        $this->post('/api/v1/uploads/images', ['kind' => 'avatar', 'file' => UploadedFile::fake()->image('moi.png')],
            ['Accept' => 'application/json'])->assertCreated();
    }

    public function test_un_faux_fichier_image_est_refuse(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(User::factory()->create());

        $fake = UploadedFile::fake()->createWithContent('photo.png', '<?php echo "piège"; ?>');
        $this->post('/api/v1/uploads/images', ['kind' => 'avatar', 'file' => $fake], ['Accept' => 'application/json'])
            ->assertUnprocessable();
    }
}
