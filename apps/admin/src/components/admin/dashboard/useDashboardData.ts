// Chiffres d'une période et de la précédente. Changer de période annule la demande en cours ;
// les anciens chiffres restent affichés jusqu'à l'arrivée des nouveaux.
import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGetAdminOrdersPage, apiGetPeriodReport, errorMessage } from '@lumoo/core';
import type { Order, PeriodReport } from '@lumoo/core';
import type { Range } from './periods';
import { pointsByDay, pointsByHour, previousRange, unitOf, type Point, type Unit } from './series';

export interface DashboardData { report: PeriodReport; points: Point[]; unit: Unit; range: Range }

/** Toutes les commandes d'un jour, ou null si elles ne tiennent pas sur une page (200) ou en cas d'échec. */
async function ordersOfDay(day: string): Promise<Order[] | null> {
  try {
    const { orders, pageCount } = await apiGetAdminOrdersPage({ page: 1, perPage: 200, from: day, to: day });
    return pageCount > 1 ? null : orders;
  } catch {
    return null;
  }
}

async function load(range: Range, signal: AbortSignal): Promise<DashboardData> {
  const before = previousRange(range);
  const unit = unitOf(range);
  if (unit === 'hour') {
    const [report, today, yesterday] = await Promise.all([apiGetPeriodReport(range.from, range.to, signal), ordersOfDay(range.from), ordersOfDay(before.from)]);
    if (today) return { report, unit, range, points: pointsByHour(today, yesterday, range, before) };
    return { report, unit: 'day', range, points: pointsByDay(report.byDay, null, 'day') };
  }
  const [report, previous] = await Promise.all([
    apiGetPeriodReport(range.from, range.to, signal),
    // Sans elle, le graphique s'affiche quand même, sans la courbe grise.
    apiGetPeriodReport(before.from, before.to, signal).catch(() => null),
  ]);
  return { report, unit, range, points: pointsByDay(report.byDay, previous?.byDay ?? null, unit) };
}

/** `activity` change quand les commandes changent : les chiffres sont alors relus ('' = pas encore connu). */
export function useDashboardData(range: Range, activity: string) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    load(range, controller.signal)
      .then((d) => { if (!controller.signal.aborted) { setData(d); setError(''); } })
      .catch((err) => { if (!controller.signal.aborted) setError(errorMessage(err, 'Les chiffres ne peuvent pas être chargés.')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [range, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  const knownActivity = useRef(activity);
  useEffect(() => {
    if (knownActivity.current && knownActivity.current !== activity) reload();
    knownActivity.current = activity;
  }, [activity, reload]);

  return { data, loading, error, reload };
}
