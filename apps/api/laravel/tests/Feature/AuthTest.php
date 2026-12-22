<?php

namespace Tests\Feature;

use App\Jobs\SendPasswordResetLink;
use App\Models\User;
use App\Notifications\ResetPasswordLink;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Sleep;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    private function registerPayload(array $overrides = []): array
    {
        return [
            'name' => 'Awa Traoré',
            'email' => 'Awa@Example.com',
            'phone' => '+223 70 11 22 33',
            'password' => 'Motdepasse1',
            'password_confirmation' => 'Motdepasse1',
            'device_name' => 'android',
            ...$overrides,
        ];
    }

    public function test_inscription_cree_toujours_un_client_meme_si_un_role_est_envoye(): void
    {
        $response = $this->postJson('/api/v1/auth/register', $this->registerPayload(['role' => 'admin']));

        $response->assertCreated()
            ->assertJsonPath('user.role', 'client')
            ->assertJsonPath('user.email', 'awa@example.com')
            ->assertJsonStructure(['user' => ['id', 'name', 'email', 'phone', 'role'], 'token']);
        $this->assertDatabaseHas('users', ['email' => 'awa@example.com', 'role' => 'client']);
    }

    public function test_inscription_refuse_un_mot_de_passe_faible(): void
    {
        $this->postJson('/api/v1/auth/register', $this->registerPayload([
            'password' => 'abc', 'password_confirmation' => 'abc',
        ]))->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_connexion_mobile_renvoie_un_jeton_utilisable(): void
    {
        $user = User::factory()->create(['password' => 'Motdepasse1']);

        $token = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email, 'password' => 'Motdepasse1', 'device_name' => 'android',
        ])->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.id', $user->id)
            ->assertJsonMissingPath('data.password');
    }

    public function test_un_admin_ne_peut_pas_se_connecter_depuis_l_application(): void
    {
        $admin = User::factory()->create(['password' => 'Motdepasse1', 'role' => User::ROLE_ADMIN]);

        $this->postJson('/api/v1/auth/login', [
            'email' => $admin->email, 'password' => 'Motdepasse1', 'device_name' => 'android',
        ])->assertForbidden()
            ->assertJsonPath('message', "Les administrateurs se connectent depuis la console d'administration, pas depuis l'application.")
            ->assertJsonMissingPath('token');

        $this->assertSame(0, $admin->tokens()->count());
    }

    public function test_un_livreur_peut_toujours_se_connecter_depuis_l_application(): void
    {
        $courier = User::factory()->create(['password' => 'Motdepasse1', 'role' => User::ROLE_COURIER]);

        $this->postJson('/api/v1/auth/login', [
            'email' => $courier->email, 'password' => 'Motdepasse1', 'device_name' => 'android',
        ])->assertOk()->assertJsonStructure(['token']);
    }

    public function test_mauvais_mot_de_passe_meme_message_que_compte_inexistant(): void
    {
        $user = User::factory()->create(['password' => 'Motdepasse1']);

        $wrong = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Faux12345']);
        $unknown = $this->postJson('/api/v1/auth/login', ['email' => 'inconnu@example.com', 'password' => 'Faux12345']);

        $wrong->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->assertSame($wrong->json('errors.email'), $unknown->json('errors.email'));
    }

    public function test_connexion_limitee_apres_cinq_essais(): void
    {
        $user = User::factory()->create();
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'mauvais']);
        }

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'mauvais'])
            ->assertStatus(429);
    }

    public function test_compte_bloque_ne_peut_pas_se_connecter(): void
    {
        $user = User::factory()->blocked()->create(['password' => 'Motdepasse1']);

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Motdepasse1', 'device_name' => 'x'])
            ->assertStatus(423);
    }

    public function test_compte_bloque_pendant_la_session_est_refuse_et_son_jeton_revoque(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('android')->plainTextToken;
        $user->forceFill(['blocked' => true])->save();

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(423);
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_un_admin_bloque_perd_ses_droits(): void
    {
        $admin = User::factory()->admin()->blocked()->create();
        Sanctum::actingAs($admin);

        $this->getJson('/api/v1/admin/users')->assertStatus(423);
    }

    public function test_changement_de_mot_de_passe_exige_le_mot_de_passe_actuel(): void
    {
        $user = User::factory()->create(['password' => 'Motdepasse1']);
        Sanctum::actingAs($user);

        $this->putJson('/api/v1/auth/password', [
            'current_password' => 'Mauvais123', 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ])->assertUnprocessable()->assertJsonValidationErrors('current_password');

        $this->putJson('/api/v1/auth/password', [
            'current_password' => 'Motdepasse1', 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ])->assertNoContent();
    }

    public function test_le_profil_ne_permet_pas_de_changer_son_role(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->patchJson('/api/v1/auth/me', ['name' => 'Nouveau nom', 'role' => 'admin', 'blocked' => false])
            ->assertOk()
            ->assertJsonPath('data.name', 'Nouveau nom')
            ->assertJsonPath('data.role', 'client');
    }

    public function test_avatar_refuse_une_url_externe(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->patchJson('/api/v1/auth/me', ['avatar' => 'https://pisteur.example.com/pixel.png'])
            ->assertUnprocessable()->assertJsonValidationErrors('avatar');
    }

    public function test_mot_de_passe_oublie_meme_reponse_que_l_email_existe_ou_non_et_lien_mobile(): void
    {
        Notification::fake();
        config(['lumoo.mobile_reset_url' => 'lumoo://reset-password']);
        $user = User::factory()->create();

        $known = $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email, 'platform' => 'mobile']);
        $unknown = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'inconnu@example.com']);

        $known->assertOk();
        $this->assertSame($known->json(), $unknown->json());

        Notification::assertSentTo($user, ResetPasswordLink::class,
            fn (ResetPasswordLink $n) => str_starts_with($n->url($user), 'lumoo://reset-password?token='));
        Notification::assertCount(1);
    }

    public function test_mot_de_passe_oublie_lien_vers_le_site_par_defaut(): void
    {
        Notification::fake();
        config(['lumoo.frontend_url' => 'https://lumoo.example']);
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();

        Notification::assertSentTo($user, ResetPasswordLink::class,
            fn (ResetPasswordLink $n) => str_starts_with($n->url($user), 'https://lumoo.example/?reset_token='));
    }

    public function test_reinitialisation_avec_un_jeton_valide_puis_revocation_des_appareils(): void
    {
        $user = User::factory()->create();
        $user->createToken('ancien-telephone');
        $token = app('auth.password.broker')->createToken($user);

        $this->postJson('/api/v1/auth/reset-password', [
            'token' => $token, 'email' => $user->email, 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123',
        ])->assertOk();

        $this->assertSame(0, $user->tokens()->count());
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Nouveau123', 'device_name' => 'x'])
            ->assertOk();
    }

    public function test_suppression_de_son_compte(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $this->deleteJson('/api/v1/auth/me')->assertNoContent();
        $this->assertDatabaseMissing('users', ['id' => $user->id]);
    }

    public function test_un_livreur_ne_peut_pas_supprimer_son_compte(): void
    {
        $livreur = User::factory()->courier()->create();
        Sanctum::actingAs($livreur);

        $this->deleteJson('/api/v1/auth/me')
            ->assertForbidden()
            ->assertJsonPath('message', 'Pour supprimer un compte livreur, contactez Lumoo.');
        $this->assertDatabaseHas('users', ['id' => $livreur->id]);
    }

    public function test_connexion_avec_email_inconnu_calcule_quand_meme_un_hachage(): void
    {
        // Le hachage factice est calculé une fois puis gardé en cache ; la vérification, elle,
        // a lieu à chaque essai (même coût qu'un vrai compte avec un mauvais mot de passe).
        Hash::shouldReceive('make')->once()->andReturn('hachage-factice');
        Hash::shouldReceive('check')->twice()->with('Faux12345', 'hachage-factice')->andReturnFalse();

        for ($i = 0; $i < 2; $i++) {
            $this->postJson('/api/v1/auth/login', ['email' => 'inconnu@example.com', 'password' => 'Faux12345'])
                ->assertUnprocessable()
                ->assertJsonPath('errors.email.0', 'Identifiant ou mot de passe incorrect.');
        }
    }

    public function test_le_mail_de_mot_de_passe_oublie_part_par_la_file_chiffree(): void
    {
        $this->assertInstanceOf(ShouldQueue::class, new ResetPasswordLink('jeton'));
        $this->assertInstanceOf(ShouldBeEncrypted::class, new ResetPasswordLink('jeton'));
    }

    /** Compte importé de Supabase : hash bcrypt de coût 10, écrit tel quel (comme l'import). */
    private function importedUser(string $password = 'Motdepasse1'): User
    {
        $user = User::factory()->create();
        DB::table('users')->where('id', $user->id)
            ->update(['password' => password_hash($password, PASSWORD_BCRYPT, ['cost' => 10])]);

        return $user->fresh();
    }

    private static function cost(User $user): int
    {
        return password_get_info(DB::table('users')->where('id', $user->id)->value('password'))['options']['cost'];
    }

    public function test_connexion_reussie_rehache_un_ancien_hash_au_cout_configure(): void
    {
        $user = $this->importedUser();
        $updatedAt = $user->updated_at;
        $this->assertSame(10, self::cost($user));

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Motdepasse1', 'device_name' => 'x'])
            ->assertOk();

        $this->assertSame((int) config('hashing.bcrypt.rounds'), self::cost($user));
        $this->assertFalse(Hash::needsRehash($user->fresh()->password));
        $this->assertEquals($updatedAt, $user->fresh()->updated_at);

        // Le mot de passe reste valide après la migration ; un faux reste refusé.
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Motdepasse1', 'device_name' => 'x'])
            ->assertOk();
        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Faux12345'])
            ->assertUnprocessable();
    }

    public function test_mauvais_mot_de_passe_ne_rehache_pas(): void
    {
        $user = $this->importedUser();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Faux12345'])->assertUnprocessable();

        $this->assertSame(10, self::cost($user));
    }

    public function test_mauvais_mot_de_passe_sur_un_hash_moins_couteux_complete_le_temps_de_reponse(): void
    {
        // Coût configuré plus élevé que le hash enregistré (cas réel : 12 contre 10 pour les comptes Supabase).
        config(['hashing.bcrypt.rounds' => 12]);
        Sleep::fake();
        $user = $this->importedUser();

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Faux12345'])->assertUnprocessable();

        // Pause ≈ 3 fois la vérification au coût 10 (2^(12-10) − 1) : le total vaut une vérification au coût 12.
        Sleep::assertSleptTimes(1);
        Sleep::assertSlept(fn ($duration) => $duration->totalMicroseconds > 0, 1);
    }

    public function test_mauvais_mot_de_passe_au_cout_configure_sans_pause(): void
    {
        Sleep::fake();
        $user = User::factory()->create(['password' => 'Motdepasse1']);

        $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'Faux12345'])->assertUnprocessable();

        Sleep::assertNeverSlept();
    }

    public function test_mot_de_passe_oublie_tout_le_travail_part_dans_la_file(): void
    {
        Queue::fake();
        $user = User::factory()->create();

        $known = $this->postJson('/api/v1/auth/forgot-password', ['email' => strtoupper($user->email)])->assertOk();
        $unknown = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'inconnu@example.com'])->assertOk();

        // Même réponse, même travail pendant la requête : une mise en file, aucun jeton créé.
        $this->assertSame($known->json(), $unknown->json());
        Queue::assertPushed(SendPasswordResetLink::class, 2);
        Queue::assertPushed(SendPasswordResetLink::class, fn ($job) => $job->email === strtolower($user->email));
        $this->assertSame(0, DB::table('password_reset_tokens')->count());
        $this->assertInstanceOf(ShouldBeEncrypted::class, new SendPasswordResetLink('a@b.c'));
    }

    public function test_mot_de_passe_oublie_demandes_en_double_absorbees_et_jeton_a_usage_unique(): void
    {
        Notification::fake();
        $user = User::factory()->create();

        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();
        $this->postJson('/api/v1/auth/forgot-password', ['email' => $user->email])->assertOk();

        Notification::assertSentToTimes($user, ResetPasswordLink::class, 1);

        $token = null;
        Notification::assertSentTo($user, ResetPasswordLink::class, function (ResetPasswordLink $n) use (&$token) {
            $token = $n->token;

            return true;
        });
        $payload = ['token' => $token, 'email' => $user->email, 'password' => 'Nouveau123', 'password_confirmation' => 'Nouveau123'];
        $this->postJson('/api/v1/auth/reset-password', $payload)->assertOk();
        $this->postJson('/api/v1/auth/reset-password', [...$payload, 'password' => 'Autre1234', 'password_confirmation' => 'Autre1234'])
            ->assertUnprocessable();
    }

    public function test_un_tableau_a_la_place_de_l_email_renvoie_422(): void
    {
        $this->postJson('/api/v1/auth/login', ['email' => ['x'], 'password' => 'Faux12345'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->postJson('/api/v1/auth/forgot-password', ['email' => ['a' => 'b']])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_route_protegee_sans_connexion_renvoie_401(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }
}
