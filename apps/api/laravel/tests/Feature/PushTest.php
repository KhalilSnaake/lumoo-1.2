<?php

namespace Tests\Feature;

use App\Jobs\CheckExpoPushReceipts;
use App\Jobs\SendExpoPush;
use App\Models\DeviceToken;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

/** Envoi des notifications push via Expo (file d'attente « sync » dans les tests). */
class PushTest extends TestCase
{
    use RefreshDatabase;

    private const SEND = 'https://exp.host/--/api/v2/push/send';
    private const RECEIPTS = 'https://exp.host/--/api/v2/push/getReceipts';

    protected function setUp(): void
    {
        parent::setUp();
        $method = new PaymentMethod(['label' => 'Wave', 'type' => 'manual', 'sort_order' => 1, 'enabled' => true]);
        $method->id = 'wave';
        $method->save();
    }

    private function device(?User $user, string $token, string $deviceId = 'dev-1'): DeviceToken
    {
        $device = new DeviceToken(['token' => $token, 'device_id' => $deviceId, 'platform' => 'android']);
        $device->user_id = $user?->id;
        $device->save();

        return $device;
    }

    private function makeOrder(?User $owner = null, ?string $deviceId = null): Order
    {
        $order = new Order([
            'customer_name' => 'Client', 'customer_phone' => '+22370000000', 'address' => 'Adresse test',
            'city' => 'Bamako', 'payment_method' => 'wave', 'device_id' => $deviceId,
        ]);
        $order->id = Order::newId();
        $order->user_id = $owner?->id;
        $order->total_price = 6000;
        $order->status = Order::STATUS_PENDING;
        $order->delivery_code = '4821';
        $order->save();

        return $order;
    }

    /** Réponse d'Expo : un ticket « ok » par message envoyé. */
    private function fakeExpo(?array $tickets = null, array $receipts = []): void
    {
        Http::fake([
            self::SEND => fn (Request $r) => Http::response(['data' => $tickets ?? array_map(
                fn ($i) => ['status' => 'ok', 'id' => "ticket-$i"], array_keys($r->data()),
            )]),
            self::RECEIPTS => Http::response(['data' => $receipts]),
        ]);
    }

    private function sentMessages(): array
    {
        return Http::recorded(fn (Request $r) => $r->url() === self::SEND)
            ->flatMap(fn ($pair) => json_decode($pair[0]->body(), true))->all(); // tel que reçu par Expo
    }

    public function test_le_client_recoit_le_changement_de_statut_sur_ses_telephones(): void
    {
        $this->fakeExpo();
        $client = User::factory()->create();
        $this->device($client, 'ExponentPushToken[phone-a]', 'dev-a');
        $this->device($client, 'ExponentPushToken[phone-b]', 'dev-b');
        $this->device(User::factory()->create(), 'ExponentPushToken[quelqu-un-d-autre]', 'dev-c');
        $order = $this->makeOrder($client);

        $order->status = Order::STATUS_CONFIRMED;
        $order->save();

        $messages = $this->sentMessages();
        $this->assertEqualsCanonicalizing(
            ['ExponentPushToken[phone-a]', 'ExponentPushToken[phone-b]'],
            array_column($messages, 'to'),
        );
        $this->assertSame('Suivi de votre commande', $messages[0]['title']);
        $this->assertSame("Votre commande {$order->id} est confirmée.", $messages[0]['body']);
        $this->assertSame(['type' => 'status_change', 'orderId' => $order->id], $messages[0]['data']);
        $this->assertSame('lumoo', $messages[0]['channelId']);
        $this->assertSame('lumoo_notif.wav', $messages[0]['sound']);
    }

    public function test_le_livreur_et_les_admins_recoivent_aussi_leur_push(): void
    {
        $this->fakeExpo();
        $admin = User::factory()->admin()->create();
        $courier = User::factory()->courier()->create();
        $this->device($admin, 'ExponentPushToken[admin]', 'dev-admin');
        $this->device($courier, 'ExponentPushToken[livreur]', 'dev-livreur');

        $order = $this->makeOrder(); // nouvelle commande → admin
        Sanctum::actingAs($admin);
        $this->patchJson("/api/v1/admin/orders/{$order->id}", ['livreur_id' => $courier->id])->assertOk();

        $byToken = collect($this->sentMessages())->keyBy('to');
        $this->assertSame('new_order', $byToken['ExponentPushToken[admin]']['data']['type']);
        $this->assertSame('assignment', $byToken['ExponentPushToken[livreur]']['data']['type']);
    }

