<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Crée le compte administrateur à partir de ADMIN_EMAIL / ADMIN_PASSWORD (.env).
 * Aucun identifiant n'est écrit dans le code : sans ces variables, rien n'est créé.
 */
class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('ADMIN_EMAIL');
        $password = env('ADMIN_PASSWORD');

        if (! $email || ! $password) {
            $this->command?->warn('ADMIN_EMAIL / ADMIN_PASSWORD absents du .env : aucun admin créé.');

            return;
        }
        if (strlen($password) < 12) {
            $this->command?->error('ADMIN_PASSWORD doit faire au moins 12 caractères : aucun admin créé.');

            return;
        }

        $admin = User::firstOrNew(['email' => strtolower($email)]);
        if (! $admin->exists) {
            $admin->fill(['name' => 'Administrateur Lumoo', 'phone' => '', 'password' => $password]);
        }
        $admin->role = User::ROLE_ADMIN;
        $admin->blocked = false;
        $admin->save();

        $this->command?->info("Admin prêt : {$admin->email}");
    }
}
