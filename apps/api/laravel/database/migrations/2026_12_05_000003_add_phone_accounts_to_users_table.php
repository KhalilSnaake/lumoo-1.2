<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Comptes par numéro de téléphone (connexion par code WhatsApp).
 * - `phone_verified_at` : le numéro n'appartient au compte qu'une fois prouvé par un code.
 * - Unicité du numéro parmi les numéros VÉRIFIÉS seulement (index unique partiel) : deux comptes
 *   peuvent avoir saisi le même numéro, un seul peut l'avoir prouvé.
 * - `email` devient facultatif (compte créé par code) ; l'unicité est conservée.
 * - `has_password` : faux pour un compte créé par code (son mot de passe est aléatoire, inutilisable).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->change();
            $table->timestamp('phone_verified_at')->nullable()->after('phone');
            $table->boolean('has_password')->default(true)->after('password');
        });

        DB::statement('CREATE UNIQUE INDEX users_verified_phone_unique ON users (phone) WHERE phone_verified_at IS NOT NULL');
    }

    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS users_verified_phone_unique');

        // Les comptes sans e-mail reçoivent une adresse technique (domaine réservé « .invalid »,
        // jamais joignable) pour que la colonne redevienne obligatoire.
        DB::table('users')->whereNull('email')->orderBy('id')->each(function ($user) {
            DB::table('users')->where('id', $user->id)->update(['email' => "tel-{$user->id}@sans-email.invalid"]);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['phone_verified_at', 'has_password']);
            $table->string('email')->nullable(false)->change();
        });
    }
};
