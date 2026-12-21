<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\DeliveryDistrict;
use App\Models\Order;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\SupplierProduct;
use App\Models\User;
use App\Support\Sourcing\SourcingSettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Fournisseurs, prix d'achat et suggestions d'achat par commande (onglet Fournisseurs). */
class SupplierSourcingTest extends TestCase
{
    use RefreshDatabase;

    private Product $riz;   // vendu 15 000 F
    private Product $sucre; // vendu  1 000 F
    private Product $huile; // vendu  2 000 F, aucun fournisseur
    private DeliveryDistrict $hamdallaye;
    private DeliveryDistrict $kalaban;

    protected function setUp(): void
    {
        parent::setUp();
        SourcingSettings::forget();

        $category = Category::create(['name' => 'Alimentaire']);
        $this->riz = Product::create(['name' => 'Riz 25kg', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id]);
        $this->sucre = Product::create(['name' => 'Sucre 1kg', 'price' => 1000, 'unit' => 'kg', 'category_id' => $category->id]);
        $this->huile = Product::create(['name' => 'Huile 1L', 'price' => 2000, 'unit' => 'L', 'category_id' => $category->id]);

        $this->hamdallaye = DeliveryDistrict::where('name', 'like', 'Hamdallaye%')->firstOrFail();
        $this->kalaban = DeliveryDistrict::where('name', 'like', 'Kalaban%')->firstOrFail();
    }

