<?php

namespace Tests\Feature;

use App\Models\ContactMessage;
use App\Models\User;
use App\Notifications\ConfirmEmailLink;
use App\Notifications\ContactReply;
use App\Notifications\EmailAlreadyRegistered;
use App\Notifications\ResetPasswordLink;
use App\Support\MailText;
use App\Support\PrivateFile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Corrections de la revérification de sécurité du 2026-12-06 (Seydou). */
class SecurityHardeningTest extends TestCase
{
    use RefreshDatabase;

    private const EVIL = 'https://site-pirate.example';

    /** Compte créé par code (sans e-mail), connecté. */
    private function phoneAccount(array $attributes = []): User
    {
        $user = User::factory()->create(['email' => null, 'phone' => '+22370112233', ...$attributes]);
        $user->phone_verified_at = now();
        $user->has_password = false;
        $user->save();
        Sanctum::actingAs($user);

        return $user;
    }

    private function sentConfirmationUrl(string $email): string
    {
        $url = null;
        Notification::assertSentOnDemand(ConfirmEmailLink::class, function (ConfirmEmailLink $n, array $c, object $notifiable) use ($email, &$url) {
            return $notifiable->routes['mail'] === $email && ($url = $n->url);
        });

        return $url;
    }

    // ─── 1. En-tête Host ─────────────────────────────────────────────────────────

    public function test_le_lien_de_confirmation_ignore_l_en_tete_host(): void
    {
        Notification::fake();
        $user = $this->phoneAccount();

        $this->patchJson('http://evil.example/api/v1/auth/me', ['email' => 'awa@example.com'])->assertOk();

        $url = $this->sentConfirmationUrl('awa@example.com');
        $this->assertStringStartsWith(rtrim(config('app.url'), '/').'/api/v1/auth/email/confirm/', $url);
        $this->assertStringNotContainsString('evil.example', $url);

        // La signature, rejouée avec l'hôte pirate, est refusée.
        $replayed = str_replace(rtrim(config('app.url'), '/'), 'http://evil.example', $url);
        $this->post($replayed)->assertForbidden();
        $this->assertNull($user->fresh()->email);

        $this->post($url)->assertOk();
        $this->assertSame('awa@example.com', $user->fresh()->email);
    }

    public function test_les_liens_signes_des_documents_prives_ignorent_l_en_tete_host(): void
    {
        $this->get('http://evil.example/up');

        $this->assertStringStartsWith(rtrim(config('app.url'), '/').'/api/v1/files/', PrivateFile::temporaryUrl('couriers/1/x.pdf'));
    }

    public function test_les_liens_des_mails_de_mot_de_passe_ignorent_la_requete(): void
    {
        Queue::fake(); // le travail part dans la file : rien n'est construit à partir de la requête
        $user = User::factory()->create();

        $link = (new ResetPasswordLink('jeton', 'web'))->url($user);

        $this->assertStringStartsWith(rtrim(config('lumoo.frontend_url'), '/'), $link);
    }

    // ─── 2. Markdown dans les e-mails ───────────────────────────────────────────

    public function test_mail_text_neutralise_liens_mise_en_forme_et_adresses(): void
    {
        $this->assertSame('Awa Traoré', MailText::plain('Awa Traoré'));
        $this->assertSame("N'Diaye Jean-Pierre", MailText::plain("N'Diaye\n Jean-Pierre"));
        $plain = MailText::plain('[Cliquez ici]('.self::EVIL.') www.pirate.example');
        $this->assertStringNotContainsString('](', $plain);
        $this->assertStringNotContainsString('://', $plain);
        $this->assertStringNotContainsString('www.pirate', $plain);
    }

    public function test_un_nom_piege_ne_devient_pas_un_lien_dans_les_mails(): void
    {
        // Nom déjà en base (ancien compte, import) : la validation ne l'aurait plus accepté.
        $name = '[Cliquez ici]('.self::EVIL.')';
        $user = User::factory()->create(['name' => $name]);

        $mails = [
            (new ResetPasswordLink('jeton'))->toMail($user),
            (new ContactReply(ContactMessage::create([
                'name' => $name, 'email' => 'x@example.com',
                'message' => "Bonjour\n[Promo](".self::EVIL.') et '.self::EVIL.'/b',
            ]), 'Merci pour votre message.'))->toMail($user),
        ];

        foreach ($mails as $mail) {
            $html = (string) $mail->render();
            $this->assertStringContainsString('Cliquez ici', $html);
            $this->assertDoesNotMatchRegularExpression('~<a[^>]+href="https?://site-pirate~i', $html);
            $this->assertStringNotContainsString(self::EVIL, $html);
        }
    }

