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

    public function test_un_non_admin_recoit_403_meme_sur_un_identifiant_inexistant(): void
    {
        // Le rôle est vérifié avant la recherche du modèle : pas de 404 qui confirmerait un identifiant.
        Sanctum::actingAs(User::factory()->create());
        $this->deleteJson('/api/v1/admin/users/999999')->assertForbidden();
        $this->patchJson('/api/v1/admin/products/999999', ['name' => 'x'])->assertForbidden();

        Sanctum::actingAs(User::factory()->courier()->create());
        $this->deleteJson('/api/v1/admin/users/999999')->assertForbidden();

        // Un compte bloqué : 423 avant toute recherche.
        Sanctum::actingAs(User::factory()->admin()->blocked()->create());
        $this->deleteJson('/api/v1/admin/users/999999')->assertStatus(423);

        // L'admin, lui, reçoit bien 404.
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->deleteJson('/api/v1/admin/users/999999')->assertNotFound();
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

    public function test_un_admin_peut_supprimer_un_autre_admin(): void
    {
        $other = User::factory()->admin()->create();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->deleteJson("/api/v1/admin/users/{$other->id}")->assertNoContent();
        $this->assertModelMissing($other);
    }

    public function test_un_admin_ne_peut_pas_se_supprimer_lui_meme(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        $this->deleteJson("/api/v1/admin/users/{$admin->id}")->assertUnprocessable();
        $this->assertModelExists($admin);
    }

    public function test_un_livreur_ne_se_cree_pas_par_la_route_utilisateurs(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        // Le livreur passe obligatoirement par /admin/couriers (pièce d'identité + garant).
        $this->postJson('/api/v1/admin/users', [
            'name' => 'Moussa Keita', 'email' => 'moussa@example.com', 'phone' => '+223 76 00 00 00',
            'password' => 'Livreur2026', 'role' => 'livreur',
        ])->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->assertDatabaseMissing('users', ['email' => 'moussa@example.com']);
    }

    public function test_l_admin_cree_toujours_un_client_ou_un_admin(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->postJson('/api/v1/admin/users', [
            'name' => 'Awa Traoré', 'email' => 'awa@example.com', 'phone' => '+223 76 00 00 01',
            'password' => 'Client2026', 'role' => 'client',
        ])->assertCreated()->assertJsonPath('data.role', 'client');
    }

    public function test_un_client_ne_devient_pas_livreur_sans_dossier(): void
    {
        $client = User::factory()->create();
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->patchJson("/api/v1/admin/users/{$client->id}", ['role' => 'livreur'])
            ->assertUnprocessable()->assertJsonValidationErrors('role');
        $this->assertSame(User::ROLE_CLIENT, $client->fresh()->role);
    }

    public function test_un_livreur_existant_reste_modifiable(): void
    {
        $livreur = User::factory()->courier()->create();
        Sanctum::actingAs(User::factory()->admin()->create());

        // Renvoyer son rôle actuel (formulaire de modification) ne doit pas être refusé.
        $this->patchJson("/api/v1/admin/users/{$livreur->id}", ['role' => 'livreur', 'blocked' => true])
            ->assertOk()->assertJsonPath('data.blocked', true);
    }

    public function test_seul_un_admin_peut_creer_un_livreur(): void
    {
        foreach ([User::factory()->create(), User::factory()->courier()->create()] as $notAdmin) {
            Sanctum::actingAs($notAdmin);
            $this->postJson('/api/v1/admin/couriers', [])->assertForbidden();
        }
        // L'inscription publique qui ignore le rôle demandé est couverte par AuthTest.
    }
}
