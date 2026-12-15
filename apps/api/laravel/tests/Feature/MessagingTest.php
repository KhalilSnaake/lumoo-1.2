<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\DeviceToken;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\User;
use App\Notifications\ContactReply;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Preuves de paiement, statistiques, contact, notifications et jetons push. */
class MessagingTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->admin = User::factory()->admin()->create();

        $method = new PaymentMethod(['label' => 'Wave', 'type' => 'manual', 'sort_order' => 1, 'enabled' => true]);
        $method->id = 'wave';
        $method->save();
    }

    private function makeOrder(?User $owner = null, string $status = Order::STATUS_PENDING, int $total = 6000): Order
    {
        $order = new Order([
            'customer_name' => 'Client', 'customer_phone' => '+22370000000', 'address' => 'Adresse test',
            'city' => 'Bamako', 'payment_method' => 'wave',
        ]);
        $order->id = Order::newId();
        $order->user_id = $owner?->id;
        $order->total_price = $total;
        $order->status = $status;
        $order->delivery_code = '4821';
        $order->save();

        return $order;
    }

    private function pdf(string $name = 'recu.pdf'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
    }

    // ─── Preuves de paiement ────────────────────────────────────────────────────

    public function test_l_admin_depose_lit_et_supprime_une_preuve_de_paiement(): void
    {
        Sanctum::actingAs($this->admin);
        $order = $this->makeOrder();

        $this->post("/api/v1/admin/orders/{$order->id}/payment-proof", ['file' => $this->pdf('../../reçu wave.pdf')], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.has_payment_proof', true)
            ->assertJsonPath('data.payment_proof_file_name', 'reçu wave.pdf')
            ->assertJsonMissingPath('data.payment_proof_path');

        $path = $order->fresh()->payment_proof_path;
        $this->assertStringStartsWith("payment-proofs/{$order->id}/", $path);
        Storage::disk('local')->assertExists($path);

        $url = $this->getJson("/api/v1/admin/orders/{$order->id}/payment-proof")->assertOk()->json('url');
        $this->get($url)->assertOk()->assertHeader('Content-Type', 'application/pdf');

        $this->deleteJson("/api/v1/admin/orders/{$order->id}/payment-proof")
            ->assertOk()->assertJsonPath('data.has_payment_proof', false);
        Storage::disk('local')->assertMissing($path);
        $this->getJson("/api/v1/admin/orders/{$order->id}/payment-proof")->assertNotFound();
    }

    public function test_une_nouvelle_preuve_remplace_l_ancienne_et_part_avec_la_commande(): void
    {
        Sanctum::actingAs($this->admin);
        $order = $this->makeOrder();

        $this->post("/api/v1/admin/orders/{$order->id}/payment-proof", ['file' => $this->pdf()], ['Accept' => 'application/json'])->assertOk();
        $first = $order->fresh()->payment_proof_path;
        $this->post("/api/v1/admin/orders/{$order->id}/payment-proof", ['file' => UploadedFile::fake()->image('capture.png')], ['Accept' => 'application/json'])->assertOk();
        $second = $order->fresh()->payment_proof_path;

        Storage::disk('local')->assertMissing($first);
        Storage::disk('local')->assertExists($second);

        $this->deleteJson("/api/v1/admin/orders/{$order->id}")->assertNoContent();
        Storage::disk('local')->assertMissing($second);
    }

    public function test_une_fausse_preuve_est_refusee_et_seul_l_admin_y_a_acces(): void
    {
        $order = $this->makeOrder();
        $fake = UploadedFile::fake()->createWithContent('preuve.pdf', '<?php echo "pirate"; ?>');

        Sanctum::actingAs($this->admin);
        $this->post("/api/v1/admin/orders/{$order->id}/payment-proof", ['file' => $fake], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');

        Sanctum::actingAs(User::factory()->create());
        $this->post("/api/v1/admin/orders/{$order->id}/payment-proof", ['file' => $this->pdf()], ['Accept' => 'application/json'])
            ->assertForbidden();
        $this->getJson("/api/v1/admin/orders/{$order->id}/payment-proof")->assertForbidden();
    }

    // ─── Statistiques ───────────────────────────────────────────────────────────

    public function test_les_statistiques_portent_sur_toutes_les_commandes(): void
    {
        $this->makeOrder(status: Order::STATUS_PENDING, total: 10000);
        $this->makeOrder(status: Order::STATUS_DELIVERED, total: 5000);
        $this->makeOrder(status: Order::STATUS_CANCELLED, total: 99000);
        $old = $this->makeOrder(status: Order::STATUS_DELIVERED, total: 2000);
        $old->created_at = now()->subDays(3);
        $old->save();

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/admin/stats')
            ->assertOk()
            ->assertJsonPath('data.total_orders', 4)
            ->assertJsonPath('data.total_revenue', 17000)      // annulée exclue
            ->assertJsonPath('data.pending_orders', 1)
            ->assertJsonPath('data.delivered_orders', 2)
            ->assertJsonPath('data.today_orders', 3)
            ->assertJsonPath('data.today_revenue', 15000)
            ->assertJsonPath('data.by_status.annulee', 1)
            ->assertJsonPath('data.by_status.en_livraison', 0);

        Sanctum::actingAs(User::factory()->courier()->create());
        $this->getJson('/api/v1/admin/stats')->assertForbidden();
    }

    public function test_bilan_de_periode_et_filtres_de_la_liste_des_commandes(): void
    {
        $courier = User::factory()->courier()->create();
        $this->makeOrder(status: Order::STATUS_PENDING, total: 5000);
        $this->makeOrder(status: Order::STATUS_CANCELLED, total: 9000);
        $confirmed = $this->makeOrder(status: Order::STATUS_CONFIRMED, total: 4000);
        $delivered = $this->makeOrder(status: Order::STATUS_DELIVERED, total: 3000);
        $delivered->livreur_id = $courier->id;
        $delivered->save();
        $old = $this->makeOrder(status: Order::STATUS_DELIVERED, total: 2000);
        $old->created_at = now()->subDay();
        $old->save();

        $today = now()->toDateString();
        $yesterday = now()->subDay()->toDateString();

        Sanctum::actingAs($this->admin);
        $this->getJson("/api/v1/admin/reports?from=$today&to=$today")
            ->assertOk()
            ->assertJsonPath('data.totals.orders', 4)
            ->assertJsonPath('data.totals.revenue', 12000)      // annulée exclue
            ->assertJsonPath('data.totals.average_basket', 4000)
            ->assertJsonPath('data.totals.cancelled', 1)
            ->assertJsonPath('data.previous.revenue', 2000)
            ->assertJsonPath('data.by_status.livree', 1)
            ->assertJsonCount(1, 'data.by_day')
            ->assertJsonPath('data.couriers.0.delivered', 1)
            ->assertJsonPath('data.waiting.to_confirm', 1)
            ->assertJsonPath('data.waiting.without_courier', 1);
        $this->getJson("/api/v1/admin/reports?from=$yesterday&to=$today")
            ->assertJsonCount(2, 'data.by_day')
            ->assertJsonPath('data.by_day.0.revenue', 2000)
            ->assertJsonPath('data.by_day.1.revenue', 12000);

        $this->getJson("/api/v1/admin/reports?from=$today&to=$yesterday")->assertUnprocessable();
        $this->getJson('/api/v1/admin/reports?from=2020-01-01&to=2024-01-01')->assertUnprocessable();

        $this->getJson("/api/v1/admin/orders?from=$today&to=$today")->assertJsonCount(4, 'data');
        $this->getJson("/api/v1/admin/orders?to=$yesterday")->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/orders?without_livreur=1')
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $confirmed->id);

        Sanctum::actingAs($courier);
        $this->getJson("/api/v1/admin/reports?from=$today&to=$today")->assertForbidden();
    }

    // ─── Contact ────────────────────────────────────────────────────────────────

    public function test_un_visiteur_envoie_un_message_et_les_admins_sont_prevenus(): void
    {
        $this->postJson('/api/v1/contact', [
            'name' => 'Moussa', 'email' => 'moussa@example.com', 'subject' => 'Livraison à Kati',
            'message' => 'Livrez-vous à Kati le dimanche ?',
        ])->assertCreated();

        $this->assertDatabaseHas('contact_messages', ['email' => 'moussa@example.com', 'is_read' => false]);
        $this->assertSame('new_message', $this->admin->notifications()->first()->data['type']);

        $this->postJson('/api/v1/contact', ['name' => 'M', 'email' => 'pas-un-email', 'message' => ''])
            ->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'message']);
    }

    public function test_le_formulaire_de_contact_est_limite_en_frequence(): void
    {
        $payload = ['name' => 'Moussa', 'email' => 'moussa@example.com', 'message' => 'Bonjour Lumoo !'];
        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/v1/contact', $payload)->assertCreated();
        }
        $this->postJson('/api/v1/contact', $payload)->assertTooManyRequests();
    }

    public function test_l_admin_lit_repond_et_supprime_un_message(): void
    {
        Notification::fake();
        $message = ContactMessage::create([
            'name' => 'Moussa', 'email' => 'moussa@example.com', 'subject' => 'Kati', 'message' => 'Livrez-vous à Kati ?',
        ]);

        Sanctum::actingAs($this->admin);
        $this->getJson('/api/v1/admin/messages')->assertOk()->assertJsonPath('data.0.email', 'moussa@example.com');
        $this->patchJson("/api/v1/admin/messages/{$message->id}", ['is_read' => true])
            ->assertOk()->assertJsonPath('data.is_read', true);

        $this->postJson("/api/v1/admin/messages/{$message->id}/reply", ['response' => "Oui, tous les jours.\nBonne journée"])
            ->assertOk()
            ->assertJsonPath('data.response', "Oui, tous les jours.\nBonne journée")
            ->assertJsonPath('data.responded_at', fn ($v) => $v !== null);
        Notification::assertSentOnDemand(ContactReply::class, fn ($n, $channels, $notifiable) => $notifiable->routes['mail'] === 'moussa@example.com');

        $this->deleteJson("/api/v1/admin/messages/{$message->id}")->assertNoContent();
        $this->assertDatabaseMissing('contact_messages', ['id' => $message->id]);

        Sanctum::actingAs(User::factory()->create());
        $this->getJson('/api/v1/admin/messages')->assertForbidden();
    }

    // ─── Notifications ──────────────────────────────────────────────────────────

    public function test_chacun_est_prevenu_aux_etapes_de_la_commande(): void
    {
        $client = User::factory()->create();
        $courier = User::factory()->courier()->create();
        $order = $this->makeOrder($client);

        // Nouvelle commande → admin.
        $this->assertSame('new_order', $this->admin->notifications()->first()->data['type']);

        Sanctum::actingAs($this->admin);
        $this->patchJson("/api/v1/admin/orders/{$order->id}", ['livreur_id' => $courier->id, 'status' => 'en_livraison'])->assertOk();

        Sanctum::actingAs($courier);
        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('data.0.type', 'assignment')
            ->assertJsonPath('data.0.order_id', $order->id)
            ->assertJsonPath('data.0.read', false);

        Sanctum::actingAs($client);
        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.type', 'status_change')
            ->assertJsonPath('data.0.message', "Votre commande {$order->id} est en cours de livraison.");
    }

    public function test_on_ne_touche_qu_a_ses_propres_notifications(): void
    {
        $client = User::factory()->create();
        $other = User::factory()->create();
        $order = $this->makeOrder($client);
        $order->status = Order::STATUS_CONFIRMED;
        $order->save();
        $order->status = Order::STATUS_PREPARING;
        $order->save();
        $ids = $client->notifications()->pluck('id');
        $this->assertCount(2, $ids);

        Sanctum::actingAs($other);
        $this->patchJson("/api/v1/notifications/{$ids[0]}/read")->assertNotFound();
        $this->deleteJson("/api/v1/notifications/{$ids[0]}")->assertNotFound();

        Sanctum::actingAs($client);
        $this->patchJson("/api/v1/notifications/{$ids[0]}/read")->assertNoContent();
        $this->getJson('/api/v1/notifications')->assertJsonPath('meta.unread', 1);
        $this->postJson('/api/v1/notifications/read-all')->assertNoContent();
        $this->getJson('/api/v1/notifications')->assertJsonPath('meta.unread', 0);
        $this->deleteJson("/api/v1/notifications/{$ids[1]}")->assertNoContent();
        $this->getJson('/api/v1/notifications')->assertJsonCount(1, 'data');

        $this->getJson('/api/v1/notifications')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/v1/notifications')->assertUnauthorized();
    }

    public function test_les_preferences_sont_respectees(): void
    {
        $client = User::factory()->create();
        Sanctum::actingAs($client);

        $this->getJson('/api/v1/notifications/preferences')
            ->assertOk()->assertJson(['data' => ['order_updates' => true, 'promotions' => true, 'admin_ops' => true]]);
        $this->putJson('/api/v1/notifications/preferences', ['order_updates' => false])->assertNoContent();
        $this->getJson('/api/v1/notifications/preferences')->assertJsonPath('data.order_updates', false);

        $order = $this->makeOrder($client);
        $order->status = Order::STATUS_CONFIRMED;
        $order->save();
        $this->assertSame(0, $client->notifications()->count());

        $this->putJson('/api/v1/notifications/preferences', ['role' => 'admin', 'blocked' => true])->assertNoContent();
        $this->assertSame('client', $client->fresh()->role);
    }

    // ─── Jetons push ────────────────────────────────────────────────────────────

    public function test_un_appareil_s_enregistre_puis_est_rattache_au_compte(): void
    {
        $token = 'ExponentPushToken[abc123XYZ]';
        $this->postJson('/api/v1/devices', ['token' => $token, 'device_id' => 'dev-1', 'platform' => 'android'])->assertNoContent();
        $this->assertNull(DeviceToken::where('token', $token)->value('user_id'));

        $client = User::factory()->create();
        Sanctum::actingAs($client);
        $this->postJson('/api/v1/devices', ['token' => $token, 'device_id' => 'dev-1', 'platform' => 'android'])->assertNoContent();
        $this->assertSame(1, DeviceToken::count());
        $this->assertSame($client->id, DeviceToken::where('token', $token)->value('user_id'));

        $this->postJson('/api/v1/devices', ['token' => 'nimporte-quoi', 'device_id' => 'dev-1', 'platform' => 'windows'])
            ->assertUnprocessable()->assertJsonValidationErrors(['token', 'platform']);
    }
}
