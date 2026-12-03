<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            // Numéro lisible et imprévisible, ex. LUM-MIQ3K2ZA-7H2K9QXD (le suivi par numéro seul en dépend).
            $table->string('id', 40)->primary();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('device_id', 100)->nullable();

            $table->string('customer_name', 120);
            $table->string('customer_phone', 20);
            $table->string('address', 500);
            $table->string('city', 100);
            $table->decimal('gps_lat', 9, 6)->nullable();
            $table->decimal('gps_lng', 9, 6)->nullable();

            $table->string('payment_method', 30);
            $table->string('payment_phone', 20)->default('');
            $table->unsignedInteger('total_price');
            $table->string('status', 20)->default('en_attente');

            $table->foreignId('livreur_id')->nullable()->constrained('users')->nullOnDelete();
            $table->char('delivery_code', 4);
            // Essais de code faux par le livreur (validation bloquée au-delà de 5).
            $table->unsignedSmallInteger('delivery_code_attempts')->default(0);
            $table->string('received_by', 120)->default('');
            $table->timestamp('delivered_at')->nullable();

            // Preuve de paiement : fichier sur disque privé, servi par lien temporaire.
            $table->string('payment_proof_path', 255)->nullable();
            $table->string('payment_proof_file_name', 255)->nullable();
            $table->timestamp('payment_proof_uploaded_at')->nullable();

            $table->timestamps();

            $table->index(['user_id', 'created_at']);
            $table->index(['status', 'created_at']);
            $table->index(['livreur_id', 'status']);
            $table->index('created_at');
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->string('order_id', 40);
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            // Pas de clé étrangère stricte : un produit supprimé ne doit pas effacer l'historique.
            $table->unsignedBigInteger('product_id')->nullable()->index();
            // Copie figée au moment de la commande (nom et prix ne bougent plus ensuite).
            $table->string('name', 150);
            $table->string('emoji', 16)->default('');
            $table->unsignedInteger('price');
            $table->unsignedSmallInteger('quantity');
            $table->string('unit', 50)->default('');

            $table->index('order_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
    }
};
