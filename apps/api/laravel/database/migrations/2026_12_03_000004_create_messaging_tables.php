<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Notifications dans l'application, préférences, jetons push et messages du formulaire de contact.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Table standard des notifications « database » de Laravel.
        Schema::create('notifications', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
            $table->index(['notifiable_type', 'notifiable_id', 'created_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('notify_order_updates')->default(true);
            $table->boolean('notify_promotions')->default(true);
            $table->boolean('notify_admin_ops')->default(true);
        });

        // Jetons Expo Push. Un appareil peut être invité (user_id nul) puis rattaché à la connexion.
        Schema::create('device_tokens', function (Blueprint $table) {
            $table->id();
            $table->string('token', 255)->unique();
            $table->string('device_id', 100)->index();
            $table->string('platform', 10);
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('contact_messages', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('email', 255);
            $table->string('phone', 30)->nullable();
            $table->string('subject', 200)->nullable();
            $table->text('message');
            $table->boolean('is_read')->default(false);
            $table->text('response')->nullable();
            $table->timestamp('responded_at')->nullable();
            $table->foreignId('responded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_messages');
        Schema::dropIfExists('device_tokens');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['notify_order_updates', 'notify_promotions', 'notify_admin_ops']);
        });
        Schema::dropIfExists('notifications');
    }
};
