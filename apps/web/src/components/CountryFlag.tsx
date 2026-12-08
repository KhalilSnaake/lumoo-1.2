import {
  type FlagComponent,
  AE, BE, BF, BJ, CD, CI, CM, CN, DE, DZ, ES, FR, GB, GH, GN, IT, MA, ML, MR, NE, NG, SA, SN, TG, TN, TR, US,
} from 'country-flag-icons/react/3x2';

/**
 * Drapeaux en SVG (rendus partout, y compris Windows qui n'affiche pas les drapeaux emoji).
 * Seuls les pays de PHONE_COUNTRIES (packages/core/src/utils/phone.ts) sont importés : ~14 Ko en tout.
 */
const FLAGS: Record<string, FlagComponent> = {
  AE, BE, BF, BJ, CD, CI, CM, CN, DE, DZ, ES, FR, GB, GH, GN, IT, MA, ML, MR, NE, NG, SA, SN, TG, TN, TR, US,
};

/** Drapeau décoratif 24×16 (le nom du pays est donné à côté, en texte ou en aria-label). */
export default function CountryFlag({ iso, className = '' }: { iso: string; className?: string }) {
  const Flag = FLAGS[iso];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex h-4 w-6 shrink-0 overflow-hidden rounded-sm bg-gray-200 shadow-sm ring-1 ring-black/10 ${className}`}
    >
      {Flag ? <Flag className="h-full w-full" /> : null}
    </span>
  );
}
