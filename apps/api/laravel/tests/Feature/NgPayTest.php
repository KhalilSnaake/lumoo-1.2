<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\OnlinePayment;
use App\Models\Order;
use App\Models\PaymentMethod;
use Database\Seeders\PaymentMethodSeeder;
use App\Models\Product;
use App\Models\User;
use App\Notifications\AppNotice;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Paiement en ligne NG Pay : lien de paiement, rappel non signé vérifié, commande payée une fois. */
class NgPayTest extends TestCase
{
    use RefreshDatabase;

    private const BASE = 'https://ngpay.test/service';

    private User $client;

    /** État renvoyé par le faux NG Pay à check/status. */
    private array $ngStatus = ['status' => 'KO', 'message' => 'Paiement non effectué', 'response' => null];

    /** Réponse du faux NG Pay à payLink (null : lien généré). */
    private ?array $ngLink = null;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.ngpay.url' => self::BASE,
            'services.ngpay.login' => 'login-test',
            'services.ngpay.password' => 'secret-test',
            'services.ngpay.callback_url' => 'https://api.lumoo.test/api/v1/payments/ngpay/callback',
        ]);
        $this->seed(PaymentMethodSeeder::class);
        // Orange Money passe par NG Pay (réglé « en ligne » dans l'admin).
        PaymentMethod::whereKey('orange_money')->update(['enabled' => true, 'type' => PaymentMethod::TYPE_ONLINE]);

        Http::fake([
            self::BASE.'/ngpay/payLink' => fn () => Http::response($this->ngLink ?? [
                'status' => 'OK',
                'message' => 'Le lien de paiement a été généré avec succès.',
                'response' => ['paymentUrl' => 'https://xtransfert.net/ngpay/#/payment?payref=abc', 'paymentToken' => 'abc'],
            ]),
            self::BASE.'/ngpay/check/status' => fn () => Http::response($this->ngStatus),
        ]);

        $this->client = User::factory()->create();
        Sanctum::actingAs($this->client);
    }

    private function order(?User $owner = null, string $method = 'orange_money', bool $online = true): Order
    {
        $order = new Order([
            'customer_name' => 'Awa Traoré', 'customer_phone' => '+22370112233', 'address' => 'Hamdallaye',
            'city' => 'Bamako', 'payment_method' => $method,
        ]);
        $order->id = Order::newId();
        $order->user_id = ($owner ?? $this->client)->id;
        $order->total_price = 12500;
        $order->status = Order::STATUS_PENDING;
        $order->delivery_code = '4821';
        $order->pay_online = $online;
        $order->save();

        return $order;
    }

    private function paid(): void
    {
        $this->ngStatus = [
            'status' => 'OK',
            'message' => 'Le paiement a déjà été confirmé.',
            'response' => ['modePayment' => 'WAVE', 'etat' => 'VALIDE', 'transaction_id' => '1789149202505'],
        ];
    }

    public function test_le_lien_porte_le_total_calcule_par_le_serveur_et_les_identifiants(): void
    {
        $order = $this->order();

        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay", ['montant' => 1, 'amount' => 1])->assertOk()
            ->assertJsonPath('payment_url', 'https://xtransfert.net/ngpay/#/payment?payref=abc')
            ->assertJsonPath('paid', false);

        $payment = OnlinePayment::sole();
        $this->assertSame(12500, $payment->amount);
        $this->assertStringStartsWith($order->id.'-', $payment->reference);

        Http::assertSent(fn (HttpRequest $r) => str_ends_with($r->url(), '/ngpay/payLink')
            && $r['login'] === 'login-test' && $r['password'] === 'secret-test'
            && $r['orderId'] === $payment->reference && $r['montant'] === 12500
            && $r['callback_url'] === 'https://api.lumoo.test/api/v1/payments/ngpay/callback');
    }

    public function test_un_lien_recent_est_redonne_sans_en_creer_un_autre(): void
    {
        $order = $this->order();

        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertOk();
        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertOk();

        $this->assertSame(1, OnlinePayment::count());
        Http::assertSentCount(2); // un lien + une vérification du lien existant avant de le redonner
    }

    public function test_un_lien_deja_paye_sans_rappel_n_est_pas_redemande(): void
    {
        $order = $this->order();
        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertOk();
        $this->paid();

        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertOk()
            ->assertJsonPath('paid', true)
            ->assertJsonPath('paid_via', 'WAVE')
            ->assertJsonMissingPath('payment_url');
        $this->assertSame(1, OnlinePayment::count());
    }

    public function test_refus_commande_d_un_autre_hors_ligne_ou_ng_pay_non_configure(): void
    {
        $other = $this->order(User::factory()->create());
        $this->postJson("/api/v1/orders/{$other->id}/payment/ngpay")->assertNotFound();

        // Wave payé à la main (pas en ligne) : pas de lien NG Pay.
        $wave = $this->order(null, 'wave', false);
        $this->postJson("/api/v1/orders/{$wave->id}/payment/ngpay")->assertUnprocessable();

        config(['services.ngpay.password' => null]);
        $this->postJson('/api/v1/orders/'.$this->order()->id.'/payment/ngpay')->assertStatus(503);

        Http::assertNothingSent();
    }

    public function test_un_rappel_n_est_cru_qu_apres_verification_aupres_de_ng_pay(): void
    {
        Notification::fake();
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        $order = $this->order();
        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertOk();
        $reference = OnlinePayment::sole()->reference;

        // Faux rappel : NG Pay dit que rien n'est payé.
        $this->postJson('/api/v1/payments/ngpay/callback', ['orderId' => $reference, 'modePayment' => 'WAVE'])
            ->assertOk()->assertExactJson(['status' => 'OK']);
        $this->assertNull($order->fresh()->paid_at);

        // Vrai paiement : la commande est payée, l'admin prévenu une seule fois.
        $this->paid();
        $this->postJson('/api/v1/payments/ngpay/callback', ['orderId' => $reference])->assertOk();
        $this->postJson('/api/v1/payments/ngpay/callback', ['orderId' => $reference])->assertOk();

        $order->refresh();
        $this->assertNotNull($order->paid_at);
        $this->assertSame('WAVE', $order->paid_via);
        $this->assertSame('1789149202505', OnlinePayment::sole()->transaction_id);
        Notification::assertSentToTimes($admin, AppNotice::class, 2); // nouvelle commande + paiement reçu
    }

    public function test_un_rappel_inconnu_ne_dit_rien_et_n_appelle_pas_ng_pay(): void
    {
        $this->postJson('/api/v1/payments/ngpay/callback', ['orderId' => 'LUM-INCONNU'])->assertOk()->assertExactJson(['status' => 'OK']);
        $this->postJson('/api/v1/payments/ngpay/callback', ['orderId' => ['x']])->assertOk();

        Http::assertNothingSent();
    }

    public function test_le_site_voit_le_paiement_meme_sans_rappel(): void
    {
        $order = $this->order();
        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertOk();
        OnlinePayment::query()->update(['last_checked_at' => null]);

        $this->getJson("/api/v1/orders/{$order->id}/payment")->assertOk()->assertJsonPath('paid', false);

        $this->paid();
        OnlinePayment::query()->update(['last_checked_at' => null]);
        $this->getJson("/api/v1/orders/{$order->id}/payment")->assertOk()
            ->assertJsonPath('paid', true)->assertJsonPath('paid_via', 'WAVE');
        $this->getJson("/api/v1/orders/{$order->id}")->assertOk()->assertJsonPath('data.paid_via', 'WAVE');
    }

    public function test_adresse_ip_refusee_message_clair_et_rien_de_paye(): void
    {
        $refused = ['status' => 'KO', 'message' => "Accès refusé. Votre adresse IP n'est pas autorisée à accéder à cette API.", 'response' => null];
        $this->ngLink = $refused;
        $this->ngStatus = $refused;
        $order = $this->order();

        $this->postJson("/api/v1/orders/{$order->id}/payment/ngpay")->assertStatus(503)
            ->assertJsonPath('message', 'Le paiement en ligne ne répond pas. Réessayez dans quelques minutes.');
        $this->assertNull($order->fresh()->paid_at);
    }

    public function test_commande_en_ligne_refusee_si_ng_pay_n_est_pas_configure(): void
    {
        config(['services.ngpay.login' => null]);
        $category = Category::create(['name' => 'Alimentaire']);
        $riz = Product::create(['name' => 'Riz 25kg', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id]);

        $this->postJson('/api/v1/orders', [
            'items' => [['product_id' => $riz->id, 'quantity' => 1]],
            'customer_name' => 'Awa Traoré', 'customer_phone' => '+223 70 11 22 33',
            'address' => 'Hamdallaye ACI 2000', 'city' => 'Bamako', 'payment_method' => 'orange_money',
        ])->assertUnprocessable()->assertJsonValidationErrors('payment_method');
    }

    public function test_commande_orange_money_en_ligne_marquee_a_payer_par_ng_pay(): void
    {
        $category = Category::create(['name' => 'Alimentaire']);
        $riz = Product::create(['name' => 'Riz 25kg', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id]);
        $commande = fn (string $method) => $this->postJson('/api/v1/orders', [
            'items' => [['product_id' => $riz->id, 'quantity' => 1]],
            'customer_name' => 'Awa Traoré', 'customer_phone' => '+223 70 11 22 33',
            'address' => 'Hamdallaye ACI 2000', 'city' => 'Bamako', 'payment_method' => $method,
        ]);

        $commande('orange_money')->assertCreated()->assertJsonPath('data.pay_online', true);
        $commande('livraison')->assertCreated()->assertJsonPath('data.pay_online', false);
        // L'ancien moyen « ngpay » n'existe plus.
        $commande('ngpay')->assertUnprocessable()->assertJsonValidationErrors('payment_method');
    }

    public function test_l_admin_met_le_mobile_money_en_ligne_mais_pas_la_livraison(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => User::ROLE_ADMIN]));

        $this->patchJson('/api/v1/admin/payment-methods/wave', ['type' => 'online'])
            ->assertOk()->assertJsonPath('data.type', 'online');
        $this->patchJson('/api/v1/admin/payment-methods/livraison', ['type' => 'online'])
            ->assertUnprocessable()->assertJsonValidationErrors('type');
        $this->assertSame('cash', PaymentMethod::find('livraison')->type);
    }
}
