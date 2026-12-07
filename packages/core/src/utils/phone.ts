/**
 * Numéros de téléphone : Mali par défaut, autres pays au choix (clients de la diaspora, pays voisins).
 * Format enregistré par l'API : international sans espace (« +22370112233 », « +33612345678 »).
 * Mêmes règles côté API : App\Support\PhoneNumber.
 */

export interface PhoneCountry {
  /** Code ISO à 2 lettres (« ML »). */
  iso: string;
  name: string;
  /** Indicatif sans « + » (« 223 »). */
  dial: string;
  /** Nombre de chiffres du numéro sans l'indicatif. */
  min: number;
  max: number;
  /** Découpage à l'affichage (« 77 123 45 67 ») ; sans lui, paires de chiffres. */
  groups?: number[];
}

export const MALI: PhoneCountry = { iso: 'ML', name: 'Mali', dial: '223', min: 8, max: 8 };

const OTHER_COUNTRIES: PhoneCountry[] = [
  { iso: 'DZ', name: 'Algérie', dial: '213', min: 9, max: 9, groups: [3, 2, 2, 2] },
  { iso: 'DE', name: 'Allemagne', dial: '49', min: 10, max: 11 },
  { iso: 'SA', name: 'Arabie saoudite', dial: '966', min: 9, max: 9, groups: [2, 3, 4] },
  { iso: 'BE', name: 'Belgique', dial: '32', min: 8, max: 9, groups: [3, 2, 2, 2] },
  { iso: 'BJ', name: 'Bénin', dial: '229', min: 10, max: 10 },
  { iso: 'BF', name: 'Burkina Faso', dial: '226', min: 8, max: 8 },
  { iso: 'CM', name: 'Cameroun', dial: '237', min: 9, max: 9, groups: [1, 2, 2, 2, 2] },
  { iso: 'CN', name: 'Chine', dial: '86', min: 11, max: 11, groups: [3, 4, 4] },
  { iso: 'CI', name: "Côte d'Ivoire", dial: '225', min: 10, max: 10 },
  { iso: 'AE', name: 'Émirats arabes unis', dial: '971', min: 9, max: 9, groups: [2, 3, 4] },
  { iso: 'ES', name: 'Espagne', dial: '34', min: 9, max: 9, groups: [3, 3, 3] },
  { iso: 'US', name: 'États-Unis / Canada', dial: '1', min: 10, max: 10, groups: [3, 3, 4] },
  { iso: 'FR', name: 'France', dial: '33', min: 9, max: 9, groups: [1, 2, 2, 2, 2] },
  { iso: 'GH', name: 'Ghana', dial: '233', min: 9, max: 9, groups: [2, 3, 4] },
  { iso: 'GN', name: 'Guinée', dial: '224', min: 9, max: 9, groups: [3, 2, 2, 2] },
  { iso: 'IT', name: 'Italie', dial: '39', min: 9, max: 11 },
  { iso: 'MA', name: 'Maroc', dial: '212', min: 9, max: 9, groups: [1, 2, 2, 2, 2] },
  { iso: 'MR', name: 'Mauritanie', dial: '222', min: 8, max: 8 },
  { iso: 'NE', name: 'Niger', dial: '227', min: 8, max: 8 },
  { iso: 'NG', name: 'Nigeria', dial: '234', min: 10, max: 10, groups: [3, 3, 4] },
  { iso: 'CD', name: 'RD Congo', dial: '243', min: 9, max: 9, groups: [3, 3, 3] },
  { iso: 'GB', name: 'Royaume-Uni', dial: '44', min: 10, max: 10, groups: [4, 6] },
  { iso: 'SN', name: 'Sénégal', dial: '221', min: 9, max: 9, groups: [2, 3, 2, 2] },
  { iso: 'TG', name: 'Togo', dial: '228', min: 8, max: 8 },
  { iso: 'TN', name: 'Tunisie', dial: '216', min: 8, max: 8, groups: [2, 3, 3] },
  { iso: 'TR', name: 'Turquie', dial: '90', min: 10, max: 10, groups: [3, 3, 2, 2] },
];

