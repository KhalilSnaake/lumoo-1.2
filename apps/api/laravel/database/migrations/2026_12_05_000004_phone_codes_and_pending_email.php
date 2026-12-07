<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Suite de l'audit du 2026-12-05.
 * - phone_verifications : `verified_at` retiré. Commander exige désormais une connexion : un numéro
 *   « vérifié sans compte » ne sert plus à rien. Seul users.phone_verified_at compte.
 *   `code_sent_at` : heure du dernier envoi (un code encore récent n'est pas remplacé).
 * - users.pending_email : e-mail ajouté depuis le profil, en attente du clic sur le lien de confirmation.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('phone_verifications', function (Blueprint $table) {
            $table->dropColumn('verified_at');
            $table->timestamp('code_sent_at')->nullable()->after('code_expires_at');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('pending_email')->nullable()->after('email');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('pending_email');
        });

        Schema::table('phone_verifications', function (Blueprint $table) {
            $table->dropColumn('code_sent_at');
            $table->timestamp('verified_at')->nullable();
        });
    }
};
