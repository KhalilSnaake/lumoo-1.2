import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { bamakoDay, countDays } from '../format';
import { Button, fieldClass } from '../ui';
import { MAX_DAYS, PERIODS, rangeLabel, rangeOf, type Period, type Range } from './periods';

/** Choix de la période : bouton compact et menu. */
export default function DateRangePicker({ period, range, onChange }: {
  period: Period;
  range: Range;
  onChange: (period: Period, range: Range) => void;
}) {
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState<Range | null>(null);
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const today = bamakoDay();
  const label = PERIODS.find((p) => p.value === period)!.label;

  const close = (focusButton = true) => {
    setOpen(false);
    setCustom(null);
    setError('');
    if (focusButton) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    rootRef.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
    const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) close(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const onKey = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    e.preventDefault();
    items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
  };

  const choose = (p: Period) => {
    if (p === 'custom') { setCustom(range); return; }
    onChange(p, rangeOf(p));
    close();
  };

  const apply = (e: FormEvent) => {
    e.preventDefault();
    if (!custom?.from || !custom.to) { setError('Choisissez les deux dates.'); return; }
    if (custom.from > custom.to) { setError('La date de début doit venir avant la date de fin.'); return; }
    if (custom.to > today) { setError("La date de fin ne peut pas dépasser aujourd'hui."); return; }
    if (countDays(custom.from, custom.to) > MAX_DAYS) { setError('Un an maximum.'); return; }
    onChange('custom', custom);
    close();
  };

  return (
    <div ref={rootRef} className="relative min-w-0" onKeyDown={onKey}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        aria-label={`Période : ${label}, ${rangeLabel(range)}`}
        className="flex min-h-11 max-w-full cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold shadow-soft transition-colors duration-200 hover:border-slate-300"
      >
        <CalendarDays aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={1.8} />
        <span className="truncate">{period === 'custom' ? rangeLabel(range) : label}</span>
        {period !== 'custom' && <span className="hidden whitespace-nowrap font-medium text-ink-soft md:inline">{rangeLabel(range)}</span>}
        <ChevronDown aria-hidden="true" className={cn('h-4 w-4 shrink-0 text-ink-soft transition-transform duration-200', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-2 w-72 max-w-[calc(100vw-2rem)] animate-fade-in rounded-2xl border border-line bg-white p-2 shadow-lift sm:left-auto sm:right-0">
          <div role="menu" aria-label="Période">
            {PERIODS.map((p) => {
              const checked = custom ? p.value === 'custom' : p.value === period;
              return (
                <button
                  key={p.value}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  onClick={() => choose(p.value)}
                  className={cn('flex min-h-11 w-full cursor-pointer items-center justify-between rounded-xl px-3 text-left text-sm transition-colors duration-200', checked ? 'bg-primary-light font-semibold text-primary' : 'hover:bg-background')}
                >
                  {p.label}
                  {checked && <Check aria-hidden="true" className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
          {custom && (
            <form onSubmit={apply} noValidate className="mt-2 border-t border-divider px-1 pb-1 pt-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[0.8125rem] font-semibold text-ink-soft">
                  Du
                  <input type="date" autoFocus value={custom.from} max={custom.to || today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className={cn(fieldClass, 'mt-1 w-full min-w-0 px-2')} />
                </label>
                <label className="text-[0.8125rem] font-semibold text-ink-soft">
                  Au
                  <input type="date" value={custom.to} min={custom.from} max={today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className={cn(fieldClass, 'mt-1 w-full min-w-0 px-2')} />
                </label>
              </div>
              {error && <p role="alert" className="mt-2 text-[0.8125rem] font-semibold text-error">{error}</p>}
              <Button type="submit" variant="primary" className="mt-3 w-full">Appliquer</Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
