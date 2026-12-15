// Évolution des ventes : période choisie et période précédente. Survol, doigt ou flèches du clavier = détail.
import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChartLine, Table2 } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { fmt, fmtCompact, fmtMoney } from '../format';
import { Panel, tdClass, thClass } from '../ui';
import Change from './Change';
import { niceMax, smoothPath, type Point } from './series';
import { useElementSize } from './useElementSize';

type Measure = 'revenue' | 'orders';
const PAD = { top: 12, right: 12, bottom: 30, left: 52 };
/** En dessous, une courbe laisserait croire à une tendance : on montre des barres. */
const FEW_SALES = 3;

function Segmented<T extends string>({ label, value, onChange, options }: {
  label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string; icon?: typeof Table2 }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-background p-1">
      {options.map(({ value: v, label: text, icon: Icon }) => (
        <button
          key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)} aria-label={Icon ? text : undefined} title={Icon ? text : undefined}
          className={cn('relative flex h-9 cursor-pointer items-center justify-center rounded-lg px-3 text-[0.8125rem] font-semibold transition-colors duration-200 after:absolute after:-inset-y-1 after:inset-x-0', value === v ? 'bg-white text-primary shadow-soft ring-1 ring-line' : 'text-ink-soft hover:text-ink')}
        >
          {Icon ? <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.8} /> : text}
        </button>
      ))}
    </div>
  );
}

