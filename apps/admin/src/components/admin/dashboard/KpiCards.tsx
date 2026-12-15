// Les quatre chiffres clés. Le chiffre d'affaires domine.
import type { ReactNode } from 'react';
import { ShoppingBag, ShoppingBasket, Users } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PeriodTotals } from '@lumoo/core';
import { fmt } from '../format';
import Change from './Change';
import type { Point } from './series';
import Sparkline from './Sparkline';

function Fcfa({ amount, unitClass }: { amount: number; unitClass: string }) {
  return <>{fmt(amount)}<span className={unitClass}>&nbsp;FCFA</span></>;
}

function StatCard({ icon: Icon, label, children, current, previous, trend }: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  current: number;
  previous: number;
  trend: (number | null)[];
}) {
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary"><Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} /></span>
        <h2 className="text-sm font-semibold leading-tight text-ink-soft">{label}</h2>
      </div>
      <p className="mt-4 whitespace-nowrap text-[1.75rem] font-extrabold leading-none tracking-[-0.01em] tabular-nums text-ink">{children}</p>
      <div className="mt-auto flex min-h-10 items-end justify-between gap-3 pt-4">
        <Change current={current} previous={previous} />
        <Sparkline values={trend} className="h-8 w-[72px] shrink-0 text-[#16a34a]" />
      </div>
    </article>
  );
}

export default function KpiCards({ totals, previous, points, newClients }: {
  totals: PeriodTotals;
  previous: PeriodTotals;
  points: Point[];
  /** Inscriptions aux mêmes positions que `points` (vide si inconnu). */
  newClients: number[];
}) {
  return (
    <section aria-label="Chiffres clés" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,36fr)_minmax(0,22fr)_minmax(0,21fr)_minmax(0,21fr)]">
      <article className="relative flex min-h-[172px] min-w-0 flex-col overflow-hidden rounded-2xl bg-primary p-5 text-white sm:p-6">
        <Sparkline area values={points.map((p) => p.revenue)} className="absolute bottom-0 right-0 h-[76px] w-[46%] text-[#86efac]" />
        <h2 className="relative text-sm font-semibold text-white/85">Chiffre d'affaires</h2>
        <p className="relative mt-3 whitespace-nowrap text-[2rem] font-extrabold leading-none tracking-[-0.01em] tabular-nums min-[1440px]:text-4xl">
          <Fcfa amount={totals.revenue} unitClass="text-lg font-bold tracking-normal text-white/85" />
        </p>
        <div className="relative mt-auto flex w-[50%] flex-col items-start gap-1.5 pt-4">
          <Change onDark current={totals.revenue} previous={previous.revenue} />
          {previous.revenue > 0 && <span className="text-[0.8125rem] text-white/85">vs période précédente</span>}
        </div>
      </article>

      <StatCard icon={ShoppingBag} label="Commandes" current={totals.orders} previous={previous.orders} trend={points.map((p) => p.orders)}>{fmt(totals.orders)}</StatCard>
      <StatCard icon={ShoppingBasket} label="Panier moyen" current={totals.averageBasket} previous={previous.averageBasket} trend={points.map((p) => (p.orders ? p.revenue / p.orders : null))}>
        <Fcfa amount={totals.averageBasket} unitClass="text-sm font-bold tracking-normal text-ink-soft" />
      </StatCard>
      <StatCard icon={Users} label="Nouveaux clients" current={totals.newClients} previous={previous.newClients} trend={newClients}>{fmt(totals.newClients)}</StatCard>
    </section>
  );
}
