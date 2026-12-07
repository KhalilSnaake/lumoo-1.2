<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Dossier d'identité d'un livreur. Les pièces sont sur le disque PRIVÉ (storage/app/private) :
        // jamais servies directement, seulement par lien signé de quelques minutes, à l'admin.
        Schema::create('courier_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('identity_document_path', 255)->nullable();
            $table->string('guarantor_name', 120);
            $table->string('guarantor_phone', 20);
            $table->string('guarantor_address', 500);
            $table->string('guarantor_identity_document_path', 255)->nullable();
            $table->boolean('guarantor_consent')->default(false);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('courier_profiles');
    }
};
