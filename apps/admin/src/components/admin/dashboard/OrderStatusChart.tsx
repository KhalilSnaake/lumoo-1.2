// État des commandes : anneau et légende. Chaque ligne ouvre la liste filtrée sur ce statut.
import { useState } from 'react';
import type { OrderStatus, PeriodTotals } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { fmt, fmtShare } from '../format';
import { statusLabels } from '../shared';
import { Panel } from '../ui';

/** Du plus avancé au moins avancé ; couleurs de la charte (violet pour « En préparation »). */
const SEGMENTS: { status: OrderStatus; color: string }[] = [
  { status: 'livree', color: '#16a34a' },
  { status: 'en_livraison', color: '#3b82f6' },
  { status: 'en_preparation', color: '#8b5cf6' },
  { status: 'confirmee', color: '#06b6d4' },
  { status: 'en_attente', color: '#f59e0b' },
  { status: 'annulee', color: '#ef4444' },
];
const R = 66;
const TURN = 2 * Math.PI * R;
const GAP = 4;

export default function OrderStatusChart({ byStatus, totals, onSelect, className }: {
  byStatus: Record<OrderStatus, number>;
  totals: PeriodTotals;
  onSelect: (status: OrderStatus) => void;
  className?: string;
}) {
  const [active, setActive] = useState<OrderStatus | null>(null);
  const rows = SEGMENTS.map((s) => ({ ...s, n: byStatus[s.status] ?? 0 }));
  const total = rows.reduce((t, r) => t + r.n, 0);
  const filled = rows.filter((r) => r.n > 0);
  const gap = filled.length > 1 ? GAP : 0;
  let start = 0;
  const arcs = filled.map((r) => {
    const length = (r.n / total) * TURN;
    const arc = { ...r, start, length: Math.max(1, length - gap) };
    start += length;
    return arc;
  });
  const focus = rows.find((r) => r.status === active && r.n > 0);
  const billable = total - totals.cancelled;

  return (
    <Panel title="État des commandes" className={cn('flex flex-col', className)}>
      <div className="flex flex-1 flex-col items-center justify-center gap-x-5 gap-y-3 px-5 pb-3 pt-2 sm:flex-row xl:flex-col min-[1800px]:flex-row">
        <div className="relative h-[156px] w-[156px] shrink-0">
          <svg aria-hidden="true" viewBox="0 0 168 168" className="h-full w-full -rotate-90 animate-chart-in">
            <circle cx="84" cy="84" r={R} fill="none" className="stroke-line" strokeWidth={total ? 0 : 16} />
            {arcs.map((a) => (
              <circle
                key={a.status} cx="84" cy="84" r={R} fill="none" stroke={a.color}
                strokeWidth={active === a.status ? 21 : 16}
                strokeDasharray={`${a.length} ${TURN - a.length}`} strokeDashoffset={-a.start}
                onPointerEnter={() => setActive(a.status)} onPointerLeave={() => setActive(null)} onClick={() => onSelect(a.status)}
                className={cn('cursor-pointer transition-[stroke-width,opacity] duration-200', active && active !== a.status && 'opacity-40')}
              />
            ))}
          </svg>
          {/* Au survol, le centre détaille le statut pointé. */}
          <p className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-3xl font-extrabold leading-none tabular-nums">{fmt(focus ? focus.n : total)}</span>
            <span className="mt-1 max-w-[96px] text-[0.8125rem] leading-tight text-ink-soft">{focus ? `${statusLabels[focus.status].label} (${fmtShare(focus.n / total)})` : total > 1 ? 'Commandes' : 'Commande'}</span>
          </p>
        </div>

        <ul className="w-full min-w-0 flex-1 xl:flex-none min-[1800px]:flex-1">
          {rows.map(({ status, color, n }) => (
            <li key={status}>
              <button
                type="button" onClick={() => onSelect(status)}
                onPointerEnter={() => setActive(status)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(status)} onBlur={() => setActive(null)}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 text-left text-sm transition-colors duration-200 hover:bg-background sm:min-h-8"
              >
                <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="min-w-0 flex-1 truncate">{statusLabels[status].label}</span>
                <span className="font-semibold tabular-nums">{fmt(n)}</span>
                <span className="w-11 text-right text-[0.8125rem] tabular-nums text-ink-soft">{fmtShare(total ? n / total : 0)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="mx-5 flex items-center justify-between gap-3 border-t border-divider py-3.5 text-sm text-ink-soft">
        Taux de livraison, hors annulées
        <strong className="font-bold tabular-nums text-ink">{billable > 0 ? fmtShare(totals.delivered / billable) : '–'}</strong>
      </p>
    </Panel>
  );
}
