<?php
// Seed de comptes de test pour la recette (Sprint 1) — usage local uniquement.
// Exécuté dans le conteneur : docker compose exec -T php php seed-sar.php
// NB : la colonne est `name` (pas first/last), le cast `hashed` ré-hash l'auto,
// et role/blocked ne sont PAS fillable (verrou de sécurité) → affectation explicite.
require __DIR__ . '/vendor/autoload.php';

$app = require __DIR__ . '/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

$users = [
    ['email' => 'admin-sar@lumoo.test', 'phone' => '+22377000001', 'role' => App\Models\User::ROLE_ADMIN, 'name' => 'Sara Admin'],
    ['email' => 'liv-sar@lumoo.test', 'phone' => '+22377000002', 'role' => App\Models\User::ROLE_COURIER, 'name' => 'Liv Test'],
    ['email' => 'cli-sar@lumoo.test', 'phone' => '+22377000003', 'role' => App\Models\User::ROLE_CLIENT, 'name' => 'Cli Test'],
];

foreach ($users as $spec) {
    $user = App\Models\User::firstOrCreate(
        ['email' => $spec['email']],
        ['password' => 'SarTest123!', 'phone' => $spec['phone'], 'name' => $spec['name']]
    );
    $user->email_verified_at = now();
    $user->role = $spec['role'];
    $user->save();
    echo $spec['email'] . ' → ' . $user->role . PHP_EOL;
}
