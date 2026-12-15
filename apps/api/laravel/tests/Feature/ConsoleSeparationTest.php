<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\AdminConsole;
use App\Notifications\ResetPasswordLink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** La console d'administration et la boutique sont deux espaces étanches (App\Support\AdminConsole). */
class ConsoleSeparationTest extends TestCase
{
    use RefreshDatabase;

    private const SHOP = 'https://lumoo.test';

    private const CONSOLE = 'https://office.lumoo.test';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'lumoo.admin_origins' => [self::CONSOLE],
            'lumoo.frontend_url' => self::SHOP,
            'sanctum.stateful' => ['lumoo.test', 'office.lumoo.test'],
        ]);
    }

    private function login(User $user, string $origin)
    {
        return $this->withHeader('Origin', $origin)
            ->postJson('/api/v1/auth/login', ['login' => $user->email, 'password' => 'password']);
    }

    public function test_un_admin_ne_se_connecte_que_depuis_la_console(): void
    {
        $admin = User::factory()->admin()->create();

        $this->login($admin, self::SHOP)->assertForbidden();
        $this->assertGuest('web');
        $this->login($admin, 'https://office.lumoo.test.pirate.com')->assertStatus(403);
        $this->assertGuest('web');
        $this->login($admin, self::CONSOLE)->assertOk();
        $this->assertAuthenticatedAs($admin, 'web');
    }

    public function test_la_console_refuse_clients_et_livreurs(): void
    {
        foreach ([User::factory()->create(), User::factory()->courier()->create()] as $user) {
            $this->login($user, self::CONSOLE)->assertForbidden();
            $this->assertGuest('web');
        }
    }

    public function test_la_boutique_et_la_console_ont_des_cookies_differents(): void
    {
        $base = config('session.cookie');

        $shop = $this->withHeader('Origin', self::SHOP)->get('/sanctum/csrf-cookie');
        $shop->assertCookie($base)->assertCookie('XSRF-TOKEN')->assertCookieMissing('XSRF-TOKEN-CONSOLE');

        $console = $this->withHeader('Origin', self::CONSOLE)->get('/sanctum/csrf-cookie');
        $console->assertCookie($base.'-console')->assertCookie('XSRF-TOKEN-CONSOLE')
            ->assertCookieMissing($base)->assertCookieMissing('XSRF-TOKEN');
    }

    public function test_une_session_admin_est_fermee_hors_de_la_console(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin, 'web')->withHeader('Origin', self::CONSOLE)->getJson('/api/v1/admin/stats')->assertOk();

        foreach (['/api/v1/admin/stats', '/api/v1/auth/me'] as $url) {
            $this->actingAs($admin, 'web')->withHeader('Origin', self::SHOP)->getJson($url)->assertUnauthorized();
            $this->assertGuest('web');
        }
    }

    public function test_un_client_garde_sa_session_sur_la_boutique(): void
    {
        $client = User::factory()->create();
        $this->actingAs($client, 'web')->withHeader('Origin', self::SHOP)->getJson('/api/v1/auth/me')->assertOk();
        $this->actingAs($client, 'web')->withHeader('Origin', self::SHOP)->getJson('/api/v1/admin/stats')->assertForbidden();
    }

    public function test_un_jeton_mobile_d_admin_n_ouvre_pas_l_administration(): void
    {
        $admin = User::factory()->admin()->create();
        $token = $admin->createToken('android')->plainTextToken;

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
        $this->withToken($token)->getJson('/api/v1/admin/users')->assertForbidden();
        $this->withToken($token)->withHeader('Origin', self::CONSOLE)->getJson('/api/v1/admin/users')->assertForbidden();
    }

    public function test_sans_adresse_de_console_l_administration_est_fermee_en_production(): void
    {
        config(['lumoo.admin_origins' => []]);
        $this->assertFalse(AdminConsole::enforced());

        // Pas de requête ici : en « production », Laravel fixerait les hôtes acceptés pour tous les tests suivants.
        $this->app['env'] = 'production';
        $this->assertTrue(AdminConsole::enforced());
        $this->app['env'] = 'testing';
    }

    public function test_le_lien_de_mot_de_passe_oublie_mene_au_bon_endroit(): void
    {
        $link = new ResetPasswordLink('jeton');
        $this->assertStringStartsWith(self::CONSOLE.'/?reset_token=', $link->url(User::factory()->admin()->create()));
        $this->assertStringStartsWith(self::SHOP.'/?reset_token=', $link->url(User::factory()->create()));
    }
}
