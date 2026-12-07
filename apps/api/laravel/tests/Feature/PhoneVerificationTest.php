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

/** Envoi du code WhatsApp (limites anti-abus) et réglage PHONE_VERIFICATION_REQUIRED. */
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

    private function send(string $phone = '70112233', string $ip = '10.0.0.1'): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/v1/phone/send-code', ['phone' => $phone], ['REMOTE_ADDR' => $ip]);
    }

    public function test_les_routes_sans_compte_sont_retirees(): void
    {
        // /phone/status révélait si un numéro était vérifié ; /phone/verify ne servait qu'à la commande
        // sans compte, supprimée (commander exige une connexion).
        $this->postJson('/api/v1/phone/status', ['phone' => '70112233'])->assertNotFound();
        $this->postJson('/api/v1/phone/verify', ['phone' => '70112233', 'code' => '123456'])->assertNotFound();
        $this->assertFalse(\Illuminate\Support\Facades\Schema::hasColumn('phone_verifications', 'verified_at'));
    }

    public function test_un_code_recent_n_est_pas_remplace(): void
    {
        $this->send()->assertNoContent();
        $first = $this->sentCode;

        // Deuxième demande dans la minute : même réponse, aucun nouvel envoi, le premier code reste bon.
        $this->send('+223 70 11 22 33', '10.0.0.2')->assertNoContent();
        $this->assertSame(1, $this->sendCount);

        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $first, 'device_name' => 'a'])->assertOk();
    }

    public function test_un_code_brule_ne_permet_pas_d_en_redemander_un_avant_une_minute(): void
    {
        $this->send()->assertNoContent();
        $wrong = $this->sentCode === '000000' ? '111111' : '000000';

        // 5 essais faux, puis le 6ᵉ efface le code (code_hash à null).
        foreach (range(1, 6) as $i) {
            $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $wrong], ['REMOTE_ADDR' => "10.3.0.$i"]);
        }
        $this->assertNull(PhoneVerification::first()->code_hash);

        // Avant : code « brûlé » = plus de code récent → nouvel envoi immédiat (règle des 60 s contournée).
        $this->send()->assertNoContent();
        $this->assertSame(1, $this->sendCount);

        $this->travel(61)->seconds();
        $this->send()->assertNoContent();
        $this->assertSame(2, $this->sendCount);
    }

    public function test_apres_une_minute_un_nouveau_code_remplace_l_ancien(): void
    {
        $this->send();
        $first = $this->sentCode;

        $this->travel(61)->seconds();
        $this->send()->assertNoContent();
        $this->assertSame(2, $this->sendCount);

        if ($first !== $this->sentCode) {
            $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $first])
                ->assertUnprocessable()->assertJsonValidationErrors('code');
        }
        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $this->sentCode, 'device_name' => 'a'])->assertOk();
    }

    public function test_limite_par_couple_numero_ip_sans_bloquer_le_titulaire(): void
    {
        // Un tiers demande 5 codes pour ce numéro depuis son adresse…
        foreach (range(1, 5) as $i) {
            $this->send(ip: '10.0.0.66')->assertNoContent();
            $this->travel(61)->seconds();
        }
        $this->send(ip: '10.0.0.66')->assertStatus(429)
            ->assertJsonPath('message', fn (string $m) => str_starts_with($m, 'Trop de codes demandés pour ce numéro. Réessayez dans '));
        $this->assertSame(5, $this->sendCount);

        // … le titulaire, depuis une autre adresse, reçoit toujours son code.
        $this->send(ip: '10.0.0.7')->assertNoContent();
        $this->assertSame(6, $this->sendCount);
    }

    public function test_plafond_quotidien_par_numero_toutes_adresses(): void
    {
        foreach (range(1, 10) as $i) {
            $this->send(ip: "10.0.1.$i")->assertNoContent();
            $this->travel(61)->seconds();
        }

        $this->send(ip: '10.0.1.99')->assertStatus(429);
        $this->assertSame(10, $this->sendCount);

        // Un autre numéro n'est pas touché.
        $this->send('76000000', '10.0.1.99')->assertNoContent();

        $this->travel(1)->days();
        $this->send(ip: '10.0.1.99')->assertNoContent();
    }

    public function test_limite_par_ip_large_pour_le_nat_des_operateurs(): void
    {
        // 30 clients différents derrière la même adresse IP d'opérateur : tous reçoivent leur code.
        foreach (range(10, 39) as $i) {
            $this->send("700000$i", '10.9.9.9')->assertNoContent();
            if ($i % 9 === 0) {
                $this->travel(61)->seconds(); // moins de 10 par minute
            }
        }
        $this->assertSame(30, $this->sendCount);

        // Au-delà de 30 par heure : message en français, pas « Too Many Attempts. ».
        $this->send('70000099', '10.9.9.9')->assertStatus(429)
            ->assertJsonPath('message', fn (string $m) => str_starts_with($m, 'Trop de demandes. Réessayez dans '));
    }

    public function test_le_code_n_est_jamais_renvoye_ni_ecrit_en_clair(): void
    {
        $this->send()->assertNoContent()->assertContent('');
        $this->assertDatabaseMissing('phone_verifications', ['code_hash' => $this->sentCode]);
    }

    public function test_un_code_expire_est_refuse(): void
    {
        $this->send();
        $this->travel(11)->minutes();

        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $this->sentCode])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
    }

    public function test_un_numero_non_malien_est_refuse(): void
    {
        $this->send('12345')->assertUnprocessable()->assertJsonValidationErrors('phone');
        $this->assertSame(0, $this->sendCount);
    }

    public function test_reglage_actif_le_numero_de_la_commande_doit_etre_le_numero_verifie_du_compte(): void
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

        // Réglage désactivé : un client connecté commande sans numéro vérifié.
        config(['lumoo.phone.required' => false]);
        $user = User::factory()->create(['phone' => '+22370112233']);
        Sanctum::actingAs($user);
        $this->postJson('/api/v1/orders', $order)->assertCreated();

        config(['lumoo.phone.required' => true]);
        $this->getJson('/api/v1/phone/requirements')->assertOk()->assertJson(['required' => true]);
        $this->postJson('/api/v1/orders', $order)->assertUnprocessable()->assertJsonValidationErrors('customer_phone');

        // Le numéro du compte est prouvé par code (profil) : la commande passe.
        $this->send();
        $this->postJson('/api/v1/auth/me/phone', ['phone' => '70112233', 'code' => $this->sentCode, 'device_name' => 'a'])->assertOk();
        $this->postJson('/api/v1/orders', $order)->assertCreated();

        // Un autre numéro que celui du compte reste refusé.
        $this->postJson('/api/v1/orders', [...$order, 'customer_phone' => '76 00 00 00'])
            ->assertUnprocessable()->assertJsonValidationErrors('customer_phone');
        $this->assertSame(0, PhoneVerification::whereNotNull('code_hash')->count());
    }
}
