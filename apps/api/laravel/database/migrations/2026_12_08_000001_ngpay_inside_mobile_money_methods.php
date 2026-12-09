<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * NG Pay n'est plus un moyen de paiement à part : Orange Money, Moov Money et Wave peuvent passer
 * par NG Pay (type « online », choisi dans l'admin).
 * - orders.pay_online : la commande se paie en ligne (NG Pay), fixé à la création ;
 * - les anciennes commandes « ngpay » sont marquées pay_online ;
 * - le moyen « ngpay » est retiré.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->boolean('pay_online')->default(false);
        });

        DB::table('orders')->where('payment_method', 'ngpay')->update(['pay_online' => true]);
        DB::table('payment_methods')->where('id', 'ngpay')->delete();
    }

    public function down(): void
    {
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
        DB::table('payment_methods')->where('type', 'online')->where('id', '!=', 'ngpay')->update(['type' => 'manual']);

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('pay_online');
        });
    }
};
