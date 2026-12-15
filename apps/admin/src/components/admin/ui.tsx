// Briques d'affichage de la console d'administration (en-tête de page, chiffres clés, tableaux…).
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { OrderStatus } from '@lumoo/core';
import { cn } from '../../utils/cn';
import { fmt, fmtDateTime, fmtMoney } from './format';
import { statusLabels } from './shared';

export { fmt, fmtDateTime, fmtMoney };

/** Date locale au format AAAA-MM-JJ. */
export const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const fieldClass =
  'min-h-11 rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15';

export function Page({ children }: { children: ReactNode }) {
  return <div className="space-y-5 p-4 sm:p-6 xl:px-7">{children}</div>;
}

export function PageHeader({ title, count, description, actions }: { title: string; count?: number; description?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold leading-tight tracking-[-0.01em] text-ink sm:text-[1.875rem]">
          {title}
          {count !== undefined && (
            <span className="rounded-lg bg-primary-light px-2.5 py-0.5 text-sm font-semibold tabular-nums tracking-normal text-primary">{fmt(count)}</span>
          )}
        </h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Button({
  variant = 'secondary',
  icon: Icon,
  className,
  children,
  ...props
}: { variant?: 'primary' | 'secondary'; icon?: LucideIcon } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        variant === 'primary' ? 'bg-primary text-white hover:bg-primary-hover' : 'border border-line bg-white text-ink hover:bg-slate-50',
        className,
      )}
      {...props}
    >
      {Icon && <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0" />}
      {children}
    </button>
  );
}

export function Panel({ title, action, className, children }: { title?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-2xl border border-line bg-white shadow-soft', className)}>
      {title && (
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 px-5 pt-4">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { label, bg, color, icon: Icon } = statusLabels[status];
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold', bg, color)}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export function Avatar({ name, src, className }: { name: string; src?: string; className?: string }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toLocaleUpperCase() || '?';
  return (
    <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary-soft text-sm font-extrabold text-primary', className)}>
      {src?.startsWith('http') ? <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" /> : initials}
    </span>
  );
}

/** Filtres rapides au-dessus d'un tableau. */
export function FilterTabs<T extends string>({ value, onChange, options, label }: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="hide-scrollbar relative flex gap-1 overflow-x-auto p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-bold transition-colors duration-150',
            value === o.value ? 'bg-primary text-white' : 'text-ink-soft hover:bg-slate-100 hover:text-ink',
          )}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={cn('rounded-full px-2 py-0.5 text-xs tabular-nums', value === o.value ? 'bg-white/20' : 'bg-slate-100 text-ink')}>{fmt(o.count)}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder, className }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={cn('relative min-w-0', className)}>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-soft" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={cn(fieldClass, 'w-full pl-10 pr-11')} />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Effacer la recherche" className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center text-ink-soft hover:text-ink">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, message, action }: { icon: LucideIcon; title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-ink-soft">
        <Icon aria-hidden="true" className="h-6 w-6" />
      </span>
      <p className="mt-3 font-bold text-ink">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-ink-soft">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Pages à afficher : 1 … 4 5 6 … 12. */
function pageWindow(page: number, count: number): (number | 'gap')[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const start = Math.max(2, Math.min(page - 1, count - 4));
  const end = Math.min(count - 1, Math.max(page + 1, 5));
  const out: (number | 'gap')[] = [1];
  if (start > 2) out.push('gap');
  for (let p = start; p <= end; p++) out.push(p);
  if (end < count - 1) out.push('gap');
  out.push(count);
  return out;
}

export function Pagination({ page, pageCount, total, pageSize, itemLabel, onChange }: {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  /** Au pluriel : « commandes ». */
  itemLabel: string;
  onChange: (page: number) => void;
}) {
  if (total === 0) return null;
  const arrow = 'flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-ink hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
      <p className="text-sm text-ink-soft">
        <strong className="text-ink">{fmt((page - 1) * pageSize + 1)}–{fmt(Math.min(page * pageSize, total))}</strong> sur <strong className="text-ink">{fmt(total)}</strong> {itemLabel}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" className={arrow} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Page précédente"><ChevronLeft aria-hidden="true" className="h-4 w-4" /></button>
          {pageWindow(page, pageCount).map((p, i) => p === 'gap' ? (
            <span key={`g${i}`} aria-hidden="true" className="hidden px-1 text-ink-soft sm:inline">…</span>
          ) : (
            <button
              key={p}
              type="button"
              aria-label={`Page ${p}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onChange(p)}
              className={cn('h-11 min-w-11 cursor-pointer rounded-xl px-2 text-sm font-bold tabular-nums', p === page ? 'bg-primary text-white' : 'hidden text-ink hover:bg-slate-100 sm:block')}
            >
              {p}
            </button>
          ))}
          <button type="button" className={arrow} disabled={page >= pageCount} onClick={() => onChange(page + 1)} aria-label="Page suivante"><ChevronRight aria-hidden="true" className="h-4 w-4" /></button>
        </div>
      )}
    </nav>
  );
}

export const thClass = 'px-4 py-3 text-left text-xs font-bold text-ink-soft';
export const tdClass = 'px-4 py-3 align-middle';
