<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Compteur d'essais de code sur le suivi public (/orders/track), séparé de celui du livreur
     * (delivery_code_attempts) : un inconnu qui se trompe ne doit pas bloquer la remise du colis.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->unsignedSmallInteger('track_code_attempts')->default(0);
            $table->timestamp('track_locked_until')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['track_code_attempts', 'track_locked_until']);
        });
    }
};