/** Pays proposés : le Mali d'abord, puis l'ordre alphabétique. */
export const PHONE_COUNTRIES: PhoneCountry[] = [MALI, ...OTHER_COUNTRIES];

/** Drapeau en emoji (« 🇲🇱 ») à partir du code ISO. */
export function countryFlag(iso: string): string {
  return String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export interface ParsedPhone {
  /** Pays reconnu, ou null pour un indicatif hors de la liste. */
  country: PhoneCountry | null;
  /** Chiffres sans l'indicatif (pour un pays inconnu : tous les chiffres). */
  national: string;
}

/**
 * Découpe un numéro saisi ou enregistré. « 70112233 » et « 22370112233 » sont maliens ; un numéro
 * d'un autre pays commence par « + » ou « 00 ». Null si le texte ne ressemble pas à un numéro.
 */
export function parsePhone(raw: string | null | undefined): ParsedPhone | null {
  const text = (raw ?? '').trim();
  let digits = text.replace(/\D/g, '');
  if (!digits) return null;

  if (!text.startsWith('+') && !text.startsWith('00')) {
    if (/^\d{8}$/.test(digits)) return { country: MALI, national: digits };
    if (/^223\d{8}$/.test(digits)) return { country: MALI, national: digits.slice(3) };
    return null;
  }

  if (!text.startsWith('+')) digits = digits.slice(2);
  // L'indicatif le plus long d'abord : « 1 » ne doit pas avaler un autre indicatif.
  const country = [...PHONE_COUNTRIES]
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((c) => digits.startsWith(c.dial));
  return country ? { country, national: digits.slice(country.dial.length) } : { country: null, national: digits };
}

/** Numéro complet et cohérent avec son pays → forme enregistrée (« +22370112233 »), sinon null. */
export function tryNormalizePhone(raw: string | null | undefined): string | null {
  const parsed = parsePhone(raw);
  if (!parsed) return null;
  const { country, national } = parsed;
  if (country) {
    return national.length >= country.min && national.length <= country.max ? `+${country.dial}${national}` : null;
  }
  // Indicatif hors liste : règle internationale (8 à 15 chiffres, indicatif compris).
  return /^[1-9]\d{7,14}$/.test(national) ? `+${national}` : null;
}

export const INVALID_PHONE_MESSAGE = 'Saisissez un numéro de téléphone complet (vérifiez le pays et le nombre de chiffres).';

/** Le numéro saisi est complet (bouton « Recevoir le code » actif, formulaire envoyable). */
export function isValidPhone(raw: string | null | undefined): boolean {
  return tryNormalizePhone(raw) !== null;
}

const pairs = (digits: string) => digits.match(/.{1,2}/g) ?? [];

/**
 * Chiffres découpés pour la lecture : groupes du pays, sinon paires (« 70 11 22 33 »). Marche aussi
 * pendant la frappe (« 77 12 » puis « 77 123 ») : le découpage ne saute pas en fin de saisie.
 */
export function groupDigits(national: string, country: PhoneCountry | null): string {
  const groups = country?.groups;
  if (!groups) return pairs(national).join(' ');
  const parts: string[] = [];
  let i = 0;
  for (const g of groups) {
    if (i >= national.length) break;
    parts.push(national.slice(i, i + g));
    i += g;
  }
  return [...parts, ...pairs(national.slice(i))].join(' ');
}

/**
 * Affichage d'un numéro, le même partout (site et mobile) : « +223 70 00 00 01 », « +33 6 12 34 56 78 ».
 * Le stockage ne change pas (+22370000001). Un texte qui n'est pas un numéro est rendu tel quel.
 */
export function formatPhone(phone: string | null | undefined): string {
  const raw = (phone ?? '').trim();
  const parsed = parsePhone(raw);
  if (!parsed || !tryNormalizePhone(raw)) return raw;
  if (!parsed.country) return `+${parsed.national}`;
  return `+${parsed.country.dial} ${groupDigits(parsed.national, parsed.country)}`;
}
