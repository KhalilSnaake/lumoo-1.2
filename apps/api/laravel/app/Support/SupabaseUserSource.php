<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;

/**
 * Lit les comptes de l'ancienne base Supabase (auth.users + public.profiles).
 * Connexion « supabase » (config/database.php), en lecture seule. Isolé pour être simulé dans les tests.
 */
class SupabaseUserSource
{
    public function configured(): bool
    {
        return filled(config('database.connections.supabase.url'));
    }

    /** @return list<array<string, mixed>> */
    public function users(): array
    {
        $db = DB::connection('supabase');
        // Garde-fou : cette connexion ne doit jamais rien modifier côté Supabase.
        $db->statement('set session characteristics as transaction read only');

        $rows = $db->select(<<<'SQL'
            select u.id::text           as id,
                   coalesce(nullif(trim(u.email), ''), p.email) as email,
                   u.encrypted_password as password_hash,
                   u.email_confirmed_at,
                   u.created_at,
                   u.phone              as auth_phone,
                   p.name,
                   p.phone,
                   p.role,
                   coalesce(p.blocked, false) as blocked
            from auth.users u
            left join public.profiles p on p.id = u.id
            where u.deleted_at is null
            order by u.created_at, u.id
        SQL);

        return array_map(fn ($row) => (array) $row, $rows);
    }
}
