<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderTest extends TestCase
{
    use RefreshDatabase;

    private Product $riz;
    private Product $huile;

    protected function setUp(): void
    {
        parent::setUp();

        $category = Category::create(['name' => 'Alimentaire']);
        $this->riz = Product::create(['name' => 'Riz 25kg', 'price' => 15000, 'promo_price' => 14000, 'unit' => 'sac', 'category_id' => $category->id]);
        $this->huile = Product::create(['name' => 'Huile 5L', 'price' => 6000, 'unit' => 'bidon', 'category_id' => $category->id]);

        foreach (['wave' => true, 'orange_money' => false] as $id => $enabled) {
            $method = new PaymentMethod(['label' => $id, 'type' => 'manual', 'sort_order' => 1, 'enabled' => $enabled]);
            $method->id = $id;
            $method->save();
        }

    }

    /** Commander exige une connexion (décision du 2026-12-05). */
    private function actingAsClient(): User
    {
        $client = User::factory()->create();
        Sanctum::actingAs($client);

        return $client;
    }

    private function payload(array $overrides = []): array
    {
        return [
            'items' => [
                ['product_id' => $this->riz->id, 'quantity' => 2],
                ['product_id' => $this->huile->id, 'quantity' => 1],
            ],
            'customer_name' => 'Awa Traoré',
            'customer_phone' => '+223 70 11 22 33',
            'address' => 'Hamdallaye ACI 2000, rue 340',
            'city' => 'Bamako',
            'payment_method' => 'wave',
            ...$overrides,
        ];
    }

    private function makeOrder(?User $owner = null, string $status = Order::STATUS_PENDING): Order
    {
        $order = new Order([
            'customer_name' => 'Client', 'customer_phone' => '+22370000000', 'address' => 'Adresse test',
            'city' => 'Bamako', 'payment_method' => 'wave',
        ]);
        $order->id = Order::newId();
        $order->user_id = $owner?->id;
        $order->total_price = 6000;
        $order->status = $status;
        $order->delivery_code = '4821';
        $order->save();
        $order->items()->create(['product_id' => $this->huile->id, 'name' => 'Huile 5L', 'price' => 6000, 'quantity' => 1, 'unit' => 'bidon']);

        return $order;
    }

    // ─── Création ───────────────────────────────────────────────────────────────

    public function test_commander_sans_connexion_est_refuse(): void
    {
        $this->postJson('/api/v1/orders', $this->payload())->assertUnauthorized()
            ->assertJsonPath('message', 'Connectez-vous pour continuer.');
        $this->assertSame(0, Order::count());
    }

    public function test_le_client_commande_et_le_serveur_calcule_les_prix(): void
    {
        $client = $this->actingAsClient();
        $response = $this->postJson('/api/v1/orders', $this->payload([
            // Tentatives de triche : ignorées.
            'total_price' => 1, 'status' => 'livree', 'delivery_code' => '0000', 'user_id' => 99,
            'items' => [['product_id' => $this->riz->id, 'quantity' => 2, 'price' => 1]],
        ]));

        $response->assertCreated()
            ->assertJsonPath('data.total_price', 28000)          // 2 × prix promo 14 000
            ->assertJsonPath('data.items.0.price', 14000)
            ->assertJsonPath('data.items.0.name', 'Riz 25kg')
            ->assertJsonPath('data.status', 'en_attente')
            ->assertJsonPath('data.user_id', $client->id);

        $this->assertMatchesRegularExpression('/^LUM-[0-9A-Z]+-[0-9A-Z]{8}$/', $response->json('data.id'));
        $code = $response->json('data.delivery_code');
        $this->assertMatchesRegularExpression('/^\d{4}$/', $code);
        $this->assertNotSame('0000', $code);
    }

    public function test_une_commande_connectee_est_rattachee_au_client(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $id = $this->postJson('/api/v1/orders', $this->payload())->assertCreated()->json('data.id');

        $this->assertSame($user->id, Order::find($id)->user_id);
    }

    public function test_un_meme_produit_envoye_deux_fois_est_regroupe(): void
    {
        $this->actingAsClient();
        $this->postJson('/api/v1/orders', $this->payload(['items' => [
            ['product_id' => $this->huile->id, 'quantity' => 1],
            ['product_id' => $this->huile->id, 'quantity' => 2],
        ]]))->assertCreated()
            ->assertJsonCount(1, 'data.items')
            ->assertJsonPath('data.items.0.quantity', 3)
            ->assertJsonPath('data.total_price', 18000);
    }

    public function test_produit_masque_ou_epuise_refuse(): void
    {
        $this->actingAsClient();
        $this->huile->update(['published' => false]);
        $this->postJson('/api/v1/orders', $this->payload())
            ->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->huile->update(['published' => true, 'in_stock' => false]);
        $this->postJson('/api/v1/orders', $this->payload())
            ->assertUnprocessable()->assertJsonValidationErrors('items');

        $this->assertSame(0, Order::count());
    }

    public function test_moyen_de_paiement_desactive_refuse(): void
    {
        $this->actingAsClient();
        $this->postJson('/api/v1/orders', $this->payload(['payment_method' => 'orange_money']))
            ->assertUnprocessable()->assertJsonValidationErrors('payment_method');
    }

    public function test_quantites_et_champs_invalides_refuses(): void
    {
        $this->actingAsClient();
        $this->postJson('/api/v1/orders', $this->payload([
            'items' => [['product_id' => $this->riz->id, 'quantity' => 0]],
            'customer_phone' => 'abc',
        ]))->assertUnprocessable()->assertJsonValidationErrors(['items.0.quantity', 'customer_phone']);

        $this->postJson('/api/v1/orders', $this->payload(['items' => []]))
            ->assertUnprocessable()->assertJsonValidationErrors('items');
    }

    public function test_un_compte_bloque_ne_peut_pas_commander(): void
    {
        Sanctum::actingAs(User::factory()->blocked()->create());

        $this->postJson('/api/v1/orders', $this->payload())->assertStatus(423);
    }

    public function test_passage_de_commande_limite_en_frequence(): void
    {
        $this->actingAsClient();
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/orders', $this->payload())->assertCreated();
        }
        $this->postJson('/api/v1/orders', $this->payload())->assertStatus(429)
            ->assertJsonPath('message', 'Trop de demandes. Réessayez dans 1 min.')
            ->assertHeader('Retry-After');
    }

    // ─── Suivi ──────────────────────────────────────────────────────────────────

    public function test_suivi_par_numero_seul_donne_une_vue_limitee(): void
    {
        $order = $this->makeOrder();

        $data = $this->postJson('/api/v1/orders/track', ['order_id' => strtolower($order->id)])
            ->assertOk()->json('data');

        $this->assertTrue($data['limited']);
        $this->assertSame('en_attente', $data['status']);
        $this->assertCount(1, $data['items']);
        foreach (['customer_name', 'address', 'delivery_code', 'gps_lat', 'gps_lng', 'livreur', 'customer_phone'] as $private) {
            $this->assertArrayNotHasKey($private, $data);
        }
    }

    public function test_suivi_avec_le_bon_code_donne_la_vue_complete(): void
    {
        $livreur = User::factory()->courier()->create(['name' => 'Moussa']);
        $order = $this->makeOrder();
        $order->livreur_id = $livreur->id;
        $order->save();

        $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])
            ->assertOk()
            ->assertJsonPath('data.limited', false)
            ->assertJsonPath('data.customer_name', 'Client')
            ->assertJsonPath('data.livreur.name', 'Moussa')
            ->assertJsonMissingPath('data.delivery_code');
    }

    public function test_suivi_code_faux_ou_numero_inconnu_meme_reponse(): void
    {
        $order = $this->makeOrder();

        $wrong = $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '0000']);
        $unknown = $this->postJson('/api/v1/orders/track', ['order_id' => 'LUM-INCONNU-AAAAAAAA']);

        $wrong->assertNotFound();
        $unknown->assertNotFound();
        $this->assertSame($wrong->json(), $unknown->json());
    }

    public function test_suivi_limite_en_frequence(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/v1/orders/track', ['order_id' => 'LUM-X-'.$i]);
        }
        $this->postJson('/api/v1/orders/track', ['order_id' => 'LUM-X-11'])->assertStatus(429);
    }

    public function test_suivi_ne_renvoie_jamais_le_code_de_livraison(): void
    {
        $order = $this->makeOrder();

        $full = $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])
            ->assertOk()->json('data');

        $this->assertFalse($full['limited']);
        $this->assertArrayNotHasKey('delivery_code', $full);
        $this->assertArrayNotHasKey('customer_phone', $full);
        $this->assertStringNotContainsString('4821', json_encode($full));
    }

    public function test_suivi_codes_faux_bloquent_la_commande_meme_avec_le_bon_code(): void
    {
        $order = $this->makeOrder();

        for ($i = 0; $i < Order::MAX_TRACK_CODE_ATTEMPTS; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.$i"]) // IP différente à chaque essai
                ->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => sprintf('%04d', 1000 + $i)])
                ->assertNotFound();
        }

        // Bon code, autre IP : refusé, sans rien révéler.
        $locked = $this->withServerVariables(['REMOTE_ADDR' => '10.0.1.1'])
            ->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])
            ->assertStatus(429);
        $this->assertStringContainsString('Trop de codes incorrects', $locked->json('message'));
        $this->assertNull($locked->json('data'));

        // La vue limitée reste disponible, et le compteur du livreur n'a pas bougé.
        $this->postJson('/api/v1/orders/track', ['order_id' => $order->id])->assertOk()->assertJsonPath('data.limited', true);
        $this->assertSame(0, $order->fresh()->delivery_code_attempts);
        $this->assertSame(Order::MAX_TRACK_CODE_ATTEMPTS, $order->fresh()->track_code_attempts);

        // Le blocage expire : nouvelle série d'essais.
        $this->travel(Order::TRACK_LOCK_HOURS)->hours();
        $this->travel(1)->minutes();
        $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])
            ->assertOk()->assertJsonPath('data.limited', false);
        $this->assertSame(0, $order->fresh()->track_code_attempts);
    }

    public function test_suivi_avec_code_limite_par_numero_de_commande_quelle_que_soit_l_ip(): void
    {
        $order = $this->makeOrder();

        for ($i = 0; $i < 30; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '10.1.0.'.$i])
                ->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])->assertOk();
        }
        $this->withServerVariables(['REMOTE_ADDR' => '10.2.0.1'])
            ->postJson('/api/v1/orders/track', ['order_id' => strtolower($order->id), 'delivery_code' => '4821'])
            ->assertStatus(429);

        // Le suivi par numéro seul reste ouvert (seule la limite par IP s'applique).
        $this->withServerVariables(['REMOTE_ADDR' => '10.2.0.2'])
            ->postJson('/api/v1/orders/track', ['order_id' => $order->id])->assertOk();
    }

    public function test_suivi_sans_code_ne_compte_pas_dans_la_limite_par_commande(): void
    {
        $order = $this->makeOrder();

        // Quelqu'un qui connaît le numéro consulte en boucle depuis plusieurs IP…
        for ($i = 0; $i < 40; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '10.3.0.'.$i])
                ->postJson('/api/v1/orders/track', ['order_id' => $order->id])->assertOk();
        }

        // …le client garde son suivi détaillé.
        $this->withServerVariables(['REMOTE_ADDR' => '10.4.0.1'])
            ->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])
            ->assertOk()->assertJsonPath('data.limited', false);
    }

    public function test_suivi_avec_un_tableau_renvoie_422_et_non_500(): void
    {
        $this->postJson('/api/v1/orders/track', ['order_id' => ['x']])
            ->assertUnprocessable()->assertJsonValidationErrors('order_id');
        $this->postJson('/api/v1/orders/track', ['order_id' => ['x'], 'delivery_code' => '4821'])
            ->assertUnprocessable()->assertJsonValidationErrors('order_id');
        $this->postJson('/api/v1/orders/track', ['order_id' => 'LUM-X', 'delivery_code' => ['1234']])
            ->assertUnprocessable()->assertJsonValidationErrors('delivery_code');
    }

    public function test_les_essais_du_suivi_ne_contournent_pas_la_limite_du_livreur(): void
    {
        $livreur = User::factory()->courier()->create();
        $order = $this->makeOrder(status: Order::STATUS_DELIVERING);
        $order->livreur_id = $livreur->id;
        $order->save();

        // Le livreur épuise ses 5 essais…
        Sanctum::actingAs($livreur);
        for ($i = 0; $i < Order::MAX_DELIVERY_CODE_ATTEMPTS; $i++) {
            $this->postJson("/api/v1/deliveries/{$order->id}/confirm", ['delivery_code' => '0000', 'received_by' => 'Awa'])
                ->assertUnprocessable();
        }

        // …le suivi public ne sert pas d'oracle : 5 essais au plus, puis blocage, et le code n'est jamais renvoyé.
        $this->app['auth']->forgetGuards();
        for ($i = 0; $i < Order::MAX_TRACK_CODE_ATTEMPTS; $i++) {
            $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => sprintf('%04d', 1000 + $i)])
                ->assertNotFound();
        }
        $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '4821'])->assertStatus(429);

        // La validation du livreur reste bloquée (seul l'admin clôture).
        Sanctum::actingAs($livreur);
        $this->postJson("/api/v1/deliveries/{$order->id}/confirm", ['delivery_code' => '4821', 'received_by' => 'Awa'])
            ->assertStatus(429);
        $this->assertSame(Order::STATUS_DELIVERING, $order->fresh()->status);
    }

    public function test_un_inconnu_ne_bloque_pas_la_validation_du_livreur(): void
    {
        $livreur = User::factory()->courier()->create();
        $order = $this->makeOrder(status: Order::STATUS_DELIVERING);
        $order->livreur_id = $livreur->id;
        $order->save();

        for ($i = 0; $i < Order::MAX_TRACK_CODE_ATTEMPTS + 1; $i++) {
            $this->postJson('/api/v1/orders/track', ['order_id' => $order->id, 'delivery_code' => '0000']);
        }

        Sanctum::actingAs($livreur);
        $this->postJson("/api/v1/deliveries/{$order->id}/confirm", ['delivery_code' => '4821', 'received_by' => 'Awa'])
            ->assertNoContent();
    }

    // ─── Commandes du client ────────────────────────────────────────────────────

    public function test_un_client_ne_voit_que_ses_commandes(): void
    {
        $awa = User::factory()->create();
        $other = User::factory()->create();
        $mine = $this->makeOrder($awa);
        $theirs = $this->makeOrder($other);
        $this->makeOrder(null);

        Sanctum::actingAs($awa);
        $this->getJson('/api/v1/orders')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $mine->id)
            ->assertJsonPath('data.0.delivery_code', '4821');

        $this->getJson("/api/v1/orders/{$mine->id}")->assertOk();
        $this->getJson("/api/v1/orders/{$theirs->id}")->assertNotFound();
    }

    public function test_la_liste_des_commandes_exige_une_connexion(): void
    {
        $this->getJson('/api/v1/orders')->assertUnauthorized();
    }

    // ─── Administration ─────────────────────────────────────────────────────────

    public function test_seul_l_admin_gere_les_commandes(): void
    {
        $order = $this->makeOrder();

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/v1/admin/orders')->assertForbidden();
        $this->patchJson("/api/v1/admin/orders/{$order->id}/status", ['status' => 'confirmee'])->assertForbidden();
        $this->deleteJson("/api/v1/admin/orders/{$order->id}")->assertForbidden();

        Sanctum::actingAs(User::factory()->courier()->create());
        $this->getJson('/api/v1/admin/orders')->assertForbidden();
    }

    public function test_l_admin_liste_filtre_et_recherche(): void
    {
        $this->makeOrder();
        $confirmed = $this->makeOrder(status: Order::STATUS_CONFIRMED);
        $confirmed->customer_name = 'Seydou Coulibaly';
        $confirmed->save();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->getJson('/api/v1/admin/orders')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/v1/admin/orders?status=confirmee')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/orders?search=seydou')
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.delivery_code', '4821');
    }

    public function test_l_admin_change_les_articles_et_le_total_est_recalcule(): void
    {
        $order = $this->makeOrder();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/orders/{$order->id}", [
            'items' => [['product_id' => $this->riz->id, 'quantity' => 3]],
            'total_price' => 1,
            'city' => 'Kati',
        ])->assertOk()
            ->assertJsonPath('data.total_price', 42000)
            ->assertJsonPath('data.city', 'Kati')
            ->assertJsonCount(1, 'data.items');
    }

    public function test_articles_figes_une_fois_en_livraison(): void
    {
        $order = $this->makeOrder(status: Order::STATUS_DELIVERING);
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/orders/{$order->id}", ['items' => [['product_id' => $this->riz->id, 'quantity' => 1]]])
            ->assertUnprocessable()->assertJsonValidationErrors('items');
    }

    public function test_assigner_un_livreur_puis_passer_en_livraison(): void
    {
        $order = $this->makeOrder();
        $client = User::factory()->create();
        $livreur = User::factory()->courier()->create();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/orders/{$order->id}/status", ['status' => 'en_livraison'])
            ->assertUnprocessable()->assertJsonValidationErrors('status');

        $this->patchJson("/api/v1/admin/orders/{$order->id}", ['livreur_id' => $client->id])
            ->assertUnprocessable()->assertJsonValidationErrors('livreur_id');

        $this->patchJson("/api/v1/admin/orders/{$order->id}", ['livreur_id' => $livreur->id, 'status' => 'en_livraison'])
            ->assertOk()
            ->assertJsonPath('data.status', 'en_livraison')
            ->assertJsonPath('data.livreur.id', $livreur->id);
    }

    public function test_une_commande_livree_ne_change_plus_de_statut(): void
    {
        $order = $this->makeOrder(status: Order::STATUS_DELIVERED);
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/orders/{$order->id}/status", ['status' => 'annulee'])
            ->assertUnprocessable();
        $this->assertSame(Order::STATUS_DELIVERED, $order->fresh()->status);
    }

    public function test_l_admin_supprime_une_commande_et_ses_articles(): void
    {
        $order = $this->makeOrder();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->deleteJson("/api/v1/admin/orders/{$order->id}")->assertNoContent();
        $this->assertDatabaseMissing('orders', ['id' => $order->id]);
        $this->assertDatabaseMissing('order_items', ['order_id' => $order->id]);
    }
}
