<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\DeviceToken;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\PhoneVerification;
use App\Notifications\ConfirmEmailLink;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use App\Models\Product;
use App\Models\User;
use App\Support\PhoneCode\CodeSender;
use App\Support\PhoneNumber;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Comptes liés au numéro : connexion par code WhatsApp, numéro + mot de passe, commande sans compte. */
class PhoneAccountTest extends TestCase
{
    use RefreshDatabase;

    private const PHONE = '+22370112233';

    /** Dernier code « envoyé », lu par les tests à la place de WhatsApp. */
    private ?string $sentCode = null;

    protected function setUp(): void
    {
        parent::setUp();

        $this->app->instance(CodeSender::class, new class($this) implements CodeSender {
            public function __construct(private PhoneAccountTest $test) {}

            public function send(string $phone, string $code): void
            {
                $this->test->capture($code);
            }
        });
    }

    public function capture(string $code): void
    {
        $this->sentCode = $code;
    }

    private function code(string $phone = '70112233'): string
    {
        // Les limites d'envoi (code récent, plafond par numéro) ne sont pas l'objet de ces tests.
        RateLimiter::clear('phone-send-day:'.PhoneNumber::normalize($phone));
        PhoneVerification::query()->update(['code_sent_at' => null]);
        $this->postJson('/api/v1/phone/send-code', ['phone' => $phone], ['REMOTE_ADDR' => '10.1.0.'.random_int(1, 250)])->assertNoContent();

        return $this->sentCode;
    }

