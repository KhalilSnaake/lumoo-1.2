<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminUserTest extends TestCase
{
    use RefreshDatabase;

    public function test_seul_l_admin_liste_les_utilisateurs(): void
    {
        Sanctum::actingAs(User::factory()->courier()->create());
        $this->getJson('/api/v1/admin/users')->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());
        $this->getJson('/api/v1/admin/users')->assertOk()->assertJsonCount(2, 'data');
    }

    public function test_l_admin_bloque_un_compte_et_revoque_ses_jetons(): void
    {
        $client = User::factory()->create();
        $client->createToken('android');
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/users/{$client->id}", ['blocked' => true])
            ->assertOk()->assertJsonPath('data.blocked', true);
        $this->assertSame(0, $client->tokens()->count());
    }

    public function test_un_admin_ne_peut_pas_se_bloquer_ni_se_retirer_le_role(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->patchJson("/api/v1/admin/users/{$admin->id}", ['blocked' => true])->assertUnprocessable();
        $this->patchJson("/api/v1/admin/users/{$admin->id}", ['role' => 'client'])->assertUnprocessable();
        $this->assertTrue($admin->fresh()->isAdmin());
    }

    public function test_un_admin_ne_peut_pas_etre_supprime(): void
    {
        $other = User::factory()->admin()->create();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->deleteJson("/api/v1/admin/users/{$other->id}")->assertForbidden();
        $this->assertModelExists($other);
    }

    public function test_l_admin_cree_un_livreur(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/v1/admin/users', [
            'name' => 'Moussa Keita', 'email' => 'moussa@example.com', 'phone' => '+223 76 00 00 00',
            'password' => 'Livreur2026', 'role' => 'livreur',
        ])->assertCreated()->assertJsonPath('data.role', 'livreur');
    }
}
