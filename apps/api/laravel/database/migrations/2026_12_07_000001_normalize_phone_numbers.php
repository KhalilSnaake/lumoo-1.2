<?php

use App\Support\PhoneNumber;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\Console\Output\ConsoleOutput;

/**
 * Numéros maliens au format unique +223XXXXXXXX dans users.phone et orders.customer_phone
 * (« +223 70000301 », « 70 00 03 01 »… → « +22370000301 »). Ce qui n'est pas un numéro malien
 * valide est laissé tel quel. Les nouveaux enregistrements sont normalisés par les mutateurs des modèles.
 *
 * Réversible : l'ancienne valeur de chaque ligne modifiée est gardée dans phone_normalization_backups ;
 * down() la remet (si la valeur n'a pas changé depuis) puis supprime la table.
 *
 * Index unique partiel users_verified_phone_unique (numéros VÉRIFIÉS) : un numéro vérifié qui, une fois
 * normalisé, serait celui d'un autre compte vérifié n'est PAS modifié ; il est signalé (console + journal)
 * pour être réglé à la main, au lieu de faire échouer la migration.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('phone_normalization_backups', function (Blueprint $table) {
            $table->id();
            $table->string('table_name', 30);
            $table->string('row_id', 40); // users : entier ; orders : « LUM-… »
            $table->string('column_name', 30);
            $table->string('old_value', 30);
            $table->string('new_value', 20);
        });

        $conflicts = [];

        DB::table('users')->where('phone', '!=', '')->orderBy('id')
            ->select(['id', 'phone', 'phone_verified_at'])
            ->chunkById(500, function ($users) use (&$conflicts) {
                foreach ($users as $user) {
                    $normalized = PhoneNumber::normalizeMali($user->phone);
                    if ($normalized === null || $normalized === $user->phone) {
                        continue;
                    }
                    if ($user->phone_verified_at !== null && DB::table('users')
                        ->where('phone', $normalized)->whereNotNull('phone_verified_at')->where('id', '!=', $user->id)->exists()) {
                        $conflicts[] = "users #{$user->id} : « {$user->phone} » vérifié, déjà pris par un autre compte vérifié sous {$normalized}";
                        continue;
                    }
                    $this->update('users', $user->id, 'phone', $user->phone, $normalized);
                }
            });

        DB::table('orders')->orderBy('id')->select(['id', 'customer_phone'])
            ->chunkById(500, function ($orders) {
                foreach ($orders as $order) {
                    $normalized = PhoneNumber::normalizeMali((string) $order->customer_phone);
                    if ($normalized !== null && $normalized !== $order->customer_phone) {
                        $this->update('orders', $order->id, 'customer_phone', $order->customer_phone, $normalized);
                    }
                }
            });

        foreach ($conflicts as $conflict) {
            Log::warning('Normalisation des numéros : doublon non modifié — '.$conflict);
            if (app()->runningInConsole() && ! app()->runningUnitTests()) {
                (new ConsoleOutput())->writeln('<comment>Doublon non modifié : '.$conflict.'</comment>');
            }
        }
    }

    public function down(): void
    {
        DB::table('phone_normalization_backups')->orderBy('id')->chunkById(500, function ($rows) {
            foreach ($rows as $row) {
                DB::table($row->table_name)
                    ->where('id', $row->row_id)
                    ->where($row->column_name, $row->new_value) // pas modifié depuis la migration
                    ->update([$row->column_name => $row->old_value]);
            }
        });

        Schema::dropIfExists('phone_normalization_backups');
    }

    private function update(string $table, int|string $id, string $column, string $old, string $new): void
    {
        DB::transaction(function () use ($table, $id, $column, $old, $new) {
            DB::table('phone_normalization_backups')->insert([
                'table_name' => $table, 'row_id' => $id, 'column_name' => $column,
                'old_value' => mb_substr($old, 0, 30), 'new_value' => $new,
            ]);
            DB::table($table)->where('id', $id)->update([$column => $new]);
        });
    }
};
