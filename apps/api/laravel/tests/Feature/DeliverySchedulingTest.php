<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\DeliveryClosure;
use App\Models\DeliveryDistrict;
use App\Models\DeliverySlot;
use App\Models\DeliveryZone;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\User;
use App\Support\Delivery\DeliverySettings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Créneaux et frais de livraison par zone (onglet Livraison de la console). */
class DeliverySchedulingTest extends TestCase
{
    use RefreshDatabase;

    private Product $riz;      // 15 000 F
    private Product $sucre;    //  1 000 F
    private DeliveryZone $proche;
    private DeliveryDistrict $hamdallaye;

    protected function setUp(): void
    {
        parent::setUp();
        // Lundi 4 janvier 2027, 8 h à Bamako (UTC+0).
        $this->travelTo(now()->setDate(2027, 1, 4)->setTime(8, 0));
        DeliverySettings::forget();

        $category = Category::create(['name' => 'Alimentaire']);
        $this->riz = Product::create(['name' => 'Riz 25kg', 'price' => 15000, 'unit' => 'sac', 'category_id' => $category->id]);
        $this->sucre = Product::create(['name' => 'Sucre 1kg', 'price' => 1000, 'unit' => 'kg', 'category_id' => $category->id]);

        $method = new PaymentMethod(['label' => 'Paiement à la livraison', 'type' => 'cash', 'sort_order' => 1, 'enabled' => true]);
        $method->id = 'livraison';
        $method->save();

        $this->proche = DeliveryZone::create(['name' => 'Zone 1', 'fee' => 500]);
        $this->hamdallaye = DeliveryDistrict::where('name', 'like', 'Hamdallaye%')->firstOrFail();
        $this->hamdallaye->update(['delivery_zone_id' => $this->proche->id]);
    }

