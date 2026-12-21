// État commun de la console d'administration : onglet ouvert, compteurs du menu, confirmations.
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { DashboardStats, OrderStatus } from '@lumoo/core';
import { useModalDialog } from '../../hooks/useModalDialog';
import type { Tab } from './shared';

/** Filtres transmis à l'ouverture d'un onglet (ex. « commandes à confirmer » depuis le tableau de bord). */
export interface TabParams {
  search?: string;
  status?: OrderStatus;
  withoutLivreur?: boolean;
  soldOut?: boolean;
  /** Fiche livreur à ouvrir. */
  livreurId?: string;
  /** Commandes à livrer ce jour-là (AAAA-MM-JJ), depuis le planning de livraison. */
  slotDate?: string;
}

interface ConsoleState {
  navigate: (tab: Tab, params?: TabParams) => void;
  stats: DashboardStats | null;
  /** À appeler après un changement de commande : met à jour les compteurs du menu. */
  refreshStats: () => void;
}

export const ConsoleContext = createContext<ConsoleState | null>(null);

export function useConsole() {
  const ctx = useContext(ConsoleContext);
  if (!ctx) throw new Error('useConsole doit être utilisé dans la console admin');
  return ctx;
}

// ─── Confirmation (remplace la fenêtre grise du navigateur) ───

interface ConfirmOptions {
  title: string;
  message?: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
}

const ConfirmContext = createContext<{ ask: (o: ConfirmOptions) => Promise<boolean>; open: boolean } | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const ask = useCallback((o: ConfirmOptions) => new Promise<boolean>((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setOptions(o);
  }), []);

  const answer = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={{ ask, open: options !== null }}>
      {children}
      {options && <ConfirmDialog options={options} onAnswer={answer} />}
    </ConfirmContext.Provider>
  );
}

function ConfirmDialog({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const ref = useModalDialog<HTMLDivElement>(true, () => onAnswer(false), cancelRef);
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div aria-hidden="true" className="absolute inset-0 bg-ink/50" onClick={() => onAnswer(false)} />
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={options.message ? 'confirm-message' : undefined}
        className="relative w-full max-w-sm animate-fade-in rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex gap-4">
          {options.danger && (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700">
              <AlertTriangle aria-hidden="true" className="h-5 w-5" />
            </span>
          )}
          <div>
            <h2 id="confirm-title" className="text-base font-extrabold text-ink">{options.title}</h2>
            {options.message && <p id="confirm-message" className="mt-1.5 text-sm leading-relaxed text-ink-soft">{options.message}</p>}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button ref={cancelRef} type="button" onClick={() => onAnswer(false)} className="min-h-11 cursor-pointer rounded-xl border border-line px-4 text-sm font-bold text-ink hover:bg-slate-50">
            Retour
          </button>
          <button
            type="button"
            onClick={() => onAnswer(true)}
            className={`min-h-11 cursor-pointer rounded-xl px-4 text-sm font-bold text-white ${options.danger ? 'bg-red-700 hover:bg-red-800' : 'bg-primary hover:bg-primary-hover'}`}
          >
            {options.confirmLabel ?? 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** `if (await confirm({ title: 'Supprimer ?' , danger: true })) …` */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm doit être utilisé dans la console admin');
  return ctx.ask;
}

/** Vrai tant qu'une confirmation est affichée : les fenêtres du dessous lui laissent le clavier. */
export function useConfirmOpen() {
  return useContext(ConfirmContext)?.open ?? false;
}
