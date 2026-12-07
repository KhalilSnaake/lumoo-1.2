<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\Order;
use App\Models\User;
use App\Notifications\ConfirmEmailLink;
use App\Notifications\ContactReply;
use App\Notifications\ResetPasswordLink;
use App\Support\DeviceTrust;
use App\Support\MailText;
use App\Support\PersonName;
use App\Support\PhoneCode\CodeSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Corrections de la revérification du 2026-12-07 (Seydou) et du retest de Sarah. */
class SecurityRecheckTest extends TestCase
{
    use RefreshDatabase;

    private const LOGIN = '/api/v1/auth/login';

    private function lockOut(string $login, string $prefix = '10.20.0.'): void
    {
        foreach (range(1, 10) as $i) {
            $this->postJson(self::LOGIN, ['login' => $login, 'password' => 'Faux12345'], ['REMOTE_ADDR' => $prefix.$i])
                ->assertUnprocessable();
        }
    }

    private function fakeSender(): object
    {
        $sender = new class implements CodeSender {
            public ?string $sent = null;

            public function send(string $phone, string $code): void
            {
                $this->sent = $code;
            }
        };
        $this->app->instance(CodeSender::class, $sender);

        return $sender;
    }

    // ─── 1. Blocage par identifiant : le titulaire a un recours ─────────────────

