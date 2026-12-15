// Calculs des courbes et des évolutions. Aucune valeur n'est estimée : tout vient des commandes réelles.
import type { Order, PeriodReport, User } from '@lumoo/core';
import { addDays, bamakoDay, bamakoHour, countDays, fmtDay } from '../format';
import type { Range } from './periods';

type Day = PeriodReport['byDay'][number];
export interface Value { revenue: number; orders: number }
export interface Point extends Value {
  /** Texte complet (info-bulle, tableau) et texte court (axe). */
  label: string;
  tick: string;
  /** Même position dans la période précédente ; null si elle n'a pas pu être chargée. */
  previous: (Value & { label: string }) | null;
}
export type Unit = 'hour' | 'day' | 'week' | 'month';

/** Par heure pour un jour, par jour jusqu'à 2 mois, par semaine jusqu'à 6 mois, puis par mois. */
export function unitOf(range: Range): Unit {
  const days = countDays(range.from, range.to);
  return days === 1 ? 'hour' : days <= 62 ? 'day' : days <= 184 ? 'week' : 'month';
}

const sum = (days: Value[]): Value => days.reduce((t, d) => ({ revenue: t.revenue + d.revenue, orders: t.orders + d.orders }), { revenue: 0, orders: 0 });
const short = (day: string) => fmtDay(day, { day: 'numeric', month: 'short' });

/** Regroupe les jours ; la période précédente suit les mêmes positions, jour pour jour. */
export function pointsByDay(days: Day[], previousDays: Day[] | null, unit: Unit): Point[] {
  const groups = new Map<string, number[]>();
  days.forEach((d, i) => {
    const key = unit === 'week' ? String(Math.floor(i / 7)) : unit === 'month' ? d.date.slice(0, 7) : d.date;
    groups.set(key, [...(groups.get(key) ?? []), i]);
  });
  const spanLabel = (g: Day[]) => {
    const [first, last] = [g[0].date, g[g.length - 1].date];
    return first === last ? fmtDay(first, { weekday: 'long', day: 'numeric', month: 'long' }) : `${short(first)} – ${short(last)}`;
  };
  return [...groups.values()].map((indexes) => {
    const group = indexes.map((i) => days[i]);
    const before = previousDays ? indexes.map((i) => previousDays[i]).filter(Boolean) : [];
    return {
      ...sum(group),
      label: unit === 'month' ? fmtDay(group[0].date, { month: 'long', year: 'numeric' }) : spanLabel(group),
      tick: unit === 'month' ? fmtDay(group[0].date, { month: 'short' }) : short(group[0].date),
      previous: before.length ? { ...sum(before), label: spanLabel(before) } : null,
    };
  });
}

/** Une journée heure par heure, à partir de ses commandes (annulées exclues, comme dans l'API). */
export function pointsByHour(orders: Order[], previousOrders: Order[] | null, range: Range, previous: Range): Point[] {
  const perHour = (list: Order[]) => {
    const hours: Value[] = Array.from({ length: 24 }, () => ({ revenue: 0, orders: 0 }));
    for (const o of list) {
      if (o.status === 'annulee') continue;
      const h = hours[bamakoHour(o.createdAt)];
      h.revenue += o.totalPrice;
      h.orders += 1;
    }
    return hours;
  };
  const now = perHour(orders);
  const before = previousOrders && perHour(previousOrders);
  // Aujourd'hui : on s'arrête à l'heure en cours, le reste de la journée n'est pas « zéro vente ».
  const until = range.to === bamakoDay() ? bamakoHour(new Date().toISOString()) + 1 : 24;
  return now.slice(0, until).map((v, h) => ({
    ...v,
    label: `${short(range.from)}, ${h} h – ${h + 1} h`,
    tick: `${h} h`,
    previous: before && { ...before[h], label: `${short(previous.from)}, ${h} h – ${h + 1} h` },
  }));
}

export const previousRange = ({ from, to }: Range): Range => {
  const n = countDays(from, to);
  return { from: addDays(from, -n), to: addDays(from, -1) };
};

/** Clients inscrits, aux mêmes positions que les points du graphique. */
export function newClientsSeries(users: User[], days: Day[], unit: Unit): number[] {
  const perDay = new Map<string, number>();
  for (const u of users) {
    if (u.role !== 'client') continue;
    const day = bamakoDay(u.createdAt);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  return pointsByDay(days.map((d) => ({ date: d.date, revenue: 0, orders: perDay.get(d.date) ?? 0 })), null, unit).map((p) => p.orders);
}

/** Évolution (0.128 = +12,8 %), ou null s'il n'y a rien à comparer (période précédente à zéro). */
export const change = (current: number, previous: number): number | null => (previous > 0 ? (current - previous) / previous : null);

/** Haut d'axe « rond », divisé en 4. */
export function niceMax(max: number): number {
  if (max <= 4) return 4;
  const step = max / 4;
  const pow = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= step && Number.isInteger(s)) ?? 10 * pow;
  return nice * 4;
}

/**
 * Courbe lissée passant par chaque point (interpolation monotone : elle ne dépasse jamais les
 * valeurs réelles, ni au-dessus ni en dessous).
 */
export function smoothPath(p: [number, number][]): string {
  if (p.length === 0) return '';
  const n = p.length;
  const slope = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0] || 1));
  const tangent = p.map((_, i) => {
    if (i === 0) return slope[0] ?? 0;
    if (i === n - 1) return slope[n - 2];
    const [a, b] = [slope[i - 1], slope[i]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const r = (v: number) => Math.round(v * 10) / 10;
  return p.slice(1).reduce((d, [x, y], i) => {
    const [x0, y0] = p[i];
    const third = (x - x0) / 3;
    return `${d}C${r(x0 + third)},${r(y0 + tangent[i] * third)} ${r(x - third)},${r(y - tangent[i + 1] * third)} ${r(x)},${r(y)}`;
  }, `M${r(p[0][0])},${r(p[0][1])}`);
}
