// Ce qui demande une action maintenant, quelle que soit la période. Rien à faire = rien d'affiché.
import { useState } from 'react';
import { ArrowRight, Bike, ClipboardCheck, Mail, PackageX } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { fmt } from '../format';

export interface AlertCounts { toConfirm: number; withoutCourier: number; soldOut: number; unreadMessages: number }
type Key = keyof AlertCounts;

/** Par priorité : d'abord ce qui bloque une commande. */
const ALERTS: { key: Key; icon: LucideIcon; text: (n: number) => string; action: (n: number) => string }[] = [
  { key: 'toConfirm', icon: ClipboardCheck, text: (n) => `${fmt(n)} commande${n > 1 ? 's' : ''} à confirmer`, action: (n) => (n > 1 ? 'Confirmer les commandes' : 'Confirmer la commande') },
  { key: 'withoutCourier', icon: Bike, text: (n) => `${fmt(n)} commande${n > 1 ? 's' : ''} sans livreur`, action: () => 'Affecter un livreur' },
  { key: 'soldOut', icon: PackageX, text: (n) => `${fmt(n)} produit${n > 1 ? 's' : ''} en rupture de stock`, action: () => 'Consulter les stocks' },
  { key: 'unreadMessages', icon: Mail, text: (n) => `${fmt(n)} message${n > 1 ? 's' : ''} non lu${n > 1 ? 's' : ''}`, action: () => 'Lire les messages' },
];
const VISIBLE = 2;

export default function OperationalAlerts({ counts, onOpen }: { counts: AlertCounts; onOpen: (key: Key) => void }) {
  const [all, setAll] = useState(false);
  const alerts = ALERTS.filter((a) => counts[a.key] > 0);
  if (alerts.length === 0) return null;
  const shown = all ? alerts : alerts.slice(0, VISIBLE);
  const hidden = alerts.length - VISIBLE;
  return (
    <section aria-label="À traiter">
      <ul className={cn('grid gap-3', shown.length > 1 && 'lg:grid-cols-2')}>
        {shown.map(({ key, icon: Icon, text, action }) => (
          <li key={key} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-[#fcd9a0] bg-[#fffaeb] px-3.5 py-2.5 sm:flex-nowrap">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-warning-light text-amber-800"><Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.8} /></span>
            <p className="min-w-0 flex-1 text-sm font-semibold">{text(counts[key])}</p>
            <button type="button" onClick={() => onOpen(key)} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-primary px-3.5 text-[0.8125rem] font-semibold text-white transition-colors duration-200 hover:bg-primary-hover max-sm:w-full">
              {action(counts[key])}
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-1 min-h-11 cursor-pointer text-sm font-semibold text-primary hover:underline">
          {all ? 'Réduire' : hidden > 1 ? `Voir les ${hidden} autres alertes` : "Voir l'autre alerte"}
        </button>
      )}
    </section>
  );
}