    private function admin(): User
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        return $admin;
    }

    private function order(array $lines, array $extra = []): Order
    {
        $order = Order::forceCreate(array_merge([
            'id' => 'LUM-TEST-'.strtoupper(uniqid()),
            'status' => 'en_attente',
            'customer_name' => 'Awa', 'customer_phone' => '+22370000000',
            'address' => 'Rue 1', 'city' => 'Bamako',
            'payment_method' => 'livraison',
            'total_price' => collect($lines)->sum(fn ($l) => $l[0]->price * $l[1]),
            'delivery_fee' => 0,
            'delivery_district' => $this->hamdallaye->name,
            'delivery_code' => '1234',
        ], $extra));
        foreach ($lines as [$product, $qty]) {
            $order->items()->create([
                'product_id' => $product->id, 'name' => $product->name, 'price' => $product->price,
                'quantity' => $qty, 'unit' => $product->unit,
            ]);
        }

        return $order;
    }

    /** A : riz le moins cher mais loin. B : riz un peu plus cher et sucre, dans le quartier du client. */
    private function twoSuppliers(): array
    {
        $a = Supplier::create(['name' => 'Grossiste A', 'phone' => '70112233', 'delivery_district_id' => $this->kalaban->id]);
        $b = Supplier::create(['name' => 'Boutique B', 'phone' => '76112233', 'delivery_district_id' => $this->hamdallaye->id]);
        SupplierProduct::create(['supplier_id' => $a->id, 'product_id' => $this->riz->id, 'purchase_price' => 12000]);
        SupplierProduct::create(['supplier_id' => $b->id, 'product_id' => $this->riz->id, 'purchase_price' => 12500]);
        SupplierProduct::create(['supplier_id' => $b->id, 'product_id' => $this->sucre->id, 'purchase_price' => 700]);

        return [$a, $b];
    }

    public function test_only_admins_reach_suppliers(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/v1/admin/suppliers')->assertForbidden();
    }

    public function test_admin_manages_suppliers_and_prices(): void
    {
        $this->admin();
        $id = $this->postJson('/api/v1/admin/suppliers', [
            'name' => 'Grossiste A', 'phone' => '70 11 22 33', 'delivery_district_id' => $this->kalaban->id,
        ])->assertCreated()->assertJsonPath('data.phone', '+22370112233')->json('data.id');

        $this->putJson("/api/v1/admin/suppliers/{$id}/products/{$this->riz->id}", ['purchase_price' => 12000])
            ->assertOk()->assertJsonPath('data.purchase_price', 12000)->assertJsonPath('data.sale_price', 15000);
        // Même produit : le prix est mis à jour, pas dupliqué.
        $this->putJson("/api/v1/admin/suppliers/{$id}/products/{$this->riz->id}", ['purchase_price' => 11800, 'is_available' => false])
            ->assertOk();
        $this->assertSame(1, SupplierProduct::count());

        $this->getJson("/api/v1/admin/suppliers/{$id}/products")->assertOk()
            ->assertJsonPath('data.0.purchase_price', 11800)->assertJsonPath('data.0.is_available', false);
        $this->getJson("/api/v1/admin/products/{$this->riz->id}/suppliers")->assertOk()
            ->assertJsonPath('data.0.supplier_name', 'Grossiste A');
        $this->getJson('/api/v1/admin/suppliers')->assertOk()->assertJsonPath('data.suppliers.0.offers_count', 1)
            // Le seul prix est indisponible : pas de meilleur prix.
            ->assertJsonPath('data.products.0.product_id', $this->riz->id)->assertJsonPath('data.products.0.best_price', null);
        $this->putJson("/api/v1/admin/suppliers/{$id}/products/{$this->riz->id}", ['purchase_price' => 11800, 'is_available' => true]);
        $this->getJson('/api/v1/admin/suppliers')->assertJsonPath('data.products.0.best_price', 11800);

        $this->deleteJson("/api/v1/admin/suppliers/{$id}/products/{$this->riz->id}")->assertNoContent();
        $this->deleteJson("/api/v1/admin/suppliers/{$id}")->assertNoContent();
    }

    public function test_balanced_plan_prefers_a_single_close_supplier(): void
    {
        $this->admin();
        [$a, $b] = $this->twoSuppliers();
        $order = $this->order([[$this->riz, 1], [$this->sucre, 2]]);

        $data = $this->getJson("/api/v1/admin/orders/{$order->id}/sourcing")->assertOk()->json('data');

        $balanced = collect($data['plans'])->firstWhere('key', 'balanced');
        // B seul : 12 500 + 1 400 + 1 arrêt (500) + 1 km (100) = 14 500, moins que A + B.
        $this->assertSame([$b->id], array_column($balanced['groups'], 'supplier_id'));
        $this->assertContains('simplest', $balanced['tags']);
        $this->assertSame(13900, $balanced['purchase_total']);
        $this->assertSame(17000 - 13900, $balanced['margin']);
        $this->assertTrue($balanced['complete']);

        $cheapest = collect($data['plans'])->firstWhere('key', 'cheapest');
        $this->assertSame(12000 + 1400, $cheapest['purchase_total']);
        $this->assertSame(2, $cheapest['stops']);

        $this->assertSame('quartier', collect($data['suppliers'])->firstWhere('id', $b->id)['distance_source']);
    }

    public function test_cheapest_wins_when_trips_cost_nothing(): void
    {
        $this->admin();
        SourcingSettings::update(['stop_cost' => 0, 'km_cost' => 0]);
        [$a] = $this->twoSuppliers();
        $order = $this->order([[$this->riz, 1], [$this->sucre, 1]]);

        $plans = $this->getJson("/api/v1/admin/orders/{$order->id}/sourcing")->json('data.plans');
        $balanced = collect($plans)->firstWhere('key', 'balanced');
        $this->assertContains('cheapest', $balanced['tags']);
        $riz = collect($balanced['assignments'])->firstWhere('purchase_price', 12000);
        $this->assertSame($a->id, $riz['supplier_id']);
    }

    public function test_unavailable_offers_and_inactive_suppliers_are_not_suggested(): void
    {
        $this->admin();
        [$a, $b] = $this->twoSuppliers();
        SupplierProduct::where('supplier_id', $b->id)->where('product_id', $this->riz->id)->update(['is_available' => false]);
        $a->update(['is_active' => false]);
        $order = $this->order([[$this->riz, 1], [$this->sucre, 1], [$this->huile, 1]]);

        $data = $this->getJson("/api/v1/admin/orders/{$order->id}/sourcing")->json('data');
        $rizItem = $order->items->firstWhere('product_id', $this->riz->id);
        $huileItem = $order->items->firstWhere('product_id', $this->huile->id);
        $this->assertEqualsCanonicalizing([$rizItem->id, $huileItem->id], $data['missing']);
        $this->assertFalse($data['plans'][0]['complete']);
        // La marge ne compte que les articles trouvés (sucre : 1 000 − 700).
        $this->assertSame(300, $data['plans'][0]['margin']);
    }

    public function test_applying_a_plan_freezes_purchase_prices(): void
    {
        $this->admin();
        [, $b] = $this->twoSuppliers();
        $order = $this->order([[$this->riz, 1], [$this->sucre, 2]], ['delivery_fee' => 1000]);
        $lines = $order->items->map(fn ($i) => ['item_id' => $i->id, 'supplier_id' => $b->id])->all();

        $current = $this->putJson("/api/v1/admin/orders/{$order->id}/sourcing", ['lines' => $lines])
            ->assertOk()->json('data.current');
        $this->assertTrue($current['complete']);
        $this->assertSame(13900, $current['purchase_total']);
        // 3 100 de marge + 1 000 de livraison − course (500 + 1 km × 100).
        $this->assertSame(3100 + 1000 - 600, $current['net_margin']);

        // Le prix change ensuite : la commande garde le prix du jour.
        SupplierProduct::where('supplier_id', $b->id)->update(['purchase_price' => 99999]);
        $this->getJson("/api/v1/admin/orders/{$order->id}/sourcing")->assertJsonPath('data.current.purchase_total', 13900);

        // Le fournisseur a servi : suppression refusée.
        $this->deleteJson("/api/v1/admin/suppliers/{$b->id}")->assertStatus(422);
    }

    public function test_sourcing_rejects_foreign_lines_and_suppliers_without_price(): void
    {
        $this->admin();
        [$a] = $this->twoSuppliers();
        $order = $this->order([[$this->sucre, 1]]);
        $other = $this->order([[$this->riz, 1]]);

        $this->putJson("/api/v1/admin/orders/{$order->id}/sourcing", [
            'lines' => [['item_id' => $other->items->first()->id, 'supplier_id' => $a->id]],
        ])->assertStatus(422)->assertJsonValidationErrors('lines.0.item_id');

        // A ne vend pas de sucre.
        $this->putJson("/api/v1/admin/orders/{$order->id}/sourcing", [
            'lines' => [['item_id' => $order->items->first()->id, 'supplier_id' => $a->id]],
        ])->assertStatus(422)->assertJsonValidationErrors('lines.0.supplier_id');
    }

    public function test_purchase_prices_never_reach_the_customer(): void
    {
        [, $b] = $this->twoSuppliers();
        $client = User::factory()->create();
        $order = $this->order([[$this->sucre, 1]], ['user_id' => $client->id]);
        $order->items()->update(['supplier_id' => $b->id, 'purchase_price' => 700]);

        Sanctum::actingAs($client);
        $body = $this->getJson("/api/v1/orders/{$order->id}")->assertOk()->getContent();
        $this->assertStringNotContainsString('purchase_price', $body);
        $this->assertStringNotContainsString('supplier', $body);
    }
}