    public function test_la_reinitialisation_leve_le_blocage_et_la_limite_d_une_minute(): void
    {
        Queue::fake();
        $user = User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1', 'phone' => '+22370112233']);
        $user->phone_verified_at = now();
        $user->save();

        // Sarah : 5 échecs depuis SON IP (limite 5/min de ce couple), puis 5 d'ailleurs → bloqué.
        foreach (range(1, 5) as $i) {
            $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => '10.21.0.1'])->assertUnprocessable();
        }
        foreach (range(1, 5) as $i) {
            $this->postJson(self::LOGIN, ['login' => '70 11 22 33', 'password' => 'Faux12345'], ['REMOTE_ADDR' => "10.21.1.$i"])->assertUnprocessable();
        }
        foreach (range(1, 5) as $i) {
            $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => "10.21.2.$i"])->assertUnprocessable();
        }
        $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1'], ['REMOTE_ADDR' => '10.21.0.1'])->assertTooManyRequests();

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => Password::createToken($user), 'email' => 'awa@example.com',
            'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ], ['REMOTE_ADDR' => '10.21.0.1'])->assertOk();

        // Avant : 429 pendant 15 min (échecs par identifiant) puis 1 min (couple identifiant + IP).
        $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Nouveau123', 'device_name' => 'a'], ['REMOTE_ADDR' => '10.21.0.1'])->assertOk();
        // Le numéro vérifié du compte est débloqué aussi.
        $this->postJson(self::LOGIN, ['login' => '+22370112233', 'password' => 'Nouveau123', 'device_name' => 'a'], ['REMOTE_ADDR' => '10.21.0.1'])->assertOk();
    }

    public function test_la_connexion_par_code_leve_le_blocage(): void
    {
        $sender = $this->fakeSender();
        $user = User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1', 'phone' => '+22370112233']);
        $user->phone_verified_at = now();
        $user->save();
        $this->lockOut('awa@example.com');
        $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1'], ['REMOTE_ADDR' => '10.22.0.1'])->assertTooManyRequests();

        $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233'])->assertNoContent();
        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $sender->sent, 'device_name' => 'a'])->assertOk();

        $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'], ['REMOTE_ADDR' => '10.22.0.1'])->assertOk();
    }

    public function test_un_appareil_connu_du_compte_passe_le_blocage_avec_le_bon_mot_de_passe(): void
    {
        User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);
        User::factory()->create(['email' => 'moussa@example.com', 'password' => 'Motdepasse1']);

        // Application : la preuve est renvoyée avec le jeton.
        $proof = $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'])
            ->assertOk()->json('device_trust');
        $this->assertIsString($proof);
        $other = $this->postJson(self::LOGIN, ['login' => 'moussa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'])->json('device_trust');

        $this->lockOut('awa@example.com');
        $attempt = fn (string $password, ?string $trust) => $this->postJson(self::LOGIN, array_filter([
            'login' => 'awa@example.com', 'password' => $password, 'device_name' => 'a', 'device_trust' => $trust,
        ]), ['REMOTE_ADDR' => '10.23.0.1']);

        // Sans preuve, ou preuve d'un autre compte, ou preuve fabriquée : 429, même avec le bon mot de passe.
        $attempt('Motdepasse1', null)->assertTooManyRequests();
        $attempt('Motdepasse1', $other)->assertTooManyRequests();
        $attempt('Motdepasse1', 'faux')->assertTooManyRequests();

        // Appareil connu : mauvais mot de passe → 422 (5 fois au plus), bon mot de passe → connecté.
        $attempt('Faux12345', $proof)->assertUnprocessable();
        $attempt('Motdepasse1', $proof)->assertOk();
    }

    public function test_un_appareil_connu_reste_limite_en_echecs(): void
    {
        User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);
        $proof = $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'])->json('device_trust');
        $this->lockOut('awa@example.com');

        foreach (range(1, 5) as $i) {
            $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Faux12345', 'device_trust' => $proof], ['REMOTE_ADDR' => "10.24.0.$i"])
                ->assertUnprocessable();
        }
        $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_trust' => $proof], ['REMOTE_ADDR' => '10.24.1.1'])
            ->assertTooManyRequests();
    }

    public function test_site_la_preuve_est_un_cookie_httponly(): void
    {
        User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);
        config(['sanctum.stateful' => ['localhost']]); // le site : requêtes « stateful » (cookie de session)
        $headers = ['Referer' => 'http://localhost/', 'Origin' => 'http://localhost'];

        $response = $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1'], $headers)->assertOk();
        $cookie = $response->getCookie(DeviceTrust::COOKIE, false);
        $this->assertNotNull($cookie);
        $this->assertTrue($cookie->isHttpOnly());
        $this->assertSame('/api/v1/auth', $cookie->getPath());
        $this->assertArrayNotHasKey('device_trust', $response->json());

        $this->post('/api/v1/auth/logout', [], $headers);
        $this->lockOut('awa@example.com');
        $this->withCredentials()->withUnencryptedCookie(DeviceTrust::COOKIE, $cookie->getValue())
            ->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'])->assertOk();
    }

    public function test_identifiant_bloque_meme_reponse_compte_existant_ou_non(): void
    {
        User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);
        $this->lockOut('awa@example.com');
        $this->lockOut('inconnu@example.com', '10.25.0.');

        $known = $this->postJson(self::LOGIN, ['login' => 'awa@example.com', 'password' => 'Motdepasse1'], ['REMOTE_ADDR' => '10.25.1.1'])->assertTooManyRequests();
        $unknown = $this->postJson(self::LOGIN, ['login' => 'inconnu@example.com', 'password' => 'Motdepasse1'], ['REMOTE_ADDR' => '10.25.1.1'])->assertTooManyRequests();
        $this->assertSame(array_keys($known->json()), array_keys($unknown->json()));
        $this->assertSame($known->json('message'), $unknown->json('message'));
    }

    // ─── 2. Mail de confirmation vers une adresse non vérifiée ──────────────────

    public function test_le_mail_de_confirmation_ne_contient_pas_le_nom_du_demandeur(): void
    {
        Notification::fake();
        $user = User::factory()->create(['email' => null, 'phone' => '+22370112233', 'name' => 'Votre compte est suspendu']);
        $user->phone_verified_at = now();
        $user->save();
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/auth/me', ['email' => 'victime@example.com'])->assertOk();

        $url = null;
        Notification::assertSentOnDemand(ConfirmEmailLink::class, function (ConfirmEmailLink $n, $c, $notifiable) use (&$url) {
            $url = $n->url;
            $mail = $n->toMail($notifiable);
            $this->assertSame('Bonjour,', $mail->greeting);
            $this->assertStringNotContainsString('suspendu', (string) $mail->render());

            return true;
        });

        // Page du lien : indice du compte demandeur, pas de cadre possible.
        $page = $this->get($url)->assertOk()
            ->assertSee('+223 •• •• 22 33')
            ->assertSee("Ce n'est pas vous ? Fermez cette page", false)
            ->assertDontSee('suspendu')
            ->assertHeader('X-Frame-Options', 'DENY');
        $this->assertStringContainsString("frame-ancestors 'none'", (string) $page->headers->get('Content-Security-Policy'));
    }

    public function test_le_mail_de_reinitialisation_garde_le_nom_du_compte(): void
    {
        $user = User::factory()->create(['name' => "N'Golo Kanté"]);
        $mail = (new ResetPasswordLink('jeton'))->toMail($user);

        $this->assertStringContainsString("Bonjour N'Golo Kanté,", (string) $mail->render());
        $this->assertStringContainsString("Bonjour N'Golo Kanté,", $this->textPart($mail));
    }

    // ─── 3. Adresses web dans les mails ─────────────────────────────────────────

    public function test_mail_text_desamorce_les_adresses_sans_debut_de_mot(): void
    {
        foreach (['_https://evil.example/x', '1https://evil.example/x', 'evil.example/login', 'https：//evil．example', 'voir evil。example', "evil\u{200B}.example"] as $text) {
            $html = MailText::plain($text);
            $this->assertDoesNotMatchRegularExpression('~[a-z0-9]\.[a-z0-9]~i', $html, $text);
            $this->assertDoesNotMatchRegularExpression('~[a-z]:(//|\S)~i', html_entity_decode($html), $text);
        }
        $this->assertSame('https[:]//evil[.]example/login', MailText::subject('https://evil.example/login'));
        $this->assertSame('M. Diarra', MailText::subject("M.\n Diarra"));
    }

    public function test_reponse_au_contact_objet_neutralise_message_non_cite_et_texte_brut_sans_antislash(): void
    {
        $user = User::factory()->create();
        $contact = ContactMessage::create([
            'name' => "N'Golo Kanté", 'email' => 'x@example.com', 'subject' => 'Gagnez https://evil.example/promo',
            'message' => 'Appelez le 70 00 00 00 sur evil.example',
        ]);
        $mail = (new ContactReply($contact, 'Merci pour votre message.'))->toMail($user);

        $this->assertSame('Re : Gagnez https[:]//evil[.]example/promo', $mail->subject);
        $html = (string) $mail->render();
        $text = $this->textPart($mail);
        foreach ([$html, $text] as $part) {
            $this->assertStringNotContainsString('Appelez', $part);
            $this->assertStringNotContainsString('evil.example', $part);
        }
        $this->assertStringContainsString("Bonjour N'Golo Kanté,", $text);
        $this->assertStringNotContainsString('\\', $text);

        // Caractères Markdown d'un ancien nom : affichés tels quels, sans « \ » ni lien.
        $old = User::factory()->create(['name' => '[Cliquez_ici](https://evil.example)']);
        $reset = (new ResetPasswordLink('jeton'))->toMail($old);
        $this->assertStringContainsString('Bonjour [Cliquez_ici](https[:]//evil[.]example),', $this->textPart($reset));
        $this->assertDoesNotMatchRegularExpression('~<a[^>]+href="https?://evil~i', (string) $reset->render());
    }

    private function textPart(object $mail): string
    {
        return (string) app(\Illuminate\Mail\Markdown::class)->renderText($mail->markdown, $mail->data());
    }

    // ─── 4. Format du nom ───────────────────────────────────────────────────────

    public function test_nom_normalise_et_ecritures(): void
    {
        foreach ([
            "Awa\nTraoré", "Awa\u{2028}Traoré", "Awa\u{2029}Traoré", "Awa\u{A0}Traoré", "Awa\u{3000}Traoré", "Awa\tTraoré",
        ] as $name) {
            $this->assertTrue(PersonName::isValid($name), json_encode($name));
            $this->assertSame('Awa Traoré', PersonName::normalize($name));
        }
        // Lettres pleine chasse / mathématiques : ramenées aux lettres ordinaires par NFKC.
        $this->assertSame('Awa', PersonName::normalize('𝐀ｗa'));

        foreach (['Аwa Traoré' /* A cyrillique */, 'Αwa' /* alpha grec */, 'Ηlumoo', 'Awa محمد'.'x', "Awa\u{0301}\u{0301}\u{0301}\u{0301}", "Awa\u{200B}", 'Awa--Traoré', "Awa ' ' Traoré"] as $bad) {
            $this->assertFalse(PersonName::isValid($bad), json_encode($bad));
        }
        foreach (['Awa Traoré', "N'Golo Kanté", 'N’Golo', 'Jean-Baptiste', 'M. Diarra', 'Jean - Pierre', 'محمد', 'Moussa محمد', 'ߒߞߏ', "Aïssata", "Awa\u{0301}\u{0300}"] as $ok) {
            $this->assertTrue(PersonName::isValid($ok), json_encode($ok));
        }
    }

    public function test_le_nom_est_enregistre_normalise_et_un_ancien_nom_reste_inchange(): void
    {
        $user = User::factory()->create(['email' => null, 'phone' => '+22370112233']);
        $user->phone_verified_at = now();
        $user->save();
        // Ancien nom hors format, écrit en base avant ces règles (sans passer par le mutateur).
        DB::table('users')->where('id', $user->id)->update(['name' => "ancien\u{A0}nom_92"]);
        $user->refresh();
        Sanctum::actingAs($user);

        // Ancien nom renvoyé inchangé : accepté et gardé tel quel.
        $this->patchJson('/api/v1/auth/me', ['name' => "ancien\u{A0}nom_92", 'city' => 'Kati'])->assertOk()
            ->assertJsonPath('data.name', "ancien\u{A0}nom_92");
        $this->patchJson('/api/v1/auth/me', ['name' => "Awa\u{A0}\u{A0}Traoré"])->assertOk()->assertJsonPath('data.name', 'Awa Traoré');
        $this->patchJson('/api/v1/auth/me', ['name' => 'Аwa'])->assertUnprocessable()->assertJsonValidationErrors('name');
    }

    // ─── 8. Format du numéro enregistré ─────────────────────────────────────────

    public function test_le_numero_est_enregistre_au_format_normalise_partout(): void
    {
        $id = $this->postJson('/api/v1/auth/register', [
            'name' => 'Awa Traoré', 'email' => 'awa@example.com', 'phone' => '+223 70 00 03 01',
            'password' => 'Motdepasse1', 'password_confirmation' => 'Motdepasse1', 'device_name' => 'a',
        ])->assertCreated()->assertJsonPath('user.phone', '+22370000301')->json('user.id');

        $user = User::find($id);
        Sanctum::actingAs($user);
        $this->patchJson('/api/v1/auth/me', ['phone' => '76 00 00 01'])->assertOk()->assertJsonPath('data.phone', '+22376000001');

        $admin = User::factory()->create();
        $admin->role = User::ROLE_ADMIN;
        $admin->save();
        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/admin/users', [
            'name' => 'Moussa Diarra', 'email' => 'm@example.com', 'phone' => '223 66 00 00 02', 'password' => 'Motdepasse1', 'role' => 'client',
        ])->assertCreated();
        $this->assertSame('+22366000002', User::where('email', 'm@example.com')->value('phone'));
        $this->patchJson("/api/v1/admin/users/{$id}", ['phone' => '+223 65000003'])->assertOk();
        $this->assertSame('+22365000003', $user->fresh()->phone);

        // Commande (client et admin passent par le modèle) ; un numéro non malien reste tel quel.
        $this->assertSame('+22370000301', (new Order(['customer_phone' => '+223 70000301']))->customer_phone);
        $this->assertSame('+33612345678', (new Order(['customer_phone' => '+33612345678']))->customer_phone);
        $this->assertSame('+33612345678', User::factory()->make(['phone' => '+33612345678'])->phone);
    }

    public function test_la_migration_normalise_les_numeros_existants_et_se_defait(): void
    {
        $migration = require database_path('migrations/2026_12_07_000001_normalize_phone_numbers.php');
        $migration->down();

        $raw = fn (string $phone, bool $verified = false) => DB::table('users')->insertGetId([
            'name' => 'X', 'email' => uniqid().'@example.com', 'password' => 'x', 'phone' => $phone,
            'phone_verified_at' => $verified ? now() : null, 'created_at' => now(), 'updated_at' => now(),
        ]);
        $spaced = $raw('+223 70000301');
        $local = $raw('70 00 03 21');
        $foreign = $raw('+33612345678');
        $verified = $raw('+22370000401', true);
        $duplicate = $raw('70 00 04 01', true); // vérifié, même numéro qu'un autre compte vérifié
        $unverifiedSame = $raw('+223 70 00 04 01');
        $order = (object) ['id' => 'LUM-TEST-0001'];
        DB::table('orders')->insert([
            'id' => $order->id, 'customer_name' => 'X', 'customer_phone' => '+223 70 00 03 01', 'address' => 'Bamako',
            'city' => 'Bamako', 'payment_method' => 'livraison', 'total_price' => 1000, 'delivery_code' => '1234',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        $migration->up();

        $phone = fn (int $id) => DB::table('users')->where('id', $id)->value('phone');
        $this->assertSame('+22370000301', $phone($spaced));
        $this->assertSame('+22370000321', $phone($local));
        $this->assertSame('+33612345678', $phone($foreign));
        $this->assertSame('+22370000401', $phone($verified));
        $this->assertSame('70 00 04 01', $phone($duplicate)); // signalé, pas modifié
        $this->assertSame('+22370000401', $phone($unverifiedSame)); // non vérifié : hors index unique
        $this->assertSame('+22370000301', DB::table('orders')->where('id', $order->id)->value('customer_phone'));

        $migration->down();
        $this->assertSame('+223 70000301', $phone($spaced));
        $this->assertSame('70 00 03 21', $phone($local));
        $this->assertSame('+223 70 00 03 01', DB::table('orders')->where('id', $order->id)->value('customer_phone'));
        $migration->up();
    }
}
