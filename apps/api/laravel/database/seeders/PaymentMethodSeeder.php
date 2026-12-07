<?php

namespace Database\Seeders;

use App\Models\PaymentMethod;
use Illuminate\Database\Seeder;

class PaymentMethodSeeder extends Seeder
{
    public function run(): void
    {
        $methods = [
            ['id' => 'orange_money', 'label' => 'Orange Money', 'type' => 'manual', 'sort_order' => 1],
            ['id' => 'moov_money', 'label' => 'Moov Money', 'type' => 'manual', 'sort_order' => 2],
            ['id' => 'wave', 'label' => 'Wave', 'type' => 'manual', 'sort_order' => 3],
            ['id' => 'livraison', 'label' => 'Paiement à la livraison', 'type' => 'cash', 'sort_order' => 4],
        ];

        foreach ($methods as $m) {
            $method = PaymentMethod::firstOrNew(['id' => $m['id']]);
            $method->fill(array_diff_key($m, ['id' => 1]) + ['enabled' => true]);
            $method->save();
        }
    }
}
