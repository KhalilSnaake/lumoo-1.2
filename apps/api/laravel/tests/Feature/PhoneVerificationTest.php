<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\PaymentMethod;
use App\Models\PhoneVerification;
use App\Models\Product;
use App\Models\User;
use App\Support\PhoneCode\CodeSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PhoneVerificationTest extends TestCase
{
    use RefreshDatabase;

    /** Dernier code « envoyé », lu par les tests à la place de WhatsApp. */
    private ?string $sentCode = null;
    private int $sendCount = 0;

    protected function setUp(): void
    {
        parent::setUp();

        $this->app->instance(CodeSender::class, new class($this) implements CodeSender {
            public function __construct(private PhoneVerificationTest $test) {}

            public function send(string $phone, string $code): void
            {
                $this->test->capture($code);
            }
        });
    }

    public function capture(string $code): void
    {
        $this->sentCode = $code;
        $this->sendCount++;
    }

    public function test_un_code_valide_verifie_le_numero_et_ne_sert_qu_une_fois(): void
    {
        // La route /phone/status a été retirée : elle révélait sans connexion si un numéro était vérifié.
        $this->postJson('/api/v1/phone/status', ['phone' => '70112233'])->assertNotFound();

        $this->postJson('/api/v1/phone/send-code', ['phone' => '70 11 22 33'])->assertNoContent();
        $this->assertMatchesRegularExpression('/^\d{6}$/', $this->sentCode);

        $this->postJson('/api/v1/phone/verify', ['phone' => '+223 70 11 22 33', 'code' => $this->sentCode])
            ->assertOk()->assertJson(['verified' => true]);
        $this->assertTrue(PhoneVerification::isVerified('+22370112233'));

        $this->postJson('/api/v1/phone/verify', ['phone' => '70112233', 'code' => $this->sentCode])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
    }

    public function test_un_mauvais_code_est_refuse_puis_bloque_apres_cinq_essais(): void
    {
        $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233']);
        $wrong = $this->sentCode === '000000' ? '111111' : '000000';

        $this->postJson('/api/v1/phone/verify', ['phone' => '70112233', 'code' => $wrong])
            ->assertOk()->assertJson(['verified' => false, 'attempts_left' => 4]);

        foreach (range(1, 4) as $i) {
            $this->postJson('/api/v1/phone/verify', ['phone' => '70112233', 'code' => $wrong])->assertOk();
        }

        // Le bon code ne marche plus après 5 échecs : il faut en redemander un.
        $this->postJson('/api/v1/phone/verify', ['phone' => '70112233', 'code' => $this->sentCode])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
        $this->assertFalse(PhoneVerification::isVerified('+22370112233'));
    }

    public function test_un_code_expire_est_refuse(): void
    {
        $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233']);

        $this->travel(11)->minutes();

        $this->postJson('/api/v1/phone/verify', ['phone' => '70112233', 'code' => $this->sentCode])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
    }

    public function test_trois_codes_par_heure_et_par_numero(): void
    {
        foreach (range(1, 3) as $i) {
            $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233'], ['REMOTE_ADDR' => "10.0.0.$i"])->assertNoContent();
        }

        $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233'], ['REMOTE_ADDR' => '10.0.0.9'])
            ->assertStatus(429);
        $this->assertSame(3, $this->sendCount);
    }

    public function test_un_numero_non_malien_est_refuse(): void
    {
        $this->postJson('/api/v1/phone/send-code', ['phone' => '12345'])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');
        $this->assertSame(0, $this->sendCount);
    }

    public function test_la_commande_exige_un_numero_verifie_seulement_si_le_reglage_est_actif(): void
    {
        $category = Category::create(['name' => 'Alimentaire']);
        $product = Product::create(['name' => 'Riz', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id]);
        $method = new PaymentMethod(['label' => 'wave', 'type' => 'manual', 'sort_order' => 1, 'enabled' => true]);
        $method->id = 'wave';
        $method->save();

        $order = [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'customer_name' => 'Awa Traoré',
            'customer_phone' => '+223 70 11 22 33',
            'address' => 'Hamdallaye ACI 2000',
            'city' => 'Bamako',
            'payment_method' => 'wave',
        ];

        // Client connecté, réglage désactivé : la commande passe sans vérification.
        config(['lumoo.phone.required' => false]);
        Sanctum::actingAs(User::factory()->create());
        $this->postJson('/api/v1/orders', $order)->assertCreated();

        config(['lumoo.phone.required' => true]);
        $this->getJson('/api/v1/phone/requirements')->assertOk()->assertJson(['required' => true]);
        $this->postJson('/api/v1/orders', $order)->assertUnprocessable()->assertJsonValidationErrors('customer_phone');

        PhoneVerification::create(['phone' => '+22370112233', 'verified_at' => now()]);
        $this->postJson('/api/v1/orders', $order)->assertCreated();

        // La vérification expire au bout de 90 jours.
        $this->travel(91)->days();
        $this->postJson('/api/v1/orders', $order)->assertUnprocessable();
    }
}
