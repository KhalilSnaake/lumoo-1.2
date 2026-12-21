<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Créneaux et frais de livraison par zone (spécification « Créneaux et frais de livraison par zone »).
 *
 * Tout se règle dans la console (onglet Livraison). Par défaut rien n'est activé : zones et créneaux
 * restent éteints tant qu'un admin ne les allume pas (App\Support\Delivery\DeliverySettings), donc
 * cette migration ne change rien aux commandes tant que la livraison n'est pas configurée.
 *
 * Les quartiers de Bamako sont créés ici SANS zone : l'admin les rattache ensuite à ses zones.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Réglages simples (clé → valeur JSON). Lus par App\Support\Delivery\DeliverySettings.
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key', 80)->primary();
            $table->json('value')->nullable();
            $table->timestamps();
        });

        Schema::create('delivery_zones', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60);
            // Frais de livraison de la zone, en FCFA.
            $table->unsignedInteger('fee')->default(0);
            // Livraison offerte dès ce total d'articles, pour cette zone (null : le seuil général).
            $table->unsignedInteger('free_from')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('delivery_districts', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100)->unique();
            $table->string('commune', 40)->default('');
            // Sans zone : quartier non livrable quand les zones sont activées.
            $table->foreignId('delivery_zone_id')->nullable()->constrained('delivery_zones')->nullOnDelete();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['is_active', 'delivery_zone_id']);
        });

        // Modèle de créneau qui revient chaque semaine.
        Schema::create('delivery_slots', function (Blueprint $table) {
            $table->id();
            $table->unsignedTinyInteger('weekday'); // 1 = lundi … 7 = dimanche (ISO)
            $table->string('starts_at', 5);         // « 14:00 », heure de Bamako
            $table->string('ends_at', 5);
            // Commandes maximum sur ce créneau, un jour donné (null : sans limite).
            $table->unsignedSmallInteger('capacity')->nullable();
            // Délai de préparation propre au créneau, en minutes (null : le réglage général).
            $table->unsignedSmallInteger('lead_minutes')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->index(['weekday', 'is_active']);
        });

        Schema::create('delivery_closures', function (Blueprint $table) {
            $table->id();
            $table->date('date')->unique();
            $table->string('reason', 120)->default('');
            $table->timestamps();
        });

        // Copie figée au moment de la commande : un changement de prix ou de créneau ensuite ne
        // touche pas les commandes passées. Pas de clé étrangère (l'historique ne dépend pas d'une
        // zone ou d'un créneau supprimé).
        Schema::table('orders', function (Blueprint $table) {
            $table->string('delivery_district', 100)->default('');
            $table->string('delivery_zone', 60)->default('');
            $table->unsignedInteger('delivery_fee')->default(0);
            $table->unsignedBigInteger('delivery_slot_id')->nullable();
            $table->timestamp('delivery_slot_start')->nullable();
            $table->timestamp('delivery_slot_end')->nullable();
            $table->index(['delivery_slot_id', 'delivery_slot_start', 'status']);
            $table->index('delivery_slot_start');
        });

        Schema::table('user_addresses', function (Blueprint $table) {
            $table->foreignId('delivery_district_id')->nullable()->constrained('delivery_districts')->nullOnDelete();
        });

        $now = now();
        DB::table('delivery_districts')->insert(array_map(fn (array $d) => [
            'commune' => $d[0],
            'name' => $d[1],
            'is_active' => true,
            'created_at' => $now,
            'updated_at' => $now,
        ], self::DISTRICTS));
    }

    public function down(): void
    {
        Schema::table('user_addresses', function (Blueprint $table) {
            $table->dropConstrainedForeignId('delivery_district_id');
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['delivery_slot_id', 'delivery_slot_start', 'status']);
            $table->dropIndex(['delivery_slot_start']);
            $table->dropColumn([
                'delivery_district', 'delivery_zone', 'delivery_fee',
                'delivery_slot_id', 'delivery_slot_start', 'delivery_slot_end',
            ]);
        });
        Schema::dropIfExists('delivery_closures');
        Schema::dropIfExists('delivery_slots');
        Schema::dropIfExists('delivery_districts');
        Schema::dropIfExists('delivery_zones');
        Schema::dropIfExists('settings');
    }

    /** Liste de départ (à vérifier et compléter par l'équipe dans la console). */
    private const DISTRICTS = [
        ['Commune I', 'Banconi'], ['Commune I', 'Boulkassoumbougou'], ['Commune I', 'Djélibougou'],
        ['Commune I', 'Doumanzana'], ['Commune I', 'Fadjiguila'], ['Commune I', 'Korofina Nord'],
        ['Commune I', 'Korofina Sud'], ['Commune I', 'Sikoroni'], ['Commune I', 'Sotuba'],
        ['Commune II', 'Bagadadji'], ['Commune II', 'Bakaribougou'], ['Commune II', 'Bougouba'],
        ['Commune II', 'Bozola'], ['Commune II', 'Hippodrome'], ['Commune II', 'Médina Coura'],
        ['Commune II', 'Missira'], ['Commune II', 'Niaréla'], ['Commune II', 'Quinzambougou'],
        ['Commune II', 'TSF'], ['Commune II', 'Zone industrielle'],
        ['Commune III', 'Badialan'], ['Commune III', 'Bamako Coura'], ['Commune III', 'Bolibana'],
        ['Commune III', 'Centre commercial'], ['Commune III', 'Darsalam'], ['Commune III', 'Dravéla'],
        ['Commune III', 'Kodabougou'], ['Commune III', 'Koulouba'], ['Commune III', "N'Tomikorobougou"],
        ['Commune III', 'Niomirambougou'], ['Commune III', 'Ouolofobougou'], ['Commune III', 'Point G'],
        ['Commune III', 'Samé'], ['Commune III', 'Sogonafing'],
        ['Commune IV', 'Djicoroni Para'], ['Commune IV', 'Hamdallaye (dont ACI 2000)'], ['Commune IV', 'Kalabambougou'],
        ['Commune IV', 'Lafiabougou'], ['Commune IV', 'Lassa'], ['Commune IV', 'Sébénikoro'],
        ['Commune IV', 'Sibiribougou'], ['Commune IV', 'Taliko'],
        ['Commune V', 'Baco Djicoroni'], ['Commune V', 'Badalabougou'], ['Commune V', 'Daoudabougou'],
        ['Commune V', 'Garantiguibougou'], ['Commune V', 'Kalaban Coura'], ['Commune V', 'Quartier Mali'],
        ['Commune V', 'Sabalibougou'], ['Commune V', 'Torokorobougou'],
        ['Commune VI', 'Banankabougou'], ['Commune VI', 'Dianéguéla'], ['Commune VI', 'Faladié'],
        ['Commune VI', 'Magnambougou'], ['Commune VI', 'Missabougou'], ['Commune VI', 'Niamakoro'],
        ['Commune VI', 'Sénou'], ['Commune VI', 'Sogoniko'], ['Commune VI', 'Sokorodji'],
        ['Commune VI', 'Yirimadio'],
        ['Environs', 'Baguinéda'], ['Environs', 'Kalaban Coro'], ['Environs', 'Kati'],
        ['Environs', 'Moribabougou'], ['Environs', 'Samanko'],
    ];
};