    private function phoneLogin(array $extra = [], string $phone = '70 11 22 33'): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/v1/auth/phone/login', [
            'phone' => $phone, 'code' => $this->code($phone), 'device_name' => 'android', ...$extra,
        ]);
    }

    private function verifiedPhoneUser(array $attributes = []): User
    {
        $user = User::factory()->create(['phone' => self::PHONE, ...$attributes]);
        $user->phone_verified_at = now();
        $user->save();

        return $user;
    }

    // ─── Connexion par code ──────────────────────────────────────────────────────

    public function test_le_code_cree_un_compte_client_sans_email_ni_mot_de_passe(): void
    {
        $response = $this->phoneLogin(['name' => 'Awa Traoré'])->assertOk()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.email', null)
            ->assertJsonPath('user.phone', self::PHONE)
            ->assertJsonPath('user.phone_verified', true)
            ->assertJsonPath('user.has_password', false)
            ->assertJsonPath('user.name', 'Awa Traoré')
            ->assertJsonMissingPath('user.code');

        $this->withToken($response->json('token'))->getJson('/api/v1/auth/me')->assertOk()->assertJsonPath('data.phone', self::PHONE);
        $this->assertSame(1, User::count());

        // Le code ne sert qu'une fois.
        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $this->sentCode])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
    }

    public function test_un_numero_d_un_autre_pays_se_connecte_avec_son_indicatif(): void
    {
        $id = $this->phoneLogin([], '+33 6 12 34 56 78')->assertOk()
            ->assertJsonPath('user.phone', '+33612345678')
            ->json('user.id');

        // Écrit avec « 00 » au lieu de « + » : même compte.
        $this->assertSame($id, $this->phoneLogin([], '0033612345678')->assertOk()->json('user.id'));
        $this->assertSame(1, User::count());
    }

    public function test_numeros_refuses_ou_normalises(): void
    {
        $this->assertSame('+22370112233', PhoneNumber::normalize('70 11 22 33'));
        $this->assertSame('+22370112233', PhoneNumber::normalize('0022370112233'));
        $this->assertSame('+221771234567', PhoneNumber::normalize('+221 77 123 45 67'));
        $this->assertNull(PhoneNumber::normalize('+223 7011223'), 'Mali : 8 chiffres exactement');
        $this->assertNull(PhoneNumber::normalize('612345678'), 'sans indicatif, seul le Mali est accepté');
        $this->assertNull(PhoneNumber::normalize('+0612345678'));
        $this->assertNull(PhoneNumber::normalize('+1234567'), 'trop court');
        $this->assertSame('+33… •• 56 78', PhoneNumber::mask('+33612345678'));
        $this->assertSame('+223 •• •• 22 33', PhoneNumber::mask('+22370112233'));

        $this->postJson('/api/v1/phone/send-code', ['phone' => '+223 7011223'])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');
    }

    public function test_le_code_retrouve_le_meme_compte_a_la_connexion_suivante(): void
    {
        $first = $this->phoneLogin()->json('user.id');
        $second = $this->phoneLogin([], '+223 70 11 22 33')->assertOk()->json('user.id');

        $this->assertSame($first, $second);
        $this->assertSame(1, User::count());
    }

    public function test_connexion_web_par_code_ouvre_une_session(): void
    {
        $this->withHeader('Origin', 'http://localhost:5173')
            ->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $this->code()])
            ->assertOk()->assertJsonMissingPath('token');

        $this->getJson('/api/v1/auth/me')->assertSuccessful()->assertJsonPath('data.phone', self::PHONE);
    }

    public function test_un_mauvais_code_ne_connecte_pas_et_compte_les_essais(): void
    {
        $code = $this->code();
        $wrong = $code === '000000' ? '111111' : '000000';

        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $wrong])
            ->assertUnprocessable()->assertJsonValidationErrors('code')->assertJsonPath('attempts_left', 4);

        foreach (range(1, 4) as $i) {
            $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $wrong])->assertUnprocessable();
        }

        // Après 5 échecs, même le bon code est refusé…
        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $code])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
        $this->assertSame(0, User::count());

        // … et il est bien effacé en base (avant, l'effacement était annulé par le rollback de la
        // transaction, car l'erreur était levée dedans).
        $record = PhoneVerification::where('phone', self::PHONE)->first();
        $this->assertNull($record->code_hash);
        $this->assertNull($record->code_expires_at);
    }

    public function test_un_code_refuse_ensuite_ne_rend_rien_verifie(): void
    {
        // Admin : le code est juste, mais la connexion par code lui est refusée (403).
        $admin = $this->verifiedPhoneUser();
        $admin->role = User::ROLE_ADMIN;
        $admin->save();
        $this->phoneLogin()->assertForbidden();

        // Rien ne reste « vérifié » qui permettrait de commander sans compte.
        $this->setUpCatalog();
        $this->postJson('/api/v1/orders', $this->orderPayload())->assertUnauthorized();
        $this->assertSame(0, Order::count());
    }

    public function test_un_compte_dont_le_numero_n_est_pas_verifie_n_est_jamais_ouvert_par_code(): void
    {
        // Quelqu'un a saisi ce numéro (le sien, ou celui d'un autre) sans jamais le prouver.
        $victim = User::factory()->create(['phone' => '+223 70 11 22 33']);
        $victimNormalized = User::factory()->create(['phone' => self::PHONE]);

        $response = $this->phoneLogin()->assertOk();

        $this->assertNotContains($response->json('user.id'), [$victim->id, $victimNormalized->id]);
        $this->assertSame(3, User::count());
        $this->assertNull($victimNormalized->fresh()->phone_verified_at);
    }

    public function test_un_compte_bloque_reste_bloque(): void
    {
        $this->verifiedPhoneUser(['email' => null])->forceFill(['blocked' => true])->save();

        $this->phoneLogin()->assertStatus(423)->assertJsonMissingPath('token');
    }

    public function test_un_compte_bloque_ne_commande_ni_connecte_ni_sans_connexion(): void
    {
        $this->setUpCatalog();
        $token = $this->phoneLogin()->json('token');
        User::where('phone', self::PHONE)->first()->forceFill(['blocked' => true])->save();

        // Avec son ancien jeton : 423 (et le jeton est révoqué).
        $this->withToken($token)->postJson('/api/v1/orders', $this->orderPayload())->assertStatus(423);

        // Sans connexion, après le bon code (ancienne voie « invité ») : le code ne le connecte pas, et
        // la commande sans session est refusée.
        $this->app['auth']->forgetGuards();
        $this->phoneLogin()->assertStatus(423);
        $this->withHeaders(['Authorization' => ''])->postJson('/api/v1/orders', $this->orderPayload())->assertUnauthorized();
        $this->assertSame(0, Order::count());
    }

    public function test_la_connexion_par_code_est_refusee_aux_admins_et_livreurs(): void
    {
        $admin = $this->verifiedPhoneUser();
        $admin->role = User::ROLE_ADMIN;
        $admin->save();

        $this->phoneLogin()->assertForbidden()->assertJsonMissingPath('token');
        $this->assertSame(0, $admin->tokens()->count());

        $admin->role = User::ROLE_COURIER;
        $admin->save();
        $this->phoneLogin()->assertForbidden();
    }

    public function test_le_code_n_est_jamais_renvoye_ni_ecrit_en_clair(): void
    {
        $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233'])->assertNoContent();

        $this->assertDatabaseMissing('phone_verifications', ['code_hash' => $this->sentCode]);
    }

    // ─── Identifiant + mot de passe ──────────────────────────────────────────────

    public function test_connexion_par_numero_verifie_et_mot_de_passe(): void
    {
        $user = $this->verifiedPhoneUser(['password' => 'Motdepasse1']);

        foreach (['70 11 22 33', '+22370112233', '22370112233'] as $login) {
            $this->postJson('/api/v1/auth/login', ['login' => $login, 'password' => 'Motdepasse1', 'device_name' => 'android'])
                ->assertOk()->assertJsonPath('user.id', $user->id);
        }

        // Le champ « login » accepte aussi l'e-mail ; l'ancien champ « email » marche toujours.
        $this->postJson('/api/v1/auth/login', ['login' => strtoupper($user->email), 'password' => 'Motdepasse1', 'device_name' => 'a'])
            ->assertOk()->assertJsonPath('user.id', $user->id);
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Motdepasse1', 'device_name' => 'a'])
            ->assertOk()->assertJsonPath('user.id', $user->id);
    }

    public function test_numero_non_verifie_meme_echec_que_mauvais_mot_de_passe(): void
    {
        User::factory()->create(['phone' => self::PHONE, 'password' => 'Motdepasse1']);
        $verified = User::factory()->create(['phone' => '+22370998877', 'password' => 'Motdepasse1']);
        $verified->phone_verified_at = now();
        $verified->save();

        $unverified = $this->postJson('/api/v1/auth/login', ['login' => '70112233', 'password' => 'Motdepasse1']);
        $wrongPassword = $this->postJson('/api/v1/auth/login', ['login' => '70998877', 'password' => 'Faux12345']);
        $unknown = $this->postJson('/api/v1/auth/login', ['login' => '70445566', 'password' => 'Faux12345']);

        $unverified->assertUnprocessable()->assertJsonValidationErrors('login');
        $this->assertSame($wrongPassword->json('errors.login'), $unverified->json('errors.login'));
        $this->assertSame($unknown->json('errors.login'), $unverified->json('errors.login'));
    }

    public function test_numero_inconnu_calcule_quand_meme_un_hachage(): void
    {
        Hash::shouldReceive('make')->once()->andReturn('hachage-factice');
        Hash::shouldReceive('check')->once()->with('Faux12345', 'hachage-factice')->andReturnFalse();

        $this->postJson('/api/v1/auth/login', ['login' => '70112233', 'password' => 'Faux12345'])->assertUnprocessable();
    }

    public function test_compte_cree_par_code_n_a_pas_de_mot_de_passe_utilisable(): void
    {
        $this->phoneLogin();
        $user = User::first();

        $this->assertFalse(Hash::check('', $user->password));
        $this->postJson('/api/v1/auth/login', ['login' => '70112233', 'password' => 'Client Lumoo'])->assertUnprocessable();
    }

    public function test_limite_de_connexion_par_numero_normalise(): void
    {
        foreach (['70112233', '70 11 22 33', '+22370112233', '22370112233', '+223 70 11 22 33'] as $login) {
            $this->postJson('/api/v1/auth/login', ['login' => $login, 'password' => 'Faux12345'])->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/login', ['login' => '70-11-22-33', 'password' => 'Faux12345'])->assertStatus(429)
            ->assertJsonPath('message', 'Trop de demandes. Réessayez dans 1 min.');
    }

    public function test_limite_de_connexion_par_identifiant_toutes_ip_confondues(): void
    {
        // Attaque répartie : 10 essais depuis 10 adresses différentes en moins de 15 minutes.
        foreach (range(1, 10) as $i) {
            $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => "10.2.0.$i"])
                ->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/login', ['login' => 'AWA@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => '10.2.0.99'])
            ->assertStatus(429)->assertJsonPath('message', fn (string $m) => str_starts_with($m, 'Trop de tentatives de connexion pour cet identifiant. Réessayez dans '));

        // Un autre identifiant depuis la même adresse n'est pas touché.
        $this->postJson('/api/v1/auth/login', ['login' => 'moussa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => '10.2.0.99'])
            ->assertUnprocessable();

        $this->travel(16)->minutes();
        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => '10.2.0.99'])
            ->assertUnprocessable();
    }

    // ─── Profil : e-mail, mot de passe, numéro ───────────────────────────────────

    public function test_compte_par_code_ajoute_un_email_et_definit_un_mot_de_passe(): void
    {
        Notification::fake();
        $token = $this->phoneLogin()->json('token');

        $this->addAndConfirmEmail($token, 'Awa@Example.com');
        $this->assertSame('awa@example.com', User::where('phone', self::PHONE)->value('email'));
        // L'e-mail ne se change pas ensuite par cette route.
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'autre@example.com'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->withToken($token)->putJson('/api/v1/auth/password', ['password' => 'Motdepasse1', 'password_confirmation' => 'Motdepasse1'])
            ->assertNoContent();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertJsonPath('data.has_password', true);

        // Désormais le mot de passe actuel est exigé.
        $this->withToken($token)->putJson('/api/v1/auth/password', ['password' => 'Motdepasse2', 'password_confirmation' => 'Motdepasse2'])
            ->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->postJson('/api/v1/auth/login', ['login' => '70112233', 'password' => 'Motdepasse1', 'device_name' => 'a'])->assertOk();
        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'])->assertOk();
    }

    public function test_un_email_deja_pris_n_est_jamais_ajoute(): void
    {
        Notification::fake();
        User::factory()->create(['email' => 'pris@example.com']);
        $token = $this->phoneLogin()->json('token');

        // Le profil ne révèle pas que l'adresse a un compte (voir SecurityHardeningTest) : elle reste
        // « en attente », aucun lien de confirmation n'est envoyé, et elle n'est jamais ajoutée.
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'pris@example.com'])->assertOk()
            ->assertJsonPath('data.email', null);
        Notification::assertSentOnDemandTimes(ConfirmEmailLink::class, 0);
        $this->assertNull(User::where('phone', self::PHONE)->value('email'));

        // L'inscription, elle, refuse toujours une adresse prise (422).
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Awa', 'email' => 'pris@example.com', 'phone' => '70112233', 'device_name' => 'a',
            'password' => 'Motdepasse1', 'password_confirmation' => 'Motdepasse1',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_l_email_ajoute_reste_en_attente_jusqu_au_lien(): void
    {
        Notification::fake();
        $token = $this->phoneLogin()->json('token');

        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'Awa@Example.com'])->assertOk()
            ->assertJsonPath('data.email', null)
            ->assertJsonPath('data.pending_email', 'awa@example.com');

        // Tant que le lien n'est pas cliqué, l'adresse n'ouvre rien et reste libre.
        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'x', 'device_name' => 'a'])
            ->assertUnprocessable();
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Vraie Awa', 'email' => 'awa@example.com', 'phone' => '76000000', 'device_name' => 'a',
            'password' => 'Motdepasse1', 'password_confirmation' => 'Motdepasse1',
        ])->assertCreated();

        // La vraie titulaire a pris l'adresse entre-temps : le lien est refusé, rien ne change.
        $url = $this->confirmationUrl('awa@example.com');
        $this->get($url)->assertStatus(409)->assertSee('déjà utilisée');
        $this->assertNull(User::where('phone', self::PHONE)->first()->email);
    }

    public function test_lien_de_confirmation_falsifie_ancien_ou_expire_refuse(): void
    {
        Notification::fake();
        $token = $this->phoneLogin()->json('token');
        $user = User::where('phone', self::PHONE)->first();

        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'premiere@example.com'])->assertOk();
        $old = $this->confirmationUrl('premiere@example.com');
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'seconde@example.com'])->assertOk();
        $current = $this->confirmationUrl('seconde@example.com');

        // Signature modifiée (autre compte, autre adresse) : 403.
        $this->get(str_replace("/confirm/{$user->id}", '/confirm/'.($user->id + 1), $current))->assertForbidden();
        // Ancien lien : l'adresse demandée a changé depuis.
        $this->get($old)->assertStatus(410);
        $this->assertNull($user->fresh()->email);

        // Lien expiré.
        $this->travel(61)->minutes();
        $this->get($current)->assertForbidden();
        $this->travelBack();

        $this->post($current)->assertOk()->assertSee('Adresse confirmée');
        $this->assertSame('seconde@example.com', $user->fresh()->email);
        $this->assertNull($user->fresh()->pending_email);
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->get($current)->assertOk()->assertSee('déjà confirmée');
    }

    public function test_les_emails_de_confirmation_sont_limites(): void
    {
        Notification::fake();
        $token = $this->phoneLogin()->json('token');

        foreach (range(1, 5) as $i) {
            $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => "awa$i@example.com"])->assertOk();
        }
        // Même adresse redemandée : pas de nouvel e-mail.
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'awa5@example.com'])->assertOk();
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => 'awa6@example.com'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        Notification::assertSentOnDemandTimes(ConfirmEmailLink::class, 5);
    }

    private function addAndConfirmEmail(string $token, string $email): void
    {
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['email' => $email])->assertOk()
            ->assertJsonPath('data.email', null);
        $this->post($this->confirmationUrl(strtolower($email)))->assertOk();
        $this->app['auth']->forgetGuards(); // le garde des tests garde sinon l'ancien utilisateur en mémoire
    }

    /** Lien envoyé (par la notification simulée) à cette adresse. */
    private function confirmationUrl(string $email): string
    {
        $url = null;
        Notification::assertSentOnDemand(ConfirmEmailLink::class, function (ConfirmEmailLink $n, array $channels, object $notifiable) use ($email, &$url) {
            if ($notifiable->routes['mail'] === $email) {
                $url = $n->url;

                return true;
            }

            return false;
        });

        return $url;
    }

    public function test_un_numero_verifie_ne_se_change_pas_sans_code(): void
    {
        $token = $this->phoneLogin()->json('token');

        // Même numéro écrit autrement : accepté, rien ne change.
        $this->withToken($token)->patchJson('/api/v1/auth/me', ['phone' => '+223 70 11 22 33', 'name' => 'Awa'])
            ->assertOk()->assertJsonPath('data.phone_verified', true)->assertJsonPath('data.phone', self::PHONE);

        $this->withToken($token)->patchJson('/api/v1/auth/me', ['phone' => '+223 76 00 00 00'])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');
    }

    public function test_l_admin_qui_change_le_numero_retire_la_verification(): void
    {
        $user = $this->verifiedPhoneUser();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/users/{$user->id}", ['phone' => '+223 76 00 00 00'])
            ->assertOk()->assertJsonPath('data.phone_verified', false);
    }

    public function test_le_compte_email_verifie_son_numero_dans_le_profil(): void
    {
        $user = User::factory()->create(['phone' => '+223 70 11 22 33']);
        Sanctum::actingAs($user);

        $this->postJson('/api/v1/auth/me/phone', ['phone' => '70112233', 'code' => $this->code()])
            ->assertOk()->assertJsonPath('data.phone', self::PHONE)->assertJsonPath('data.phone_verified', true);

        // Il peut maintenant se connecter avec son numéro et son mot de passe.
        $this->postJson('/api/v1/auth/login', ['login' => '70112233', 'password' => 'password', 'device_name' => 'a'])
            ->assertOk()->assertJsonPath('user.id', $user->id);
    }

    public function test_verification_dans_le_profil_rattache_les_commandes_du_compte_telephone(): void
    {
        // Le client a d'abord commandé sans compte (compte téléphone créé par code)…
        $phoneToken = $this->phoneLogin()->json('token');
        $phoneAccount = User::where('phone', self::PHONE)->first();
        $order = $this->makeOrder($phoneAccount);
        $device = new DeviceToken(['token' => 'ExponentPushToken[abc]', 'device_id' => 'd1', 'platform' => 'android']);
        $device->user_id = $phoneAccount->id;
        $device->save();
        DB::table('notifications')->insert([
            'id' => (string) Str::uuid(), 'type' => 'status_change', 'notifiable_type' => $phoneAccount->getMorphClass(),
            'notifiable_id' => $phoneAccount->id, 'data' => '{}', 'created_at' => now(), 'updated_at' => now(),
        ]);

        // … puis vérifie ce numéro depuis son compte e-mail : il prouve les deux.
        $emailAccount = User::factory()->create(['phone' => '']);
        Sanctum::actingAs($emailAccount);
        $this->postJson('/api/v1/auth/me/phone', ['phone' => '70112233', 'code' => $this->code()])->assertOk();

        $this->assertSame($emailAccount->id, $order->fresh()->user_id);
        $this->assertSame($emailAccount->id, $device->fresh()->user_id);
        $this->assertSame(1, $emailAccount->notifications()->count());
        $this->assertNull(User::find($phoneAccount->id));
        $this->assertSame(self::PHONE, $emailAccount->fresh()->phone);

        // L'ancien jeton du compte téléphone ne marche plus ; le code ouvre désormais le compte e-mail.
        $this->app['auth']->forgetGuards();
        $this->withToken($phoneToken)->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->phoneLogin()->assertOk()->assertJsonPath('user.id', $emailAccount->id);
    }

    public function test_verification_refusee_si_le_numero_appartient_a_un_autre_compte_email(): void
    {
        $other = $this->verifiedPhoneUser();
        $order = $this->makeOrder($other);

        Sanctum::actingAs(User::factory()->create(['phone' => '']));
        $this->postJson('/api/v1/auth/me/phone', ['phone' => '70112233', 'code' => $this->code()])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');

        $this->assertSame($other->id, $order->fresh()->user_id);
        $this->assertNotNull($other->fresh()->phone_verified_at);
    }

    public function test_verification_refusee_si_le_compte_telephone_est_bloque(): void
    {
        $this->verifiedPhoneUser(['email' => null])->forceFill(['blocked' => true])->save();

        Sanctum::actingAs(User::factory()->create(['phone' => '']));
        $this->postJson('/api/v1/auth/me/phone', ['phone' => '70112233', 'code' => $this->code()])
            ->assertUnprocessable()->assertJsonValidationErrors('phone');
    }

    public function test_un_mauvais_code_dans_le_profil_ne_change_rien(): void
    {
        $user = User::factory()->create(['phone' => '']);
        Sanctum::actingAs($user);
        $wrong = $this->code() === '000000' ? '111111' : '000000';

        $this->postJson('/api/v1/auth/me/phone', ['phone' => '70112233', 'code' => $wrong])
            ->assertUnprocessable()->assertJsonValidationErrors('code');
        $this->assertNull($user->fresh()->phone_verified_at);
    }

    // ─── Unicité ─────────────────────────────────────────────────────────────────

    public function test_un_numero_verifie_n_appartient_qu_a_un_seul_compte(): void
    {
        $this->verifiedPhoneUser();

        // Plusieurs comptes peuvent avoir SAISI ce numéro…
        User::factory()->count(2)->create(['phone' => self::PHONE]);

        // … mais un seul peut l'avoir vérifié (index unique partiel).
        $this->expectException(UniqueConstraintViolationException::class);
        $this->verifiedPhoneUser();
    }

    // ─── Commande sans connexion ─────────────────────────────────────────────────

    public function test_commande_sans_connexion_toujours_refusee(): void
    {
        config(['lumoo.phone.required' => false]);
        $this->setUpCatalog();

        $this->postJson('/api/v1/orders', $this->orderPayload())->assertUnauthorized();
        $this->assertSame(0, Order::count());
    }

    public function test_apres_le_code_la_commande_est_rattachee_au_compte(): void
    {
        config(['lumoo.phone.required' => false]);
        $this->setUpCatalog();

        $token = $this->phoneLogin(['name' => 'Awa Traoré'])->json('token');

        $id = $this->withToken($token)->postJson('/api/v1/orders', $this->orderPayload())->assertCreated()->json('data.id');

        $account = User::where('phone', self::PHONE)->first();
        $this->assertSame($account->id, Order::find($id)->user_id);

        // Plus tard, il se reconnecte par code et retrouve sa commande.
        $this->app['auth']->forgetGuards();
        $again = $this->phoneLogin()->json('token');
        $this->withToken($again)->getJson('/api/v1/orders')->assertOk()->assertJsonPath('data.0.id', $id);
    }

    public function test_le_numero_verifie_du_compte_suffit_quand_le_reglage_est_actif(): void
    {
        config(['lumoo.phone.required' => true]);
        $this->setUpCatalog();

        $token = $this->phoneLogin()->json('token');

        $this->withToken($token)->postJson('/api/v1/orders', $this->orderPayload())->assertCreated();
        $this->withToken($token)->postJson('/api/v1/orders', $this->orderPayload(['customer_phone' => '76 00 00 00']))
            ->assertUnprocessable()->assertJsonValidationErrors('customer_phone');
    }

    // ─── Outils ──────────────────────────────────────────────────────────────────

    private ?Product $product = null;

    private function setUpCatalog(): void
    {
        $category = Category::create(['name' => 'Alimentaire']);
        $this->product = Product::create(['name' => 'Riz', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id]);
        $method = new PaymentMethod(['label' => 'wave', 'type' => 'manual', 'sort_order' => 1, 'enabled' => true]);
        $method->id = 'wave';
        $method->save();
    }

    private function orderPayload(array $overrides = []): array
    {
        return [
            'items' => [['product_id' => $this->product->id, 'quantity' => 1]],
            'customer_name' => 'Awa Traoré',
            'customer_phone' => '+223 70 11 22 33',
            'address' => 'Hamdallaye ACI 2000',
            'city' => 'Bamako',
            'payment_method' => 'wave',
            ...$overrides,
        ];
    }

    private function makeOrder(User $owner): Order
    {
        $order = new Order([
            'customer_name' => 'Client', 'customer_phone' => self::PHONE, 'address' => 'Adresse test',
            'city' => 'Bamako', 'payment_method' => 'wave',
        ]);
        $order->id = Order::newId();
        $order->user_id = $owner->id;
        $order->total_price = 6000;
        $order->status = Order::STATUS_PENDING;
        $order->delivery_code = '4821';
        $order->save();

        return $order;
    }
}
