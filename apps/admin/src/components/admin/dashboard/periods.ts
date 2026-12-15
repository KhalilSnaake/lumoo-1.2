// Périodes du tableau de bord, calculées sur le jour de Bamako.
import { addDays, bamakoDay, fmtDay } from '../format';

export type Period = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'lastMonth' | 'year' | 'custom';
export interface Range { from: string; to: string }

export const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: "Aujourd'hui" },
  { value: 'yesterday', label: 'Hier' },
  { value: '7d', label: '7 derniers jours' },
  { value: '30d', label: '30 derniers jours' },
  { value: 'month', label: 'Ce mois' },
  { value: 'lastMonth', label: 'Mois dernier' },
  { value: 'year', label: 'Cette année' },
  { value: 'custom', label: 'Période personnalisée' },
];

/** Limite de l'API (ReportController::MAX_DAYS). */
export const MAX_DAYS = 366;

export function rangeOf(period: Exclude<Period, 'custom'>, today = bamakoDay()): Range {
  const monthStart = `${today.slice(0, 7)}-01`;
  switch (period) {
    case 'today': return { from: today, to: today };
    case 'yesterday': { const d = addDays(today, -1); return { from: d, to: d }; }
    case '7d': return { from: addDays(today, -6), to: today };
    case '30d': return { from: addDays(today, -29), to: today };
    case 'month': return { from: monthStart, to: today };
    case 'lastMonth': { const to = addDays(monthStart, -1); return { from: `${to.slice(0, 7)}-01`, to }; }
    case 'year': return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

export function rangeLabel({ from, to }: Range): string {
  const end = fmtDay(to, { day: 'numeric', month: 'short', year: 'numeric' });
  return from === to ? end : `${fmtDay(from, { day: 'numeric', month: 'short', ...(from.slice(0, 4) !== to.slice(0, 4) && { year: 'numeric' }) })} – ${end}`;
}
