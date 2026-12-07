<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Paiement en ligne (NG Pay) :
 * - online_payments : une ligne par lien de paiement demandé (la référence envoyée à NG Pay ne
 *   sert qu'une fois) ;
 * - orders.paid_at / paid_via : la commande est payée, et par quel moyen (WAVE, ORANGE_MONEY…) ;
 * - moyen de paiement « ngpay », DÉSACTIVÉ : l'admin l'active quand NG SYSTEM a autorisé l'adresse
 *   IP du serveur.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('online_payments', function (Blueprint $table) {
            $table->id();
            $table->string('order_id', 40);
            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->string('provider', 20)->default('ngpay');
            $table->string('reference', 64)->unique();
            $table->unsignedInteger('amount');
            $table->string('status', 10)->default('pending'); // pending | paid
            $table->text('payment_url')->nullable();
            $table->string('mode', 30)->nullable();
            $table->string('transaction_id', 100)->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('last_checked_at')->nullable();
            $table->timestamps();
            $table->index(['order_id', 'status']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('paid_at')->nullable();
            $table->string('paid_via', 30)->nullable();
        });

        if (! DB::table('payment_methods')->where('id', 'ngpay')->exists()) {
            DB::table('payment_methods')->insert([
                'id' => 'ngpay',
                'label' => 'Payer en ligne',
                'description' => 'Orange Money, Moov Money, Wave, Sama Money ou carte bancaire',
                'enabled' => false,
                'sort_order' => 5,
                'type' => 'online',
                'pay_url' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        DB::table('payment_methods')->where('id', 'ngpay')->delete();
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['paid_at', 'paid_via']);
        });
        Schema::dropIfExists('online_payments');
    }
};
