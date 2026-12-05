<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\SupabaseUserSource;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * Rapatrie les comptes de l'ancien projet Supabase (auth.users + profiles) dans l'API.
 *
 * - Les mots de passe chiffrés (bcrypt) sont repris tels quels : chacun garde le sien.
 *   Sans mot de passe (compte créé par lien magique…), le compte reçoit un mot de passe
 *   inutilisable : « Mot de passe oublié » permet d'en choisir un.
 * - Un compte local de même e-mail n'est jamais modifié.
 * - La correspondance « id Supabase → id local » est mémorisée (import des commandes à venir).
 * - Relançable sans doublon.
 */
class ImportSupabaseUsers extends Command
{
    protected $signature = 'supabase:import-users
        {--dry-run : Affiche ce qui serait fait, sans rien créer}';

    protected $description = "Rapatrie les comptes de l'ancien projet Supabase (mots de passe compris)";

    public const MAP_PATH = 'supabase-import/users-map.json';

    /** @var array<string, int> */
    private array $stats = ['créés' => 0, 'déjà présents' => 0, 'sans mot de passe' => 0, 'sans e-mail valide' => 0, 'échecs' => 0];

    /** @var list<string> */
    private array $problems = [];

    /** @var list<string> */
    private array $admins = [];

    public function handle(SupabaseUserSource $source): int
    {
        if (! $source->configured()) {
            $this->error('SUPABASE_DB_URL doit être renseigné dans le .env.');
            $this->line('Supabase > Connect > Session pooler. Pensez à le vider après l\'import.');

            return self::FAILURE;
        }

        try {
            $rows = $source->users();
        } catch (Throwable $e) {
            $this->error('Lecture des comptes Supabase impossible : '.$this->hidePassword($e->getMessage()));

            return self::FAILURE;
        }

        $this->info(count($rows).' compte(s) dans Supabase.');
        $map = $this->loadMap();
        $local = User::query()->whereNotNull('email')->get(['id', 'email'])->mapWithKeys(fn (User $u) => [Str::lower($u->email) => $u->id]);

        foreach ($rows as $row) {
            $id = (string) $row['id'];
            $email = Str::lower(trim((string) ($row['email'] ?? '')));

            if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 255) {
                $this->stats['sans e-mail valide']++;
                $phone = trim((string) ($row['phone'] ?? $row['auth_phone'] ?? ''));
                $this->problems[] = "Compte sans e-mail valide ignoré (Supabase {$id}".($phone !== '' ? ", tél. {$phone}" : '').').';

                continue;
            }

            if ($local->has($email)) {
                $map[$id] = $local->get($email);
                $this->stats['déjà présents']++;

                continue;
            }

            $role = in_array($row['role'] ?? null, User::ROLES, true) ? $row['role'] : User::ROLE_CLIENT;
            $hash = self::bcrypt($row['password_hash'] ?? null);
            if ($role === User::ROLE_ADMIN) {
                $this->admins[] = $email;
            }
            if ($hash === null) {
                $this->stats['sans mot de passe']++;
            }

            if ($this->option('dry-run')) {
                $this->stats['créés']++;

                continue;
            }

            try {
                $user = DB::transaction(fn () => $this->create($row, $email, $role, $hash));
            } catch (Throwable $e) {
                $this->stats['échecs']++;
                $this->problems[] = "{$email} : création impossible ({$e->getMessage()}).";

                continue;
            }

            $map[$id] = $user->id;
            $local->put($email, $user->id);
            $this->stats['créés']++;
        }

        if (! $this->option('dry-run')) {
            Storage::disk('local')->put(self::MAP_PATH, json_encode($map, JSON_PRETTY_PRINT));
        }

        $this->newLine();
        $this->table(['Résultat', 'Nombre'], collect($this->stats)->map(fn ($n, $k) => [$k, $n])->values()->all());
        if ($this->admins !== []) {
            $this->warn('Comptes admin'.($this->option('dry-run') ? ' qui seraient créés' : ' créés').' : '.implode(', ', $this->admins));
        }
        if ($this->stats['sans mot de passe'] > 0) {
            $this->line('Les comptes sans mot de passe devront passer par « Mot de passe oublié ».');
        }
        foreach ($this->problems as $problem) {
            $this->warn($problem);
        }
        if ($this->option('dry-run')) {
            $this->info('Simulation : rien n\'a été créé.');
        }

        return $this->stats['échecs'] > 0 ? self::FAILURE : self::SUCCESS;
    }

    /** @param array<string, mixed> $row */
    private function create(array $row, string $email, string $role, ?string $hash): User
    {
        $name = trim((string) ($row['name'] ?? '')) ?: Str::before($email, '@');
        $phone = trim((string) ($row['phone'] ?? '')) ?: trim((string) ($row['auth_phone'] ?? ''));

        $user = new User([
            'name' => Str::limit($name, 255, ''),
            'email' => $email,
            // Remplacé juste après par le hash Supabase ; sinon reste un mot de passe que personne ne connaît.
            'password' => Str::random(64),
            'phone' => Str::limit($phone, 20, ''),
        ]);
        // role / blocked ne sont pas remplissables en masse : on les pose explicitement.
        $user->forceFill([
            'role' => $role,
            'blocked' => (bool) ($row['blocked'] ?? false),
            'email_verified_at' => self::date($row['email_confirmed_at'] ?? null),
        ]);
        if ($created = self::date($row['created_at'] ?? null)) {
            $user->created_at = $created;
        }
        $user->save();

        // Écriture directe : le cast « hashed » refuserait un hash de coût différent (Supabase : 10).
        if ($hash !== null) {
            DB::table('users')->where('id', $user->id)->update(['password' => $hash]);
        }

        return $user;
    }

    /** Hash bcrypt Supabase ($2a$/$2b$) au format reconnu par PHP ($2y$, même algorithme), sinon null. */
    public static function bcrypt(mixed $hash): ?string
    {
        $hash = (string) $hash;
        if (! preg_match('#^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$#', $hash)) {
            return null;
        }

        return '$2y$'.substr($hash, 4);
    }

    private static function date(mixed $value): ?Carbon
    {
        try {
            return $value ? Carbon::parse((string) $value) : null;
        } catch (Throwable) {
            return null;
        }
    }

    /** @return array<string, int> */
    private function loadMap(): array
    {
        $json = Storage::disk('local')->get(self::MAP_PATH);

        return $json ? (array) json_decode($json, true) : [];
    }

    private function hidePassword(string $message): string
    {
        return (string) preg_replace('#(postgres(?:ql)?://[^:/@\s]+:)[^@\s]+@#i', '$1***@', $message);
    }
}