export default function SalesChart({ points, className }: { points: Point[]; className?: string }) {
  const [measure, setMeasure] = useState<Measure>('revenue');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const hasPrevious = points.some((p) => p.previous && p.previous.orders > 0);

  return (
    <Panel
      title="Évolution des ventes"
      className={cn('flex flex-col', className)}
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Valeur affichée" value={measure} onChange={setMeasure} options={[{ value: 'revenue', label: 'Montant' }, { value: 'orders', label: 'Commandes' }]} />
          <Segmented label="Présentation" value={view} onChange={setView} options={[{ value: 'chart', label: 'Vue graphique', icon: ChartLine }, { value: 'table', label: 'Vue tableau', icon: Table2 }]} />
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 pt-2 text-[0.8125rem] text-ink-soft">
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-[3px] w-5 rounded-full bg-[#16a34a]" />Période actuelle</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="w-5 border-t-2 border-dashed border-slate-400" />Période précédente{!hasPrevious && ' : aucune vente'}</span>
      </div>
      {view === 'table' ? <SalesTable points={points} /> : <Plot key={points.length} points={points} measure={measure} hasPrevious={hasPrevious} />}
    </Panel>
  );
}

function Plot({ points, measure, hasPrevious }: { points: Point[]; measure: Measure; hasPrevious: boolean }) {
  const { ref, width, height } = useElementSize<HTMLDivElement>();
  const gradient = useId();
  const [active, setActive] = useState<number | null>(null);

  const inner = { w: Math.max(0, width - PAD.left - PAD.right), h: height - PAD.top - PAD.bottom };
  const top = niceMax(Math.max(0, ...points.flatMap((p) => [p[measure], p.previous?.[measure] ?? 0])));
  const slot = inner.w / points.length;
  const x = (i: number) => PAD.left + slot * (i + 0.5);
  const y = (v: number) => PAD.top + inner.h * (1 - v / top);
  const base = y(0);
  const bars = points.filter((p) => p[measure] > 0).length <= FEW_SALES;
  const barWidth = Math.min(28, Math.max(6, slot * 0.55));
  const current = points.map((p, i): [number, number] => [x(i), y(p[measure])]);
  const before = points.flatMap((p, i): [number, number][] => (p.previous ? [[x(i), y(p.previous[measure])]] : []));
  const line = smoothPath(current);
  // Une date tous les n points pour qu'elles ne se touchent pas.
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(inner.w / 72))));
  const shown = active === null ? undefined : points[Math.min(active, points.length - 1)];

  const pointAt = (e: PointerEvent<HTMLDivElement>) => {
    const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / slot);
    setActive(Math.min(points.length - 1, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent) => {
    const last = points.length - 1;
    const next = { ArrowRight: Math.min(last, (active ?? -1) + 1), ArrowLeft: Math.max(0, (active ?? last + 1) - 1), Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  };

  return (
    <div className="flex flex-1 flex-col px-3 pb-3 pt-2 sm:px-5">
      <div
        ref={ref}
        tabIndex={0}
        role="group"
        aria-label="Graphique des ventes. Flèches gauche et droite pour lire chaque valeur ; la vue tableau donne toutes les valeurs."
        onPointerMove={pointAt}
        onPointerDown={pointAt}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={onKey}
        className="relative min-h-[300px] flex-1 touch-pan-y rounded-xl"
      >
        {width > 0 && (
          <svg aria-hidden="true" width={width} height={height} className="absolute inset-0 text-xs">
            <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#16a34a" stopOpacity="0.22" /><stop offset="1" stopColor="#16a34a" stopOpacity="0" /></linearGradient></defs>
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <line x1={PAD.left} x2={width - PAD.right} y1={y((top / 4) * i)} y2={y((top / 4) * i)} className={i === 0 ? 'stroke-line' : 'stroke-divider'} />
                <text x={PAD.left - 10} y={y((top / 4) * i) + 4} textAnchor="end" className="fill-ink-soft tabular-nums">{fmtCompact((top / 4) * i)}</text>
              </g>
            ))}
            {points.map((p, i) => i % every === 0 && <text key={i} x={x(i)} y={height - 8} textAnchor="middle" className="fill-ink-soft">{p.tick}</text>)}
            {shown && active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={base} className="stroke-slate-300" strokeDasharray="3 3" />}

            {hasPrevious && <path d={smoothPath(before)} fill="none" className="stroke-slate-400" strokeWidth="2" strokeDasharray="5 5" strokeLinecap="round" />}
            {/* La clé relance l'apparition quand la valeur affichée change. */}
            <g key={measure} className="animate-chart-in">
              {bars ? points.map((p, i) => p[measure] > 0 && (
                <path key={i} d={`M${x(i) - barWidth / 2},${base}V${y(p[measure]) + 5}q0,-5 5,-5h${barWidth - 10 > 0 ? barWidth - 10 : 0}q5,0 5,5V${base}Z`} fill="#16a34a" />
              )) : (
                <>
                  <path d={`${line}L${x(points.length - 1)},${base}L${x(0)},${base}Z`} fill={`url(#${gradient})`} />
                  <path d={line} fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  {points.length <= 14 && current.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="3.5" fill="#fff" stroke="#16a34a" strokeWidth="2" />)}
                </>
              )}
            </g>
            {shown && active !== null && !bars && <circle cx={x(active)} cy={y(shown[measure])} r="5" fill="#16a34a" stroke="#fff" strokeWidth="2" />}
          </svg>
        )}

        {shown && active !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-52 rounded-xl bg-primary-dark p-3 text-white shadow-lift"
            style={x(active) < width / 2 ? { left: x(active) + 12 } : { right: width - x(active) + 12 }}
          >
            <p className="text-xs text-white/80 first-letter:uppercase">{shown.label}</p>
            <p className="mt-1 text-base font-bold tabular-nums">{fmtMoney(shown.revenue)}</p>
            <p className="text-[0.8125rem] text-white/90">{fmt(shown.orders)} commande{shown.orders > 1 ? 's' : ''}</p>
            {shown.previous && (
              <div className="mt-2 border-t border-white/15 pt-2">
                <p className="mb-1.5 text-xs text-white/80">Avant ({shown.previous.label}) : {measure === 'revenue' ? fmtMoney(shown.previous.revenue) : fmt(shown.previous.orders)}</p>
                <Change onDark current={shown[measure]} previous={shown.previous[measure]} />
              </div>
            )}
          </div>
        )}
        {points.every((p) => p.orders === 0) && <p className="pointer-events-none absolute inset-0 flex items-center justify-center pl-12 text-sm font-semibold text-ink-soft">Aucune vente sur cette période</p>}
      </div>
      <p aria-live="polite" className="sr-only">{shown && `${shown.label} : ${fmtMoney(shown.revenue)}, ${shown.orders} commande${shown.orders > 1 ? 's' : ''}`}</p>
    </div>
  );
}

function SalesTable({ points }: { points: Point[] }) {
  return (
    <div tabIndex={0} role="region" aria-label="Ventes de la période, en tableau" className="mt-3 max-h-[360px] overflow-auto rounded-b-2xl border-t border-divider">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-background">
          <tr><th className={thClass}>Période</th><th className={cn(thClass, 'text-right')}>Commandes</th><th className={cn(thClass, 'text-right')}>Montant</th><th className={cn(thClass, 'text-right')}>Période précédente</th></tr>
        </thead>
        <tbody className="divide-y divide-divider">
          {points.map((p) => (
            <tr key={p.label}>
              <td className={cn(tdClass, 'first-letter:uppercase')}>{p.label}</td>
              <td className={cn(tdClass, 'text-right tabular-nums')}>{fmt(p.orders)}</td>
              <td className={cn(tdClass, 'whitespace-nowrap text-right font-semibold tabular-nums')}>{fmtMoney(p.revenue)}</td>
              <td className={cn(tdClass, 'whitespace-nowrap text-right tabular-nums text-ink-soft')}>{p.previous ? fmtMoney(p.previous.revenue) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