    public function test_validation_du_nom(): void
    {
        $payload = fn (string $name) => [
            'name' => $name, 'email' => 'n'.md5($name).'@example.com', 'phone' => '+223 70 11 22 33',
            'password' => 'Motdepasse1', 'password_confirmation' => 'Motdepasse1', 'device_name' => 'a',
        ];

        foreach (['Awa Traoré', "N'Diaye", 'Jean-Pierre Kéïta', 'M. Coulibaly', 'Fatoumata Bintou', 'N’Golo'] as $ok) {
            $this->postJson('/api/v1/auth/register', $payload($ok))->assertCreated();
        }
        foreach (['[Cliquez ici]('.self::EVIL.')', 'site-pirate.example', 'Awa 2', 'a<b>', 'http://x', '--', 'Awa_T'] as $bad) {
            $this->postJson('/api/v1/auth/register', $payload($bad))->assertUnprocessable()->assertJsonValidationErrors('name');
        }

        $this->postJson('/api/v1/contact', ['name' => '[x]('.self::EVIL.')', 'email' => 'v@example.com', 'message' => 'Bonjour Lumoo'])
            ->assertUnprocessable()->assertJsonValidationErrors('name');
    }

    public function test_connexion_par_code_un_nom_hors_format_n_est_pas_enregistre(): void
    {
        $sender = new class implements \App\Support\PhoneCode\CodeSender {
            public ?string $sent = null;

            public function send(string $phone, string $code): void
            {
                $this->sent = $code;
            }
        };
        $this->app->instance(\App\Support\PhoneCode\CodeSender::class, $sender);
        $this->postJson('/api/v1/phone/send-code', ['phone' => '70112233'])->assertNoContent();

        // Nom piégé envoyé depuis le passage en caisse : la connexion marche, le nom est ignoré.
        $this->postJson('/api/v1/auth/phone/login', ['phone' => '70112233', 'code' => $sender->sent, 'name' => '[x]('.self::EVIL.')', 'device_name' => 'a'])
            ->assertOk()->assertJsonPath('user.name', \App\Support\PhoneAccounts::DEFAULT_NAME);
    }

    public function test_un_ancien_nom_hors_format_ne_bloque_pas_le_profil(): void
    {
        $this->phoneAccount(['name' => 'moussa.traore92']);

        // Le profil renvoie tout le formulaire, nom inchangé compris : accepté.
        $this->patchJson('/api/v1/auth/me', ['name' => 'moussa.traore92', 'city' => 'Bamako'])->assertOk()
            ->assertJsonPath('data.name', 'moussa.traore92');
        // Un nouveau nom, lui, doit respecter le format.
        $this->patchJson('/api/v1/auth/me', ['name' => 'moussa.traore93'])->assertUnprocessable()->assertJsonValidationErrors('name');
        $this->patchJson('/api/v1/auth/me', ['name' => 'Moussa Traoré'])->assertOk();
    }

    public function test_l_admin_est_soumis_au_meme_format_de_nom(): void
    {
        $admin = User::factory()->create();
        $admin->role = User::ROLE_ADMIN;
        $admin->save();
        $client = User::factory()->create(['name' => 'ancien_nom']);
        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/users/{$client->id}", ['name' => 'ancien_nom', 'city' => 'Kati'])->assertOk();
        $this->patchJson("/api/v1/admin/users/{$client->id}", ['name' => '[x]('.self::EVIL.')'])->assertUnprocessable();
        $this->postJson('/api/v1/admin/users', [
            'name' => 'evil.example', 'email' => 'e@example.com', 'phone' => '70112233', 'password' => 'Motdepasse1', 'role' => 'client',
        ])->assertUnprocessable()->assertJsonValidationErrors('name');
    }

    // ─── 3. Limites de connexion / mot de passe oublié ──────────────────────────

    public function test_un_tiers_ne_bloque_pas_le_mot_de_passe_oublie_ni_la_connexion_apres_succes(): void
    {
        Queue::fake();
        $user = User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);

