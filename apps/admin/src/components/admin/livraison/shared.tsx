// Briques communes de l'onglet Livraison.
import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { cn } from '../../../utils/cn';

export const WEEKDAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];

/** Champ numérique : '' → null (« vide = sans »), sinon un entier ≥ 0. */
export const toNullableInt = (v: string): number | null => (v.trim() === '' ? null : Math.max(0, Math.round(Number(v))));
export const intOrEmpty = (v: number | null | undefined): string => (v == null ? '' : String(v));

/** « 2 h », « 1 h 30 », « 45 min ». */
export function fmtMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

/** Interrupteur accessible (role="switch"), cible de 44 px. */
export function Switch({ checked, onChange, label, disabled = false }: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Lu par les lecteurs d'écran (« Activer la zone Centre »). */
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className={cn('relative h-7 w-12 rounded-full transition-colors duration-200', checked ? 'bg-primary' : 'bg-gray-300')}>
        <span className={cn('absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform duration-200 motion-reduce:transition-none', checked && 'translate-x-5')} />
      </span>
    </button>
  );
}

/** Ligne de réglage : titre, explication, et l'interrupteur à droite. */
export function SwitchRow({ title, hint, checked, onChange, disabled }: {
  title: string;
  hint: ReactNode;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-line px-4 py-3">
      <div className="min-w-0">
        <p className="font-bold text-ink">{title}</p>
        <p className="mt-0.5 text-sm text-ink-soft">{hint}</p>
      </div>
      <Switch checked={checked} onChange={onChange} label={title} disabled={disabled} />
    </div>
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2 rounded-xl border border-amber-300 bg-warning-light px-3.5 py-3 text-sm font-semibold text-amber-900">
      <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Petit bouton texte + icône (Modifier, Supprimer) avec une cible de 44 px. */
export function RowAction({ icon: Icon, label, onClick, danger = false, srLabel }: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  label: string;
  onClick: () => void;
  danger?: boolean;
  /** Libellé complet pour les lecteurs d'écran (« Modifier la zone Centre »). */
  srLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={srLabel}
      className={cn(
        'inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-sm font-bold transition-colors duration-150',
        danger ? 'text-error hover:bg-red-50' : 'text-primary hover:bg-primary-soft',
      )}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      {label && <span>{label}</span>}
    </button>
  );
}
