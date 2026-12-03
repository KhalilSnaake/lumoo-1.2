<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\PrivateFile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourierTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');
    }

    private function pdf(string $name = 'cni.pdf'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
    }

    private function payload(array $overrides = []): array
    {
        return [
            'name' => 'Moussa Keita',
            'email' => 'moussa@example.com',
            'phone' => '+223 76 00 00 00',
            'password' => 'Livreur2026',
            'address' => 'Kalaban Coura',
            'guarantor_name' => 'Bakary Keita',
            'guarantor_phone' => '+223 66 00 00 00',
            'guarantor_address' => 'Sébénikoro',
            'guarantor_consent' => '1',
            'identity_document' => UploadedFile::fake()->image('cni.jpg'),
            'guarantor_identity_document' => $this->pdf(),
            ...$overrides,
        ];
    }

    private function createCourier(array $overrides = []): User
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $id = $this->post('/api/v1/admin/couriers', $this->payload($overrides), ['Accept' => 'application/json'])
            ->assertCreated()->json('data.id');

        return User::findOrFail($id);
    }

    public function test_l_admin_cree_un_livreur_avec_son_dossier_prive(): void
    {
        $user = $this->createCourier(['profile_photo' => UploadedFile::fake()->image('moi.png')]);

        $this->assertSame(User::ROLE_COURIER, $user->role);
        $this->assertStringContainsString('/storage/images/avatar/', $user->avatar);
        $profile = $user->courierProfile;
        Storage::disk('local')->assertExists($profile->identity_document_path);
        Storage::disk('local')->assertExists($profile->guarantor_identity_document_path);
        $this->assertStringEndsWith('.pdf', $profile->guarantor_identity_document_path);
        // Rien sur le disque public, à part l'avatar.
        $this->assertCount(1, Storage::disk('public')->allFiles());
    }

    public function test_dossier_incomplet_refuse_et_aucun_compte_cree(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->post('/api/v1/admin/couriers', $this->payload([
            'guarantor_consent' => '0',
            'guarantor_identity_document' => null,
        ]), ['Accept' => 'application/json'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['guarantor_consent', 'guarantor_identity_document']);

        $this->assertDatabaseMissing('users', ['email' => 'moussa@example.com']);
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_un_faux_document_est_refuse(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());

        $this->post('/api/v1/admin/couriers', $this->payload([
            'identity_document' => UploadedFile::fake()->createWithContent('cni.pdf', '<?php system($_GET["c"]); ?>'),
        ]), ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('identity_document');
    }

    public function test_verification_donne_des_liens_temporaires_lisibles(): void
    {
        $user = $this->createCourier();

        $data = $this->getJson("/api/v1/admin/couriers/{$user->id}/verification")
            ->assertOk()
            ->assertJsonPath('data.guarantor_name', 'Bakary Keita')
            ->assertJsonPath('data.guarantor_consent', true)
            ->assertJsonPath('data.identity_document.is_pdf', false)
            ->assertJsonPath('data.guarantor_identity_document.is_pdf', true)
            ->json('data');

        $this->assertStringContainsString('signature=', $data['identity_document']['url']);

        // Le lien signé fonctionne sans être connecté…
        $this->app['auth']->forgetGuards();
        $this->get($data['guarantor_identity_document']['url'])
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('X-Content-Type-Options', 'nosniff');

        // …mais un lien modifié ou expiré est refusé.
        $this->get(str_replace('signature=', 'signature=x', $data['identity_document']['url']))->assertForbidden();
        $this->travel(6)->minutes();
        $this->get($data['identity_document']['url'])->assertForbidden();
    }

    public function test_impossible_de_lire_un_fichier_prive_sans_signature(): void
    {
        $user = $this->createCourier();
        $path = $user->courierProfile->identity_document_path;
        $encoded = rtrim(strtr(base64_encode($path), '+/', '-_'), '=');

        $this->get("/api/v1/files/{$encoded}")->assertForbidden();
        $this->get('/storage/'.$path)->assertNotFound();
    }

    public function test_seul_l_admin_accede_aux_dossiers(): void
    {
        $user = $this->createCourier();

        Sanctum::actingAs($user);
        $this->getJson("/api/v1/admin/couriers/{$user->id}/verification")->assertForbidden();

        Sanctum::actingAs(User::factory()->create());
        $this->post('/api/v1/admin/couriers', $this->payload(['email' => 'autre@example.com']), ['Accept' => 'application/json'])
            ->assertForbidden();
    }

    public function test_modification_remplace_la_piece_et_efface_l_ancienne(): void
    {
        $user = $this->createCourier();
        $old = $user->courierProfile->identity_document_path;
        $user->createToken('android');

        $this->post("/api/v1/admin/couriers/{$user->id}", [
            '_method' => 'PATCH',
            ...collect($this->payload())->except(['identity_document', 'guarantor_identity_document', 'password'])->all(),
            'name' => 'Moussa K.',
            'identity_document' => $this->pdf('nouvelle.pdf'),
            'password' => 'NouveauMdp2026',
        ], ['Accept' => 'application/json'])->assertOk()->assertJsonPath('data.name', 'Moussa K.');

        $new = $user->courierProfile()->first()->identity_document_path;
        $this->assertNotSame($old, $new);
        Storage::disk('local')->assertMissing($old);
        Storage::disk('local')->assertExists($new);
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_modification_sans_nouvelle_piece_garde_les_anciennes(): void
    {
        $user = $this->createCourier();
        $old = $user->courierProfile->identity_document_path;

        $this->post("/api/v1/admin/couriers/{$user->id}", [
            '_method' => 'PATCH',
            ...collect($this->payload())->except(['identity_document', 'guarantor_identity_document', 'password'])->all(),
        ], ['Accept' => 'application/json'])->assertOk();

        Storage::disk('local')->assertExists($old);
    }

    public function test_un_client_n_est_pas_modifiable_comme_livreur(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $client = User::factory()->create();

        $this->getJson("/api/v1/admin/couriers/{$client->id}/verification")->assertNotFound();
    }

    public function test_supprimer_le_livreur_efface_ses_pieces(): void
    {
        $user = $this->createCourier();
        $this->assertNotEmpty(Storage::disk('local')->allFiles("couriers/{$user->id}"));

        $this->deleteJson("/api/v1/admin/users/{$user->id}")->assertNoContent();

        $this->assertSame([], Storage::disk(PrivateFile::DISK)->allFiles("couriers/{$user->id}"));
        $this->assertDatabaseMissing('courier_profiles', ['user_id' => $user->id]);
    }
}
