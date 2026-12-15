import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { fmtChange } from '../format';
import { change } from './series';

/** Évolution par rapport à la période précédente : flèche, signe et couleur (jamais la couleur seule). */
export default function Change({ current, previous, onDark = false }: { current: number; previous: number; onDark?: boolean }) {
  const ratio = change(current, previous);
  if (ratio === null) return <span className={cn('text-[0.8125rem] leading-snug', onDark ? 'text-white/80' : 'text-ink-soft')}>Aucune donnée comparative</span>;
  const flat = Math.abs(ratio) < 0.0005;
  const Icon = flat ? Minus : ratio > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn(
      'inline-flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-0.5 text-xs font-semibold tabular-nums',
      flat ? (onDark ? 'bg-white/15 text-white' : 'bg-slate-100 text-ink-soft')
        : ratio > 0 ? 'bg-primary-light text-green-800' : 'bg-danger-light text-red-800',
    )}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {flat ? 'Stable' : fmtChange(ratio)}
    </span>
  );
}
