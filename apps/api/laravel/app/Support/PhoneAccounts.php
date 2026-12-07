<?php

namespace App\Support;

use App\Models\DeviceToken;
use App\Models\Order;
use App\Models\PhoneVerification;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Comptes liés à un numéro de téléphone prouvé par un code WhatsApp.
 *
 * Règle centrale : un numéro n'appartient à un compte qu'une fois VÉRIFIÉ (users.phone_verified_at).
 * Un compte dont le numéro a seulement été saisi (inscription, admin) n'est jamais ouvert par un code :
 * quelqu'un a pu taper le numéro d'un autre.
 */
final class PhoneAccounts
{
    public const DEFAULT_NAME = 'Client Lumoo';

    /**
     * Vérifie et consomme le code reçu par WhatsApp (usage unique, durée courte, 5 essais).
     * Renvoie ['verified' => true] ou ['verified' => false, 'attempts_left' => n] ;
     * code expiré, absent ou trop d'essais : ValidationException sur `code`.
     * Verrou de ligne : deux requêtes simultanées ne peuvent pas utiliser le même code.
     *
     * Le code ne prouve le numéro qu'à cet instant : rien n'est gardé comme « numéro vérifié » ici.
     * C'est l'appelant qui, si la suite est acceptée, pose users.phone_verified_at.
     *
     * Les erreurs sont levées APRÈS la transaction : levées dedans, elles annuleraient l'effacement
     * du code (rollback) et le 6ᵉ essai resterait possible.
     */
    public static function consumeCode(string $phone, #[\SensitiveParameter] string $code): array
    {
        $result = DB::transaction(function () use ($phone, $code) {
            $record = PhoneVerification::where('phone', $phone)->lockForUpdate()->first();

            if (! $record?->code_hash || ! $record->code_expires_at || $record->code_expires_at->isPast()) {
                return ['error' => 'Code expiré. Demandez un nouveau code.'];
            }

            if ($record->attempts >= PhoneVerification::MAX_ATTEMPTS) {
                $record->update(['code_hash' => null, 'code_expires_at' => null]);

                return ['error' => 'Trop d\'essais. Demandez un nouveau code.'];
            }

            if (! hash_equals($record->code_hash, PhoneVerification::hashCode($phone, $code))) {
                $record->increment('attempts');

                return ['verified' => false, 'attempts_left' => max(0, PhoneVerification::MAX_ATTEMPTS - $record->attempts)];
            }

            // Le code ne sert qu'une fois.
            $record->update(['code_hash' => null, 'code_expires_at' => null, 'attempts' => 0]);

            return ['verified' => true];
        });

        if (isset($result['error'])) {
            throw ValidationException::withMessages(['code' => $result['error']]);
        }

        return $result;
    }

    /** Code faux : message prêt à afficher sous le champ, avec les essais restants. */
    public static function wrongCodeMessage(int $attemptsLeft): string
    {
        return $attemptsLeft > 0
            ? "Code incorrect. Il vous reste {$attemptsLeft} essai".($attemptsLeft > 1 ? 's' : '').'.'
            : 'Code incorrect. Demandez un nouveau code.';
    }

    /**
     * Compte du numéro (déjà prouvé par le code) : celui dont le numéro est VÉRIFIÉ, sinon un
     * nouveau compte client sans e-mail ni mot de passe utilisable. Un compte dont le numéro est
     * seulement saisi n'est jamais renvoyé.
     */
    public static function findOrCreate(string $phone, ?string $name): User
    {
        if ($user = User::findByVerifiedPhone($phone)) {
            return $user;
        }

        try {
            $user = new User([
                'name' => $name ?: self::DEFAULT_NAME,
                'email' => null,
                // Mot de passe aléatoire, jamais communiqué : la connexion se fait par code.
                'password' => Str::password(40),
                'phone' => $phone,
            ]);
            $user->has_password = false;
            $user->phone_verified_at = now();
            $user->save(); // rôle par défaut : client

            return $user->refresh(); // valeurs par défaut de la base (adresse, avatar… à '')
        } catch (UniqueConstraintViolationException) {
            // Deux connexions simultanées pour le même numéro : l'autre a créé le compte.
            return User::findByVerifiedPhone($phone) ?? throw new \RuntimeException('Compte introuvable.');
        }
    }

    /**
     * Le titulaire d'un compte (connecté) prouve ce numéro par code : il devient le numéro vérifié du
     * compte. Si un compte créé par code (sans e-mail, client, non bloqué) possède déjà ce numéro,
     * la même personne prouve les deux : ses commandes, appareils et notifications sont rattachés
     * au compte connecté, puis le compte téléphone vide est supprimé (une seule transaction).
     * Tout autre compte possédant ce numéro : refus.
     */
    public static function attachToUser(User $user, string $phone): User
    {
        return DB::transaction(function () use ($user, $phone) {
            $other = User::where('phone', $phone)
                ->whereNotNull('phone_verified_at')
                ->whereKeyNot($user->getKey())
                ->lockForUpdate()
                ->first();

            if ($other) {
                $mergeable = $other->email === null
                    && $other->role === User::ROLE_CLIENT
                    && ! $other->blocked;

                if (! $mergeable) {
                    throw ValidationException::withMessages([
                        'phone' => 'Ce numéro est déjà vérifié sur un autre compte. Contactez Lumoo.',
                    ]);
                }

                // Écritures directes : pas d'événement « commande modifiée » ni de notification.
                Order::where('user_id', $other->id)->toBase()->update(['user_id' => $user->id]);
                DeviceToken::where('user_id', $other->id)->toBase()->update(['user_id' => $user->id]);
                DB::table('notifications')
                    ->where('notifiable_type', $other->getMorphClass())
                    ->where('notifiable_id', $other->id)
                    ->update(['notifiable_id' => $user->id]);

                $other->tokens()->delete();
                DB::table('sessions')->where('user_id', $other->id)->delete();
                $other->delete();
            }

            $user->phone = $phone;
            $user->phone_verified_at = now();
            $user->save();

            return $user;
        });
    }
}
