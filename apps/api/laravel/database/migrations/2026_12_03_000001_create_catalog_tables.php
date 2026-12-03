<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Catalogue : catégories, produits, publicités et moyens de paiement.
// Les montants sont en francs CFA (entiers, sans centimes).
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('slug', 120)->unique();
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->text('description')->nullable();
            $table->unsignedInteger('price');
            $table->unsignedInteger('promo_price')->nullable();
            $table->string('unit', 50)->default('');
            $table->string('image_url', 500)->default('');
            $table->string('labels', 255)->default('');
            $table->unsignedInteger('stock_quantity')->default(0);
            $table->string('bg_color', 255)->default('');
            $table->boolean('in_stock')->default(true);
            $table->boolean('published')->default(true);
            $table->boolean('is_popular')->default(false);
            $table->timestamps();

            $table->index(['published', 'is_popular', 'created_at']);
        });

        Schema::create('ads', function (Blueprint $table) {
            $table->id();
            $table->string('title', 150);
            $table->string('image_url', 500);
            $table->string('link_url', 500)->nullable();
            $table->string('position', 20)->index(); // top | middle | sidebar | footer
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('payment_methods', function (Blueprint $table) {
            $table->string('id', 30)->primary(); // orange_money | moov_money | wave | livraison
            $table->string('label', 100);
            $table->string('description', 255)->default('');
            $table->boolean('enabled')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->string('type', 10)->default('manual'); // cash | manual | link
            $table->string('pay_url', 500)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payment_methods');
        Schema::dropIfExists('ads');
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
    }
};
