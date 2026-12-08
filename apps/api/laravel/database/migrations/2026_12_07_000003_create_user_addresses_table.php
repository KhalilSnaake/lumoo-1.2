<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Carnet d'adresses de livraison du client (Maison, Bureau…). Une seule adresse « par défaut » par
 * compte : elle est recopiée dans users.address / city / gps (profil, commande pré-remplie).
 * L'adresse déjà renseignée dans chaque profil devient sa première adresse, par défaut.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_addresses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('label', 40)->default('');
            $table->string('address', 500);
            $table->string('city', 100)->default('');
            $table->decimal('gps_lat', 10, 7)->nullable();
            $table->decimal('gps_lng', 10, 7)->nullable();
            $table->boolean('is_default')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'is_default']);
        });

        $now = now();
        DB::table('users')->where('address', '!=', '')->orderBy('id')
            ->select(['id', 'address', 'city', 'gps_lat', 'gps_lng'])
            ->chunkById(500, function ($users) use ($now) {
                DB::table('user_addresses')->insert($users->map(fn ($u) => [
                    'user_id' => $u->id,
                    'label' => 'Maison',
                    'address' => $u->address,
                    'city' => $u->city ?? '',
                    'gps_lat' => $u->gps_lat,
                    'gps_lng' => $u->gps_lng,
                    'is_default' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ])->all());
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_addresses');
    }
};
