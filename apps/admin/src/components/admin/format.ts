// Nombres, montants et dates de la console : français, FCFA, heure de Bamako.
const ZONE = 'Africa/Bamako';
const number = new Intl.NumberFormat('fr-FR');
const compactNumber = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });
const signedPercent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 });

/** L'espace fine des milliers (U+202F) est presque invisible dans cette police : espace insécable normale. */
const readable = (s: string) => s.replace(/\u202f/g, '\u00a0');

export const fmt = (n: number) => readable(number.format(n));
/** 12 500 FCFA */
export const fmtMoney = (n: number) => `${fmt(n)}\u00a0FCFA`;
export const fmtCompact = (n: number) => readable(compactNumber.format(n));
/** 0.128 → +12,8 % */
export const fmtChange = (ratio: number) => readable(signedPercent.format(ratio));
/** 0.69 → 69 % */
export const fmtShare = (ratio: number) => readable(percent.format(ratio));

const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: ZONE });
const dayMonthYear = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: ZONE });
const clock = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: ZONE });
/** 14 h 30 */
export const fmtTime = (iso: string) => clock.format(new Date(iso)).replace(':', ' h ');
/** 15 déc. 2026 */
export const fmtDate = (iso: string) => dayMonthYear.format(new Date(iso));
/** 15 déc. 2026 à 14 h 30 */
export const fmtDateTime = (iso: string) => `${fmtDate(iso)} à ${fmtTime(iso)}`;
export const fmtShortDate = (iso: string) => dayMonth.format(new Date(iso));
/** Heure (0 à 23) à Bamako. */
export const bamakoHour = (iso: string) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: ZONE }).format(new Date(iso)));

// ─── Jours au format AAAA-MM-JJ (celui de l'API) ───
const isoFormat = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ZONE });
/** Jour d'un instant, à Bamako. */
export const bamakoDay = (d: Date | string = new Date()) => isoFormat.format(new Date(d));

const asUtc = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number) => {
  const d = asUtc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
/** Nombre de jours, bornes comprises. */
export const countDays = (from: string, to: string) => Math.round((asUtc(to).getTime() - asUtc(from).getTime()) / 86_400_000) + 1;
/** Écrit un jour AAAA-MM-JJ en français. */
export const fmtDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' }).format(asUtc(day));
