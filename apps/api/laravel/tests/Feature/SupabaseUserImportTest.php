<?php

namespace Tests\Feature;

use App\Console\Commands\ImportSupabaseUsers;
use App\Models\User;
use App\Support\SupabaseUserSource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class SupabaseUserImportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    /** Hash tel que Supabase (GoTrue) le stocke : bcrypt coût 10, préfixe $2a$. */
    private static function supabaseHash(string $password): string
    {
        return '$2a$'.substr(password_hash($password, PASSWORD_BCRYPT, ['cost' => 10]), 4);
    }

    /** @param list<array<string, mixed>>|RuntimeException $rows */
    private function fakeSource(array|RuntimeException $rows): void
    {
        $this->app->instance(SupabaseUserSource::class, new class($rows) extends SupabaseUserSource
        {
            public function __construct(private array|RuntimeException $rows) {}

            public function configured(): bool
            {
                return true;
            }

            public function users(): array
            {
                if ($this->rows instanceof RuntimeException) {
                    throw $this->rows;
                }

                return $this->rows;
            }
        });
    }

    private static function row(array $overrides = []): array
    {
        return $overrides + [
            'id' => 'b6a1c1de-0000-4000-8000-000000000001',
            'email' => 'Awa@Exemple.ml',
            'password_hash' => self::supabaseHash('motdepasse-awa'),
            'email_confirmed_at' => '2026-03-01 10:00:00+00',
            'created_at' => '2026-02-01 09:00:00+00',
            'auth_phone' => null,
            'name' => 'Awa Traoré',
            'phone' => '+22370000001',
            'role' => 'client',
            'blocked' => false,
        ];
    }

    public function test_refuse_sans_chaine_de_connexion(): void
    {
        config(['database.connections.supabase.url' => null]);

        $this->artisan('supabase:import-users')->assertFailed();
        $this->assertSame(0, User::count());
    }

    public function test_echec_de_connexion_ne_montre_pas_le_mot_de_passe(): void
    {
        $this->fakeSource(new RuntimeException('connexion refusée postgresql://postgres.ref:SuperSecret@pooler:5432/postgres'));

        $this->artisan('supabase:import-users')
            ->expectsOutputToContain('postgres.ref:***@')
            ->doesntExpectOutputToContain('SuperSecret')
            ->assertFailed();
    }

    public function test_importe_un_compte_qui_garde_son_mot_de_passe(): void
    {
        $this->fakeSource([self::row()]);

        $this->artisan('supabase:import-users')->assertSuccessful();

        $user = User::sole();
        $this->assertSame('awa@exemple.ml', $user->email);
        $this->assertSame('Awa Traoré', $user->name);
        $this->assertSame('+22370000001', $user->phone);
        $this->assertSame(User::ROLE_CLIENT, $user->role);
        $this->assertNotNull($user->email_verified_at);
        $this->assertSame('2026-02-01', $user->created_at->toDateString());
        $this->assertTrue(Hash::check('motdepasse-awa', $user->password));

        // Connexion réelle via l'API avec l'ancien mot de passe.
        $this->postJson('/api/v1/auth/login', ['email' => 'awa@exemple.ml', 'password' => 'motdepasse-awa', 'device_name' => 'test'])
            ->assertOk();

        $map = json_decode(Storage::disk('local')->get(ImportSupabaseUsers::MAP_PATH), true);
        $this->assertSame([self::row()['id'] => $user->id], $map);
    }

    public function test_reprend_role_et_blocage(): void
    {
        $this->fakeSource([
            self::row(['id' => 'l1', 'email' => 'livreur@exemple.ml', 'role' => 'livreur', 'blocked' => true]),
            self::row(['id' => 'x1', 'email' => 'bizarre@exemple.ml', 'role' => 'superadmin']),
        ]);

        $this->artisan('supabase:import-users')->assertSuccessful();

        $livreur = User::where('email', 'livreur@exemple.ml')->sole();
        $this->assertSame(User::ROLE_COURIER, $livreur->role);
        $this->assertTrue($livreur->blocked);
        $this->assertSame(User::ROLE_CLIENT, User::where('email', 'bizarre@exemple.ml')->value('role'));
    }

    public function test_simulation_ne_cree_rien_et_liste_les_admins(): void
    {
        $this->fakeSource([self::row(['email' => 'chef@exemple.ml', 'role' => 'admin'])]);

        $this->artisan('supabase:import-users', ['--dry-run' => true])
            ->expectsOutputToContain('chef@exemple.ml')
            ->assertSuccessful();

        $this->assertSame(0, User::count());
        $this->assertFalse(Storage::disk('local')->exists(ImportSupabaseUsers::MAP_PATH));
    }

    public function test_ne_modifie_jamais_un_compte_local_et_ne_duplique_pas(): void
    {
        $local = User::factory()->create(['email' => 'awa@exemple.ml', 'name' => 'Locale', 'password' => 'mot-de-passe-local']);
        $this->fakeSource([self::row(), self::row(['id' => 'n2', 'email' => 'nouveau@exemple.ml'])]);

        $this->artisan('supabase:import-users')->assertSuccessful();
        $this->artisan('supabase:import-users')->assertSuccessful();

        $this->assertSame(2, User::count());
        $local->refresh();
        $this->assertSame('Locale', $local->name);
        $this->assertTrue(Hash::check('mot-de-passe-local', $local->password));
    }

    public function test_compte_sans_mot_de_passe_ou_sans_email(): void
    {
        $this->fakeSource([
            self::row(['id' => 'm1', 'email' => 'magique@exemple.ml', 'password_hash' => '']),
            self::row(['id' => 't1', 'email' => null, 'phone' => '+22370000009']),
        ]);

        $this->artisan('supabase:import-users')
            ->expectsOutputToContain('+22370000009')
            ->assertSuccessful();

        $user = User::sole();
        $this->assertSame('magique@exemple.ml', $user->email);
        $this->assertFalse(Hash::check('', $user->password));
    }

    public function test_normalise_les_hash_bcrypt(): void
    {
        $hash = self::supabaseHash('x');
        $this->assertStringStartsWith('$2y$10$', ImportSupabaseUsers::bcrypt($hash));
        $this->assertNull(ImportSupabaseUsers::bcrypt(''));
        $this->assertNull(ImportSupabaseUsers::bcrypt('$argon2id$v=19$m=65536,t=4,p=1$abc$def'));
    }
}
