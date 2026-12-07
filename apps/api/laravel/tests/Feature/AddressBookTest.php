<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\User;
use App\Models\UserAddress;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Carnet d'adresses de livraison : plusieurs adresses, une par défaut recopiée dans le profil. */
class AddressBookTest extends TestCase
{
    use RefreshDatabase;

    private User $client;

    protected function setUp(): void
    {
        parent::setUp();
        $this->client = User::factory()->create(['address' => '', 'city' => '']);
        Sanctum::actingAs($this->client);
    }

    private function add(array $data = [])
    {
        return $this->postJson('/api/v1/auth/me/addresses', [
            'label' => 'Maison', 'address' => 'Badalabougou, rue 12', 'city' => 'Bamako', ...$data,
        ]);
    }

    public function test_first_address_becomes_default_and_fills_profile(): void
    {
        $this->add()->assertOk()
            ->assertJsonPath('data.address', 'Badalabougou, rue 12')
            ->assertJsonPath('data.addresses.0.label', 'Maison')
            ->assertJsonPath('data.addresses.0.is_default', true);

        $this->add(['label' => 'Bureau', 'address' => 'ACI 2000, immeuble B'])->assertOk()
            ->assertJsonCount(2, 'data.addresses')
            ->assertJsonPath('data.address', 'Badalabougou, rue 12'); // le défaut ne change pas
    }

    public function test_change_default_updates_profile(): void
    {
        $this->add();
        $id = $this->add(['label' => 'Bureau', 'address' => 'ACI 2000', 'city' => 'Kati'])->json('data.addresses.1.id');

        $this->postJson("/api/v1/auth/me/addresses/{$id}/default")->assertOk()
            ->assertJsonPath('data.address', 'ACI 2000')
            ->assertJsonPath('data.city', 'Kati')
            ->assertJsonPath('data.addresses.0.id', $id);
        $this->assertSame(1, UserAddress::where('user_id', $this->client->id)->where('is_default', true)->count());
    }

    public function test_delete_default_promotes_next_or_clears_profile(): void
    {
        $first = $this->add()->json('data.addresses.0.id');
        $second = $this->add(['address' => 'Kalaban Coura'])->json('data.addresses.1.id');

        $this->deleteJson("/api/v1/auth/me/addresses/{$first}")->assertOk()
            ->assertJsonPath('data.address', 'Kalaban Coura')
            ->assertJsonPath('data.addresses.0.is_default', true);

        $this->deleteJson("/api/v1/auth/me/addresses/{$second}")->assertOk()
            ->assertJsonPath('data.address', '')
            ->assertJsonCount(0, 'data.addresses');
    }

    public function test_update_default_address_updates_profile(): void
    {
        $id = $this->add()->json('data.addresses.0.id');
        $this->patchJson("/api/v1/auth/me/addresses/{$id}", ['address' => 'Badalabougou, rue 14'])->assertOk()
            ->assertJsonPath('data.address', 'Badalabougou, rue 14');
    }

    public function test_limit_and_validation(): void
    {
        $this->add(['address' => 'x'])->assertStatus(422)->assertJsonValidationErrors('address');
        $this->add(['city' => ''])->assertStatus(422)->assertJsonValidationErrors('city');

        for ($i = 0; $i < UserAddress::MAX_PER_USER; $i++) {
            $this->add(['address' => "Adresse numéro {$i}"])->assertOk();
        }
        $this->add(['address' => 'Une de trop'])->assertStatus(422)->assertJsonValidationErrors('address');
    }

    public function test_cannot_touch_another_users_address(): void
    {
        $other = User::factory()->create();
        $address = new UserAddress();
        $address->user_id = $other->id;
        $address->address = 'Chez quelqu\'un d\'autre';
        $address->city = 'Bamako';
        $address->is_default = true;
        $address->save();

        $this->patchJson("/api/v1/auth/me/addresses/{$address->id}", ['address' => 'Piraté'])->assertNotFound();
        $this->deleteJson("/api/v1/auth/me/addresses/{$address->id}")->assertNotFound();
        $this->postJson("/api/v1/auth/me/addresses/{$address->id}/default")->assertNotFound();
        $this->assertSame('Chez quelqu\'un d\'autre', $address->fresh()->address);
    }

    public function test_addresses_are_only_shown_to_their_owner(): void
    {
        $this->add();
        $this->getJson('/api/v1/auth/me')->assertJsonCount(1, 'data.addresses');

        $admin = User::factory()->create();
        $admin->role = User::ROLE_ADMIN;
        $admin->save();
        Sanctum::actingAs($admin);
        $row = collect($this->getJson('/api/v1/admin/users')->json('data'))->firstWhere('id', $this->client->id);
        $this->assertArrayNotHasKey('addresses', $row);
    }

    public function test_profile_address_syncs_default(): void
    {
        $this->patchJson('/api/v1/auth/me', ['address' => 'Sébénikoro', 'city' => 'Bamako'])->assertOk()
            ->assertJsonPath('data.addresses.0.address', 'Sébénikoro')
            ->assertJsonPath('data.addresses.0.is_default', true);

        $this->patchJson('/api/v1/auth/me', ['address' => 'Sébénikoro, près du marché'])->assertOk()
            ->assertJsonCount(1, 'data.addresses')
            ->assertJsonPath('data.addresses.0.address', 'Sébénikoro, près du marché');
    }

    public function test_order_can_save_its_address_once(): void
    {
        $category = Category::create(['name' => 'Alimentaire']);
        $product = Product::create(['name' => 'Huile 5L', 'price' => 6000, 'unit' => 'bidon', 'category_id' => $category->id]);
        $method = new PaymentMethod(['label' => 'Wave', 'type' => 'manual', 'sort_order' => 1, 'enabled' => true]);
        $method->id = 'wave';
        $method->save();

        $this->add();
        $order = fn (array $extra) => $this->postJson('/api/v1/orders', [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'customer_name' => 'Awa Traoré',
            'customer_phone' => '+223 70 11 22 33',
            'address' => 'Magnambougou, villa 7',
            'city' => 'Bamako',
            'payment_method' => 'wave',
            ...$extra,
        ])->assertCreated();

        $order(['save_address' => true, 'address_label' => 'Chez maman']);
        $order(['save_address' => true]); // déjà dans le carnet : pas de doublon
        $order([]);

        $addresses = $this->client->addresses()->orderBy('id')->get();
        $this->assertCount(2, $addresses);
        $this->assertSame('Chez maman', $addresses[1]->label);
        $this->assertFalse($addresses[1]->is_default);
        $this->assertSame('Badalabougou, rue 12', $this->client->fresh()->address);
    }
}
