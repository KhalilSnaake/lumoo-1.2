<?php

namespace App\Support;

use Closure;
use Normalizer;

/**
 * Format d'un nom de personne saisi (inscription, profil, connexion par code, admin, contact).
 *
 * Avant toute vérification, le nom est normalisé (self::normalize) :
 * - forme NFKC : lettres « pleine chasse » (Ｔ) et lettres mathématiques (𝐀) deviennent les lettres
 *   ordinaires, les espaces insécables deviennent des espaces ;
 * - tout blanc (retour à la ligne, tabulation, U+2028/2029, espace insécable ou idéographique…)
 *   devient UNE espace ASCII.
 * C'est cette forme normalisée qui est enregistrée (mutateurs de User et ContactMessage).
 *
 * Accepté : mots de lettres (au plus 2 signes diacritiques par lettre), un point en fin de mot
 * (« M. Traoré »), séparés par une espace ou par « - ' ’ » (éventuellement entourés d'une espace).
 * Chaque mot est écrit dans UNE seule écriture : latine, arabe ou N'Ko (celles des noms au Mali).
 * Un mot qui mélange les écritures (« Аwa » avec un A cyrillique) ou une autre écriture (cyrillique,
 * grec…) est refusé : c'est ainsi qu'on imite un nom ou un mot connu avec des lettres d'aspect identique.
 * Pas de Spoofchecker (extension intl) : sa règle « une seule écriture par texte » refuserait
 * « Moussa محمد », et cette liste fermée est plus stricte pour ce qui nous concerne.
 *
 * Refusé aussi : chiffres, crochets, parenthèses, « / », « : »… et un point collé à une lettre
 * (« site.com ») : un nom ne peut pas ressembler à un lien. Le nom est inséré dans les e-mails
 * (toujours via MailText, en plus de cette règle).
 *
 * Les noms déjà enregistrés (comptes importés, anciens comptes) restent valables en lecture et
 * ne bloquent pas l'enregistrement d'un profil : un nom renvoyé inchangé n'est pas revérifié ($current).
 */
final class PersonName
{
    private const WORD = "(?:\\pL\\pM{0,2})+\\.?";

    private const SEPARATOR = "(?: ?[-'’] ?| )";

    public const PATTERN = '/^'.self::WORD.'(?:'.self::SEPARATOR.self::WORD.')*$/u';

    /** Écritures acceptées, une seule par mot. */
    private const SCRIPTS = ['Latin', 'Arabic', 'Nko'];

    public const MESSAGE = 'Le nom ne peut contenir que des lettres, des espaces et les signes - \' .';

    public static function normalize(?string $name): string
    {
        $name = (string) $name;
        if (class_exists(Normalizer::class)) {
            $name = Normalizer::normalize($name, Normalizer::FORM_KC) ?: $name;
        }

        return trim((string) preg_replace('/[\s\p{Z}]+/u', ' ', $name));
    }

    public static function isValid(?string $name): bool
    {
        $name = self::normalize($name);

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120 || preg_match(self::PATTERN, $name) !== 1) {
            return false;
        }

        foreach (preg_split("/[ '’.-]+/u", $name, -1, PREG_SPLIT_NO_EMPTY) as $word) {
            $letters = (string) preg_replace('/\pM/u', '', $word);
            $oneScript = false;
            foreach (self::SCRIPTS as $script) {
                if (preg_match('/^\p{'.$script.'}+$/u', $letters) === 1) {
                    $oneScript = true;
                    break;
                }
            }
            if (! $oneScript) {
                return false;
            }
        }

        return true;
    }

    /** Règles Laravel : $presence = 'required', 'sometimes', 'nullable'… */
    public static function rules(string|array $presence, ?string $current = null): array
    {
        return [
            ...(array) $presence, 'string', 'min:2', 'max:120',
            function (string $attribute, mixed $value, Closure $fail) use ($current) {
                if (! is_string($value) || ($current !== null && $value === $current)) {
                    return;
                }
                if (! self::isValid($value)) {
                    $fail(self::MESSAGE);
                }
            },
        ];
    }

    /**
     * Valeur à enregistrer : forme normalisée, sauf si c'est le nom déjà en base renvoyé tel quel
     * (ancien nom hors format : il reste inchangé).
     */
    public static function forStorage(mixed $value, ?string $current): mixed
    {
        if (! is_string($value) || $value === $current) {
            return $value;
        }

        return self::normalize($value);
    }
}
