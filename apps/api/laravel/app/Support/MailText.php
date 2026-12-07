<?php

namespace App\Support;

use Illuminate\Support\HtmlString;
use Normalizer;

/**
 * Donnée saisie par un utilisateur (nom, objet…) insérée dans un e-mail (MailMessage).
 *
 * Les lignes d'un MailMessage passent par Blade PUIS par Markdown : un nom
 * « [Cliquez ici](https://site-pirate) » deviendrait un vrai lien dans le mail Lumoo. Ici :
 * - forme NFKC (« ：» pleine chasse → « : », « ．» → « . », lettres mathématiques → lettres) ;
 *   caractères invisibles / de mise en page (U+200B, bidi…) et zones privées retirés ;
 * - tout blanc (retours à la ligne compris) → une espace : pas de nouveau bloc Markdown ;
 * - adresses web désamorcées SANS dépendre d'un début de mot : tout « . » entre deux lettres ou
 *   chiffres devient « [.] » (« evil.example/login », « _https://a.b », « 1https://a.b ») et tout
 *   « : » collé à un mot et suivi d'un caractère devient « [:] » (« https[:]//… », « mailto[:]… ») ;
 *   les messageries ne les transforment plus en liens ;
 * - caractères actifs en Markdown et en HTML écrits en références numériques (&#91;…) : Markdown
 *   les affiche sans les interpréter, et la partie texte brut du mail (que Laravel décode avec
 *   html_entity_decode) les montre tels quels, sans « \ » parasite.
 *
 * Le résultat est du HTML sûr : il s'utilise dans une ligne construite par self::line() (HtmlString,
 * que Blade n'échappe pas une seconde fois). Pour l'objet du mail (en-tête, ni HTML ni Markdown) :
 * self::subject(). À appliquer à TOUTE donnée utilisateur, jamais au texte écrit par Lumoo.
 */
final class MailText
{
    /** Caractères écrits en référence numérique : Markdown (lien, image, mise en forme, bloc) et HTML. */
    private const ACTIVE = ['\\', '`', '*', '_', '[', ']', '(', ')', '!', '#', '|', '~', '{', '}', '<', '>', '&', '"', '='];

    private const DOT = "\u{E000}";

    private const COLON = "\u{E001}";

    /** Donnée utilisateur → fragment HTML sûr (voir la classe). */
    public static function plain(?string $text): string
    {
        $text = self::defuse($text, self::DOT, self::COLON);

        $out = '';
        foreach (mb_str_split($text) as $char) {
            $out .= match (true) {
                $char === self::DOT => '&#91;.&#93;',
                $char === self::COLON => '&#91;:&#93;',
                in_array($char, self::ACTIVE, true) => '&#'.mb_ord($char).';',
                default => $char,
            };
        }

        return $out;
    }

    /**
     * Ligne de mail : texte Lumoo (échappé normalement) dont les {clés} sont remplacées par les
     * données utilisateur neutralisées. Ex. MailText::line('Bonjour {name},', ['name' => $user->name]).
     */
    public static function line(string $lumooText, array $values = []): HtmlString
    {
        $replace = [];
        foreach ($values as $key => $value) {
            $replace['{'.$key.'}'] = self::plain(is_scalar($value) ? (string) $value : null);
        }

        return new HtmlString(strtr(e($lumooText), $replace));
    }

    /** Donnée utilisateur dans l'objet d'un mail : une ligne, adresses désamorcées, longueur bornée. */
    public static function subject(?string $text, int $max = 120): string
    {
        return mb_strimwidth(self::defuse($text, '[.]', '[:]'), 0, $max, '…');
    }

    private static function defuse(?string $text, string $dot, string $colon): string
    {
        $text = (string) $text;
        if (! mb_check_encoding($text, 'UTF-8')) {
            $text = mb_convert_encoding($text, 'UTF-8', 'UTF-8');
        }
        if (class_exists(Normalizer::class)) {
            $text = Normalizer::normalize($text, Normalizer::FORM_KC) ?: $text;
        }
        // Points « idéographiques » que certaines messageries prennent pour un point de domaine.
        $text = str_replace(['。', '｡', '︒'], '.', $text);
        // Invisibles (U+200B, U+2060, bidi…), caractères de contrôle et zone privée : retirés.
        $text = (string) preg_replace('/[\p{Cf}\p{Co}\x{0000}-\x{0008}\x{000B}\x{000E}-\x{001F}\x{007F}]/u', '', $text);
        $text = trim((string) preg_replace('/[\s\p{Z}]+/u', ' ', $text));

        $text = (string) preg_replace('/(?<=[\pL\pN])\.(?=[\pL\pN])/u', $dot, $text);

        return (string) preg_replace('/(?<=[\pL\pN]):(?=\S)/u', $colon, $text);
    }
}
