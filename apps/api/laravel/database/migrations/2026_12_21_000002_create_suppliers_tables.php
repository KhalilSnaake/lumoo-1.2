<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Fournisseurs (onglet Fournisseurs de la console) : Lumoo achète à la commande.
 * - suppliers : qui, où (quartier, GPS), contact WhatsApp ;
 * - supplier_products : prix d'achat de chaque produit chez chaque fournisseur, et disponibilité ;
 * - order_items.supplier_id / purchase_price : fournisseur retenu pour la ligne, prix d'achat figé.
 * Visible par l'admin seulement (jamais dans les réponses client ou livreur).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('contact_name', 120)->default('');
            $table->string('phone', 30)->default('');
            $table->string('address', 500)->default('');
            $table->foreignId('delivery_district_id')->nullable()->constrained('delivery_districts')->nullOnDelete();
            $table->decimal('gps_lat', 10, 7)->nullable();
            $table->decimal('gps_lng', 10, 7)->nullable();
            $table->text('notes')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('supplier_products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('supplier_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('purchase_price');
            $table->boolean('is_available')->default(true);
            $table->timestamps();

            $table->unique(['supplier_id', 'product_id']);
            $table->index(['product_id', 'is_available']);
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->foreignId('supplier_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('purchase_price')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('supplier_id');
            $table->dropColumn('purchase_price');
        });
        Schema::dropIfExists('supplier_products');
        Schema::dropIfExists('suppliers');
    }
};
