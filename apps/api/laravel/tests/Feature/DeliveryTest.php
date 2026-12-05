<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DeliveryTest extends TestCase
{
    use RefreshDatabase;

    private function order(?User $livreur, string $status = Order::STATUS_DELIVERING): Order
    {
        $order = new Order([
            'customer_name' => 'Client', 'customer_phone' => '+22370000000', 'address' => 'Adresse test',
            'city' => 'Bamako', 'payment_method' => 'livraison',
        ]);
        $order->id = Order::newId();
        $order->total_price = 5000;
        $order->status = $status;
        $order->delivery_code = '4821';
        $order->livreur_id = $livreur?->id;
        $order->save();
        $order->items()->create(['product_id' => 1, 'name' => 'Sucre', 'price' => 5000, 'quantity' => 1, 'unit' => 'kg']);

        return $order;
    }

    private function confirm(Order $order, string $code, string $receivedBy = 'Awa'): \Illuminate\Testing\TestResponse
    {
        return $this->postJson("/api/v1/deliveries/{$order->id}/confirm", ['delivery_code' => $code, 'received_by' => $receivedBy]);
    }

    public function test_le_livreur_voit_ses_livraisons_sans_le_code(): void
    {
        $moi = User::factory()->courier()->create();
        $mine = $this->order($moi);
        $this->order(User::factory()->courier()->create());
        $this->order(null, Order::STATUS_PENDING);
        Sanctum::actingAs($moi);

        $this->getJson('/api/v1/deliveries')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $mine->id)
            ->assertJsonPath('data.0.delivery_code', null)
            ->assertJsonPath('data.0.customer_phone', '+22370000000')
            ->assertJsonCount(1, 'data.0.items');
    }

    public function test_le_livreur_ne_recoit_que_les_champs_utiles_a_la_livraison(): void
    {
        $moi = User::factory()->courier()->create();
        $client = User::factory()->create();
        $enCours = $this->order($moi);
        $enCours->user_id = $client->id;
        $enCours->payment_phone = '+22376000000';
        $enCours->gps_lat = 12.6;
        $enCours->gps_lng = -8.0;
        $enCours->save();
        $livree = $this->order($moi, Order::STATUS_DELIVERED);
        $annulee = $this->order($moi, Order::STATUS_CANCELLED);
        Sanctum::actingAs($moi);

        $rows = collect($this->getJson('/api/v1/deliveries')->assertOk()->json('data'))->keyBy('id');

        $open = $rows[$enCours->id];
        foreach (['payment_phone', 'payment_proof_file_name', 'has_payment_proof', 'payment_proof_uploaded_at', 'user_id', 'livreur_id', 'delivery_code', 'updated_at'] as $hidden) {
            $this->assertArrayNotHasKey($hidden, $open, $hidden);
        }
        $this->assertSame('+22370000000', $open['customer_phone']);
        $this->assertSame('Adresse test', $open['address']);
        $this->assertSame(12.6, $open['gps_lat']);
        $this->assertSame('livraison', $open['payment_method']);
        $this->assertSame(5000, $open['total_price']);
        $this->assertCount(1, $open['items']);

        // Commande terminée : plus de téléphone, d'adresse ni de GPS du client.
        foreach ([$livree, $annulee] as $done) {
            $row = $rows[$done->id];
            $this->assertNull($row['customer_phone']);
            $this->assertNull($row['address']);
            $this->assertNull($row['gps_lat']);
            $this->assertNull($row['gps_lng']);
            $this->assertSame('Client', $row['customer_name']);
        }
    }

    public function test_un_client_ou_un_admin_n_a_pas_d_espace_livreur(): void
    {
        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/v1/deliveries')->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/v1/deliveries')->assertForbidden();
    }

    public function test_le_bon_code_valide_la_livraison(): void
    {
        $livreur = User::factory()->courier()->create();
        $order = $this->order($livreur);
        Sanctum::actingAs($livreur);

        $this->confirm($order, '4821', '  Awa Traoré ')->assertNoContent();

        $order->refresh();
        $this->assertSame(Order::STATUS_DELIVERED, $order->status);
        $this->assertSame('Awa Traoré', $order->received_by);
        $this->assertNotNull($order->delivered_at);

        $this->confirm($order, '4821')->assertStatus(409)->assertJsonPath('message', 'Cette commande est déjà livrée.');
    }

    public function test_code_faux_compte_les_essais_puis_bloque(): void
    {
        $livreur = User::factory()->courier()->create();
        $order = $this->order($livreur);
        Sanctum::actingAs($livreur);

        $this->confirm($order, '0000')
            ->assertUnprocessable()
            ->assertJsonValidationErrors('delivery_code')
            ->assertJsonFragment(['Code incorrect. Demandez le code à 4 chiffres au client (4 essai(s) restant(s)).']);

        for ($i = 0; $i < 4; $i++) {
            $this->confirm($order, '0000')->assertUnprocessable();
        }

        // 5 erreurs : même le bon code est refusé, seul l'admin peut clôturer.
        $this->confirm($order, '4821')->assertStatus(429);
        $this->assertSame(Order::STATUS_DELIVERING, $order->fresh()->status);
        $this->assertSame(5, $order->fresh()->delivery_code_attempts);
    }

    public function test_un_livreur_ne_valide_pas_la_commande_d_un_autre(): void
    {
        $order = $this->order(User::factory()->courier()->create());
        Sanctum::actingAs(User::factory()->courier()->create());

        $this->confirm($order, '4821')->assertNotFound();
        $this->assertSame(Order::STATUS_DELIVERING, $order->fresh()->status);
    }

    public function test_une_commande_pas_encore_en_livraison_ne_se_valide_pas(): void
    {
        $livreur = User::factory()->courier()->create();
        $order = $this->order($livreur, Order::STATUS_PREPARING);
        Sanctum::actingAs($livreur);

        $this->confirm($order, '4821')->assertStatus(409);
        $this->assertSame(0, $order->fresh()->delivery_code_attempts);
    }

    public function test_champs_obligatoires(): void
    {
        $livreur = User::factory()->courier()->create();
        $order = $this->order($livreur);
        Sanctum::actingAs($livreur);

        $this->confirm($order, '12', '')->assertUnprocessable()->assertJsonValidationErrors(['delivery_code', 'received_by']);
        $this->assertSame(0, $order->fresh()->delivery_code_attempts);
    }
}