    public function test_l_invite_recoit_le_push_sur_le_telephone_qui_a_commande(): void
    {
        $this->fakeExpo();
        $this->device(null, 'ExponentPushToken[invite]', 'dev-invite');
        $this->device(null, 'ExponentPushToken[autre]', 'dev-autre');
        $order = $this->makeOrder(deviceId: 'dev-invite');

        $order->status = Order::STATUS_DELIVERING;
        $order->livreur_id = User::factory()->courier()->create()->id;
        $order->save();

        $messages = collect($this->sentMessages())->where('data.type', 'status_change')->values();
        $this->assertSame(['ExponentPushToken[invite]'], $messages->pluck('to')->all());
        // Rien de personnel dans un push d'invité.
        $this->assertSame("Votre commande {$order->id} est en cours de livraison.", $messages[0]['body']);
    }

    public function test_pas_de_push_sans_telephone_ni_si_le_client_l_a_desactive(): void
    {
        $this->fakeExpo();
        $sansTelephone = User::factory()->create();
        $order = $this->makeOrder($sansTelephone);
        $order->status = Order::STATUS_CONFIRMED;
        $order->save();

        $desactive = User::factory()->create();
        $desactive->notify_order_updates = false;
        $desactive->save();
        $this->device($desactive, 'ExponentPushToken[silence]');
        $order = $this->makeOrder($desactive);
        $order->status = Order::STATUS_CONFIRMED;
        $order->save();

        Http::assertNothingSent();
    }

    public function test_un_telephone_desinstalle_est_oublie(): void
    {
        $client = User::factory()->create();
        $this->device($client, 'ExponentPushToken[ok]', 'dev-a');
        $this->device($client, 'ExponentPushToken[desinstalle]', 'dev-b');
        $this->device($client, 'ExponentPushToken[plus-tard]', 'dev-c');
        // Les jetons sont lus dans l'ordre d'insertion : ok, desinstalle, plus-tard.
        Http::fake([
            self::SEND => Http::response(['data' => [
                ['status' => 'ok', 'id' => 't-ok'],
                ['status' => 'error', 'message' => 'not registered', 'details' => ['error' => 'DeviceNotRegistered']],
                ['status' => 'ok', 'id' => 't-plus-tard'],
            ]]),
            self::RECEIPTS => Http::response(['data' => [
                't-ok' => ['status' => 'ok'],
                't-plus-tard' => ['status' => 'error', 'details' => ['error' => 'DeviceNotRegistered']],
            ]]),
        ]);

        $order = $this->makeOrder($client);
        $order->status = Order::STATUS_CONFIRMED;
        $order->save();

        $this->assertSame(['ExponentPushToken[ok]'], DeviceToken::pluck('token')->all());
        Http::assertSent(fn (Request $r) => $r->url() === self::RECEIPTS && $r['ids'] === ['t-ok', 't-plus-tard']);
    }

    public function test_les_envois_passent_par_la_file_d_attente_par_paquets_de_100(): void
    {
        Queue::fake();
        $admin = User::factory()->admin()->create();
        foreach (range(1, 150) as $i) {
            $this->device($admin, "ExponentPushToken[t$i]", "dev-$i");
        }

        $this->makeOrder();

        Queue::assertPushed(SendExpoPush::class, 2);
        Queue::assertPushed(SendExpoPush::class, fn (SendExpoPush $job) => count($job->tokens) === 100);
        Queue::assertPushed(SendExpoPush::class, fn (SendExpoPush $job) => count($job->tokens) === 50);
    }

    public function test_une_panne_d_expo_fait_reessayer_l_envoi(): void
    {
        Http::fake([self::SEND => Http::response('Service Unavailable', 503)]);

        $this->expectException(RuntimeException::class);
        (new SendExpoPush(['ExponentPushToken[x]'], 'Titre', 'Texte'))->handle();
    }

    public function test_les_accuses_sont_relus_15_minutes_plus_tard(): void
    {
        Queue::fake([CheckExpoPushReceipts::class]);
        Http::fake([self::SEND => Http::response(['data' => [['status' => 'ok', 'id' => 't-1']]])]);

        (new SendExpoPush(['ExponentPushToken[x]'], 'Titre', 'Texte'))->handle();

        Queue::assertPushed(CheckExpoPushReceipts::class, fn ($job) => $job->receipts === ['t-1' => 'ExponentPushToken[x]']
            && $job->delay !== null);
    }

    public function test_le_jeton_d_acces_expo_est_envoye_s_il_est_configure(): void
    {
        config(['services.expo.access_token' => 'secret-expo']);
        Http::fake([self::SEND => Http::response(['data' => [['status' => 'error', 'details' => ['error' => 'MessageTooBig']]]])]);

        (new SendExpoPush(['ExponentPushToken[x]'], 'Titre', 'Texte'))->handle();

        Http::assertSent(fn (Request $r) => $r->hasHeader('Authorization', 'Bearer secret-expo'));
    }
}
