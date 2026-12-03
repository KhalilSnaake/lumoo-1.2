<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\ResetPasswordLink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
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

    public function test_route_protegee_sans_connexion_renvoie_401(): void
    {
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    }
}