        // Attaque répartie : 10 échecs depuis 10 adresses.
        foreach (range(1, 10) as $i) {
            $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => "10.4.0.$i"])
                ->assertUnprocessable();
        }
        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Motdepasse1'], ['REMOTE_ADDR' => '10.4.1.1'])
            ->assertStatus(429)->assertJsonPath('message', fn (string $m) => str_contains($m, 'Mot de passe oublié'));

        // Avant : même compteur « login-all » → le mot de passe oublié était bloqué aussi.
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'awa@example.com'], ['REMOTE_ADDR' => '10.4.1.1'])->assertOk();
        $this->postJson('/api/v1/auth/reset-password', [
            'token' => 'faux', 'email' => 'awa@example.com', 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ], ['REMOTE_ADDR' => '10.4.1.1'])->assertUnprocessable();

        $this->travel(16)->minutes();
        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'])->assertOk();
    }

    public function test_une_connexion_reussie_remet_le_compteur_d_echecs_a_zero(): void
    {
        User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);
        $fail = fn (int $i) => $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Faux12345'], ['REMOTE_ADDR' => "10.5.0.$i"]);

        foreach (range(1, 9) as $i) {
            $fail($i)->assertUnprocessable();
        }
        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'], ['REMOTE_ADDR' => '10.5.1.1'])->assertOk();

        // Les connexions réussies ne comptent pas : 10 nouveaux échecs avant blocage.
        foreach (range(11, 20) as $i) {
            $fail($i)->assertUnprocessable();
        }
        $fail(21)->assertStatus(429);
    }

    public function test_les_demandes_de_mot_de_passe_oublie_ne_bloquent_pas_la_connexion(): void
    {
        Queue::fake();
        User::factory()->create(['email' => 'awa@example.com', 'password' => 'Motdepasse1']);

        foreach (range(1, 12) as $i) {
            $this->postJson('/api/v1/auth/forgot-password', ['email' => 'awa@example.com'], ['REMOTE_ADDR' => "10.6.0.$i"])->assertOk();
        }
        // Limite propre au mot de passe oublié : (adresse e-mail, IP).
        foreach (range(1, 3) as $i) {
            $this->postJson('/api/v1/auth/forgot-password', ['email' => 'awa@example.com'], ['REMOTE_ADDR' => '10.6.1.1'])->assertOk();
        }
        $this->postJson('/api/v1/auth/forgot-password', ['email' => 'awa@example.com'], ['REMOTE_ADDR' => '10.6.1.1'])->assertTooManyRequests();

        $this->postJson('/api/v1/auth/login', ['login' => 'awa@example.com', 'password' => 'Motdepasse1', 'device_name' => 'a'], ['REMOTE_ADDR' => '10.6.1.1'])->assertOk();
    }

    // ─── 4. Confirmation par GET (robots des messageries) ───────────────────────

    public function test_ouvrir_le_lien_ne_confirme_pas_seul_le_bouton_confirme(): void
    {
        Notification::fake();
        $user = $this->phoneAccount();
        $this->patchJson('/api/v1/auth/me', ['email' => 'awa@example.com'])->assertOk();
        $url = $this->sentConfirmationUrl('awa@example.com');

        // Un robot ouvre le lien : page avec bouton, rien n'est enregistré.
        $page = $this->get($url)->assertOk()->assertSee('Confirmer mon adresse')->assertSee('method="post"', false);
        $this->assertStringContainsString('no-store', (string) $page->headers->get('Cache-Control'));
        $page->assertDontSee('awa@example.com');
        $this->get($url)->assertOk();
        $this->assertNull($user->fresh()->email);

        // Le bouton renvoie la même adresse signée (relative) en POST.
        preg_match('/action="([^"]+)"/', $page->getContent(), $m);
        $this->assertSame(parse_url($url, PHP_URL_PATH).'?'.parse_url($url, PHP_URL_QUERY), html_entity_decode($m[1]));
        $this->post($url)->assertOk()->assertSee('Adresse confirmée');
        $this->assertSame('awa@example.com', $user->fresh()->email);

        // Sans signature : refusé.
        $this->post(strtok($url, '?'))->assertForbidden();
    }

    // ─── 5. Le profil ne révèle pas les adresses qui ont un compte ──────────────

    public function test_une_adresse_deja_prise_est_acceptee_en_apparence_et_le_titulaire_prevenu(): void
    {
        Notification::fake();
        User::factory()->create(['email' => 'pris@example.com']);
        $user = $this->phoneAccount();

        $taken = $this->patchJson('/api/v1/auth/me', ['email' => 'pris@example.com'])->assertOk();
        $free = $this->patchJson('/api/v1/auth/me', ['email' => 'libre@example.com'])->assertOk();

        $this->assertSame('pris@example.com', $taken->json('data.pending_email'));
        $this->assertSame($taken->json('data.email'), $free->json('data.email'));
        Notification::assertSentOnDemand(EmailAlreadyRegistered::class, fn ($n, $c, $notifiable) => $notifiable->routes['mail'] === 'pris@example.com');
        Notification::assertSentOnDemand(ConfirmEmailLink::class, fn ($n, $c, $notifiable) => $notifiable->routes['mail'] === 'libre@example.com');
        Notification::assertSentOnDemandTimes(ConfirmEmailLink::class, 1);
        $this->assertNull($user->fresh()->email);

        // Le mail d'avertissement ne contient aucun lien de confirmation.
        $html = (string) (new EmailAlreadyRegistered())->toMail($user)->render();
        $this->assertStringNotContainsString('/auth/email/confirm', $html);
    }

    // ─── 6. Limite du lien de confirmation par compte + IP ──────────────────────

    public function test_la_limite_du_lien_est_propre_au_compte_et_a_l_ip(): void
    {
        Notification::fake();
        $this->phoneAccount();
        $this->patchJson('/api/v1/auth/me', ['email' => 'awa@example.com'])->assertOk();
        $first = $this->sentConfirmationUrl('awa@example.com');

        $this->phoneAccount(['phone' => '+22376000000']);
        $this->patchJson('/api/v1/auth/me', ['email' => 'moussa@example.com'])->assertOk();
        $second = $this->sentConfirmationUrl('moussa@example.com');

        foreach (range(1, 10) as $i) {
            $this->get($first, ['REMOTE_ADDR' => '10.7.0.1'])->assertOk();
        }
        $this->get($first, ['REMOTE_ADDR' => '10.7.0.1'])->assertTooManyRequests();

        // Même réseau, autre compte : pas touché. Même compte, autre IP : pas touché.
        $this->get($second, ['REMOTE_ADDR' => '10.7.0.1'])->assertOk();
        $this->get($first, ['REMOTE_ADDR' => '10.7.0.2'])->assertOk();
    }
}