    private function client(): User
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        return $user;
    }

    private function admin(): User
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        return $admin;
    }

    private function order(array $overrides = [], int $riz = 1, int $sucre = 0)
    {
        $items = [];
        if ($riz) {
            $items[] = ['product_id' => $this->riz->id, 'quantity' => $riz];
        }
        if ($sucre) {
            $items[] = ['product_id' => $this->sucre->id, 'quantity' => $sucre];
        }

        return $this->postJson('/api/v1/orders', [
            'items' => $items,
            'customer_name' => 'Awa Traoré',
            'customer_phone' => '+223 70 11 22 33',
            'address' => 'Rue 340, porte 12',
            'city' => 'Bamako',
            'payment_method' => 'livraison',
            ...$overrides,
        ]);
    }

    private function settings(array $values): void
    {
        DeliverySettings::update($values);
    }

    // ─── Sans réglage : rien ne change ──────────────────────────────────────────

    public function test_les_quartiers_de_bamako_sont_installes_sans_zone(): void
    {
        $this->assertSame(65, DeliveryDistrict::count());
        $this->assertSame(64, DeliveryDistrict::whereNull('delivery_zone_id')->count());
    }

    public function test_sans_reglage_la_commande_passe_comme_avant(): void
    {
        $this->client();

        $this->order()->assertCreated()
            ->assertJsonPath('data.total_price', 15000)
            ->assertJsonPath('data.delivery_fee', 0)
            ->assertJsonPath('data.amount_due', 15000)
            ->assertJsonPath('data.delivery_slot', null);

        $this->getJson('/api/v1/delivery/options')->assertOk()
            ->assertJsonPath('data.zones_enabled', false)
            ->assertJsonPath('data.slots_enabled', false)
            ->assertJsonPath('data.districts', [])
            ->assertJsonPath('data.slots', []);
    }

    public function test_frais_uniques_quand_les_zones_sont_eteintes(): void
    {
        $this->settings(['default_fee' => 1000]);
        $this->client();

        $this->order()->assertCreated()->assertJsonPath('data.delivery_fee', 1000)->assertJsonPath('data.amount_due', 16000);
    }

    // ─── Zones et frais ─────────────────────────────────────────────────────────

    public function test_avec_les_zones_le_quartier_est_obligatoire_et_doit_etre_livrable(): void
    {
        $this->settings(['zones_enabled' => true]);
        $this->client();
        $sansZone = DeliveryDistrict::where('name', 'Kati')->firstOrFail();

        $this->order()->assertUnprocessable()->assertJsonValidationErrors('delivery_district_id');
        $this->order(['delivery_district_id' => $sansZone->id])->assertUnprocessable()->assertJsonValidationErrors('delivery_district_id');
        $this->order(['delivery_district_id' => 999999])->assertUnprocessable()->assertJsonValidationErrors('delivery_district_id');

        $this->proche->update(['is_active' => false]);
        $this->order(['delivery_district_id' => $this->hamdallaye->id])->assertUnprocessable();
    }

    public function test_les_frais_suivent_la_zone_et_sont_figes_dans_la_commande(): void
    {
        $this->settings(['zones_enabled' => true]);
        $this->client();

        $id = $this->order(['delivery_district_id' => $this->hamdallaye->id])->assertCreated()
            ->assertJsonPath('data.delivery_fee', 500)
            ->assertJsonPath('data.amount_due', 15500)
            ->assertJsonPath('data.delivery_district', 'Hamdallaye (dont ACI 2000)')
            ->assertJsonPath('data.delivery_zone', 'Zone 1')
            ->json('data.id');

        $this->proche->update(['fee' => 2000]);
        $this->assertSame(500, Order::find($id)->delivery_fee);
    }

    public function test_livraison_offerte_au_seuil_general_ou_au_seuil_de_la_zone(): void
    {
        $this->settings(['zones_enabled' => true, 'free_delivery_threshold' => 15000]);
        $this->client();

        // Pile au seuil : offerte. Sous le seuil : payante.
        $this->order(['delivery_district_id' => $this->hamdallaye->id])->assertJsonPath('data.delivery_fee', 0);
        $this->order(['delivery_district_id' => $this->hamdallaye->id], riz: 0, sucre: 3)->assertJsonPath('data.delivery_fee', 500);

        // Le seuil de la zone passe avant le seuil général.
        $this->proche->update(['free_from' => 30000]);
        $this->order(['delivery_district_id' => $this->hamdallaye->id])->assertJsonPath('data.delivery_fee', 500);
    }

    public function test_offre_de_lancement_jusqu_a_la_date_incluse_puis_les_prix_s_appliquent(): void
    {
        $this->settings(['zones_enabled' => true, 'launch_offer_ends_on' => '2027-01-05']);
        $this->client();
        $quartier = ['delivery_district_id' => $this->hamdallaye->id];

        $this->order($quartier)->assertCreated()->assertJsonPath('data.delivery_fee', 0);
        $this->getJson('/api/v1/delivery/options')->assertJsonPath('data.launch_offer.ends_on', '2027-01-05');

        $this->travelTo(now()->setDate(2027, 1, 5)->setTime(23, 59));
        $this->order($quartier)->assertJsonPath('data.delivery_fee', 0);

        $this->travelTo(now()->setDate(2027, 1, 6)->setTime(0, 1));
        $this->order($quartier)->assertJsonPath('data.delivery_fee', 500);
        $this->getJson('/api/v1/delivery/options')->assertJsonPath('data.launch_offer', null);
    }

    public function test_minimum_de_commande(): void
    {
        $this->settings(['min_order_amount' => 5000]);
        $this->client();

        $this->order(riz: 0, sucre: 4)->assertUnprocessable()->assertJsonValidationErrors('items');
        $this->order(riz: 0, sucre: 5)->assertCreated();
    }

    public function test_les_options_ne_montrent_que_les_quartiers_livrables(): void
    {
        $this->settings(['zones_enabled' => true]);

        $this->getJson('/api/v1/delivery/options')->assertOk()
            ->assertJsonCount(1, 'data.districts')
            ->assertJsonPath('data.districts.0.id', $this->hamdallaye->id)
            ->assertJsonPath('data.districts.0.fee', 500);
    }

    // ─── Créneaux ───────────────────────────────────────────────────────────────

    private function slot(array $overrides = []): DeliverySlot
    {
        return DeliverySlot::create([
            'weekday' => 1, 'starts_at' => '14:00', 'ends_at' => '16:00', 'capacity' => 2, ...$overrides,
        ]);
    }

    public function test_avec_les_creneaux_il_faut_en_choisir_un_sauf_des_que_possible(): void
    {
        $this->settings(['slots_enabled' => true]);
        $this->client();

        $this->order()->assertUnprocessable()->assertJsonValidationErrors('delivery_slot_id');

        $this->settings(['asap_enabled' => true]);
        $this->order()->assertCreated()->assertJsonPath('data.delivery_slot', null);
    }

    public function test_un_creneau_reserve_est_enregistre_avec_son_libelle(): void
    {
        $this->settings(['slots_enabled' => true]);
        $slot = $this->slot();
        $this->client();

        $this->order(['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04'])->assertCreated()
            ->assertJsonPath('data.delivery_slot.id', $slot->id)
            ->assertJsonPath('data.delivery_slot.label', "Aujourd'hui 14 h – 16 h")
            ->assertJsonPath('data.delivery_slot.start', '2027-01-04T14:00:00+00:00');
    }

    public function test_heure_limite_jour_errone_et_horizon(): void
    {
        $this->settings(['slots_enabled' => true, 'slot_lead_minutes' => 120, 'slot_horizon_days' => 3]);
        $slot = $this->slot();
        $this->client();

        // Mardi 5 : pas le bon jour de la semaine.
        $this->order(['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-05'])->assertUnprocessable();
        // Lundi suivant : hors horizon.
        $this->order(['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-11'])->assertUnprocessable();

        // 12 h 01 : l'heure limite (12 h) est passée.
        $this->travelTo(now()->setTime(12, 1));
        $this->order(['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04'])
            ->assertUnprocessable()->assertJsonValidationErrors('delivery_slot_id');

        // Délai propre au créneau : 30 min → encore ouvert.
        $slot->update(['lead_minutes' => 30]);
        $this->order(['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04'])->assertCreated();
    }

    public function test_capacite_complete_puis_liberee_par_une_annulation(): void
    {
        $this->settings(['slots_enabled' => true]);
        $slot = $this->slot(['capacity' => 2]);
        $this->client();
        $choice = ['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04'];

        $first = $this->order($choice)->assertCreated()->json('data.id');
        $this->order($choice)->assertCreated();
        $this->order($choice)->assertUnprocessable()->assertJsonValidationErrors('delivery_slot_id');

        $this->getJson('/api/v1/delivery/options')
            ->assertJsonPath('data.slots.0.open', false)
            ->assertJsonPath('data.slots.0.remaining', 0);

        Order::whereKey($first)->update(['status' => Order::STATUS_CANCELLED]);
        $this->order($choice)->assertCreated();
    }

    public function test_jour_ferme_et_creneau_inactif(): void
    {
        $this->settings(['slots_enabled' => true]);
        $slot = $this->slot();
        $this->client();
        $choice = ['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04'];

        DeliveryClosure::create(['date' => '2027-01-04', 'reason' => 'Fête']);
        $this->order($choice)->assertUnprocessable();
        $this->getJson('/api/v1/delivery/options')->assertJsonPath('data.slots', []);

        DeliveryClosure::query()->delete();
        $slot->update(['is_active' => false]);
        $this->order($choice)->assertUnprocessable();
    }

    public function test_les_options_listent_les_creneaux_de_l_horizon(): void
    {
        $this->settings(['slots_enabled' => true, 'slot_horizon_days' => 2]);
        $this->slot(['weekday' => 1, 'starts_at' => '17:00', 'ends_at' => '19:00']);
        $this->slot(['weekday' => 2, 'starts_at' => '08:00', 'ends_at' => '10:00', 'capacity' => null]);
        $this->slot(['weekday' => 3]); // mercredi : hors horizon

        $this->getJson('/api/v1/delivery/options')->assertOk()
            ->assertJsonCount(2, 'data.slots')
            ->assertJsonPath('data.slots.0.label', "Aujourd'hui 17 h – 19 h")
            ->assertJsonPath('data.slots.1.label', 'Demain 8 h – 10 h')
            ->assertJsonPath('data.slots.1.remaining', null)
            ->assertJsonPath('data.slots.1.open', true);
    }

    public function test_creneaux_eteints_un_creneau_envoye_est_ignore(): void
    {
        $slot = $this->slot();
        $this->client();

        $this->order(['delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04'])->assertCreated()
            ->assertJsonPath('data.delivery_slot', null);
    }

    // ─── Carnet d'adresses ──────────────────────────────────────────────────────

    public function test_le_carnet_d_adresses_garde_le_quartier(): void
    {
        $this->settings(['zones_enabled' => true]);
        $this->client();

        $this->order(['delivery_district_id' => $this->hamdallaye->id, 'save_address' => true])->assertCreated();
        $this->getJson('/api/v1/auth/me')->assertJsonPath('data.addresses.0.delivery_district_id', $this->hamdallaye->id);
    }

    public function test_une_adresse_sans_quartier_prend_celui_de_la_commande_une_seule_fois(): void
    {
        $this->settings(['zones_enabled' => true]);
        $user = $this->client();
        $this->postJson('/api/v1/auth/me/addresses', ['label' => 'Maison', 'address' => 'Rue 340, porte 12', 'city' => 'Kati'])
            ->assertSuccessful();
        $autre = DeliveryDistrict::where('name', 'Yirimadio')->firstOrFail();
        $autre->update(['delivery_zone_id' => $this->proche->id]);

        // Complétée (quartier et ville), sans doublon même si la ville était différente.
        $this->order(['delivery_district_id' => $this->hamdallaye->id, 'save_address' => true])->assertCreated();
        $this->assertSame(1, $user->addresses()->count());
        $this->assertDatabaseHas('user_addresses', ['user_id' => $user->id, 'city' => 'Bamako', 'label' => 'Maison', 'delivery_district_id' => $this->hamdallaye->id]);

        // Un quartier déjà enregistré n'est jamais remplacé par une commande.
        $this->order(['delivery_district_id' => $autre->id, 'save_address' => true])->assertCreated();
        $this->assertSame(1, $user->addresses()->count());
        $this->assertSame($this->hamdallaye->id, $user->addresses()->first()->delivery_district_id);
    }

    // ─── Console ────────────────────────────────────────────────────────────────

    public function test_la_console_livraison_est_reservee_a_l_admin(): void
    {
        $this->client();
        $this->getJson('/api/v1/admin/delivery')->assertForbidden();
        $this->putJson('/api/v1/admin/delivery/settings', ['zones_enabled' => true])->assertForbidden();

        Sanctum::actingAs(User::factory()->courier()->create());
        $this->postJson('/api/v1/admin/delivery/zones', ['name' => 'X', 'fee' => 1])->assertForbidden();
    }

    public function test_l_admin_regle_tout_depuis_la_console(): void
    {
        $this->admin();

        $this->putJson('/api/v1/admin/delivery/settings', [
            'zones_enabled' => true, 'slots_enabled' => true, 'min_order_amount' => 5000,
            'launch_offer_ends_on' => '2027-03-31', 'slot_lead_minutes' => 90,
        ])->assertOk()->assertJsonPath('data.zones_enabled', true)->assertJsonPath('data.slot_lead_minutes', 90);
        $this->putJson('/api/v1/admin/delivery/settings', ['launch_offer_ends_on' => '31/03/2027'])->assertUnprocessable();

        $zone = $this->postJson('/api/v1/admin/delivery/zones', ['name' => 'Zone 2', 'fee' => 1000, 'free_from' => 25000])
            ->assertCreated()->json('data.id');
        $kati = DeliveryDistrict::where('name', 'Kati')->value('id');
        $sotuba = DeliveryDistrict::where('name', 'Sotuba')->value('id');
        $this->postJson('/api/v1/admin/delivery/districts/assign', ['ids' => [$kati, $sotuba], 'delivery_zone_id' => $zone])
            ->assertOk()->assertJsonCount(2, 'data');

        // Une zone qui a des quartiers ne se supprime pas.
        $this->deleteJson("/api/v1/admin/delivery/zones/{$zone}")->assertUnprocessable();

        $this->postJson('/api/v1/admin/delivery/districts', ['name' => 'Kalaban Coura ACI', 'commune' => 'Commune V'])->assertCreated();
        $this->postJson('/api/v1/admin/delivery/districts', ['name' => 'Kati'])->assertUnprocessable();

        // Un même créneau sur trois jours d'un coup.
        $this->postJson('/api/v1/admin/delivery/slots', [
            'weekdays' => [1, 3, 5], 'starts_at' => '17:00', 'ends_at' => '19:00', 'capacity' => 10,
        ])->assertCreated()->assertJsonCount(3, 'data');
        $this->postJson('/api/v1/admin/delivery/slots', ['weekdays' => [1], 'starts_at' => '17:00', 'ends_at' => '16:00'])
            ->assertUnprocessable()->assertJsonValidationErrors('ends_at');
        $this->postJson('/api/v1/admin/delivery/slots', ['weekdays' => [1], 'starts_at' => '25:00', 'ends_at' => '26:00'])
            ->assertUnprocessable();

        $this->postJson('/api/v1/admin/delivery/closures', ['date' => '2027-02-08', 'reason' => 'Fête'])->assertCreated();
        $this->postJson('/api/v1/admin/delivery/closures', ['date' => '2027-02-08'])->assertUnprocessable();

        $this->getJson('/api/v1/admin/delivery')->assertOk()
            ->assertJsonPath('data.settings.min_order_amount', 5000)
            ->assertJsonCount(3, 'data.slots')
            ->assertJsonCount(1, 'data.closures')
            ->assertJsonPath('data.closures.0.date', '2027-02-08');
    }

    public function test_planning_du_jour_et_filtres_des_commandes(): void
    {
        $this->settings(['slots_enabled' => true, 'zones_enabled' => true]);
        $slot = $this->slot(['capacity' => 5]);
        $this->client();
        $this->order([
            'delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04', 'delivery_district_id' => $this->hamdallaye->id,
        ])->assertCreated();

        $this->admin();
        $this->getJson('/api/v1/admin/delivery/planning?date=2027-01-04')->assertOk()
            ->assertJsonPath('data.slots.0.taken', 1)
            ->assertJsonPath('data.slots.0.remaining', 4);

        $this->getJson('/api/v1/admin/orders?slot_date=2027-01-04')->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/admin/orders?slot_date=2027-01-05')->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/admin/orders?district='.urlencode('Hamdallaye (dont ACI 2000)'))->assertJsonCount(1, 'data');
    }

    public function test_l_admin_corrige_frais_et_creneau_d_une_commande(): void
    {
        $this->settings(['slots_enabled' => true, 'zones_enabled' => true]);
        $slot = $this->slot(['capacity' => 1]);
        $this->client();
        $id = $this->order([
            'delivery_slot_id' => $slot->id, 'delivery_date' => '2027-01-04', 'delivery_district_id' => $this->hamdallaye->id,
        ])->assertCreated()->json('data.id');

        $this->admin();
        $other = $this->slot(['weekday' => 2, 'starts_at' => '08:00', 'ends_at' => '10:00', 'capacity' => 1]);
        $this->patchJson("/api/v1/admin/orders/{$id}", [
            'delivery_fee' => 0,
            'delivery_slot_id' => $other->id,
            'delivery_date' => '2027-01-05',
        ])->assertOk()
            ->assertJsonPath('data.delivery_fee', 0)
            ->assertJsonPath('data.amount_due', 15000)
            ->assertJsonPath('data.delivery_slot.label', 'Demain 8 h – 10 h');

        $this->patchJson("/api/v1/admin/orders/{$id}", ['delivery_slot_id' => null])->assertOk()
            ->assertJsonPath('data.delivery_slot', null);
    }
}
