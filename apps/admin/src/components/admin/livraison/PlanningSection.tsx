// Planning d'un jour : pour chaque créneau, places prises / capacité, et accès aux commandes.
import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ListOrdered, RefreshCw, WifiOff } from 'lucide-react';
import { apiGetDeliveryPlanning, errorMessage } from '@lumoo/core';
import type { DeliveryPlanning } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { Skeleton, SkeletonGroup, repeat } from '../../Skeleton';
import { useConsole } from '../console';
import { Button, EmptyState, fieldClass, Panel } from '../ui';
import { Warning } from './shared';

export default function PlanningSection() {
  const { navigate } = useConsole();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [planning, setPlanning] = useState<DeliveryPlanning | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPlanning(await apiGetDeliveryPlanning(date));
    } catch (err) {
      setError(errorMessage(err, 'Le planning ne peut pas être chargé.'));
    } finally {
      setLoading(false);
    }
  }, [date]);
  useEffect(() => { void load(); }, [load]);

  const total = planning?.slots.reduce((n, s) => n + s.taken, 0) ?? 0;

  return (
    <Panel
      title="Planning du jour"
      action={(
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            Jour <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={fieldClass} />
          </label>
          <Button icon={RefreshCw} onClick={() => void load()} disabled={loading}>Actualiser</Button>
        </div>
      )}
    >
      <div className="space-y-3 p-5 pt-3">
        {planning?.closed != null && <Warning>Jour fermé{planning.closed ? ` : ${planning.closed}` : ''}. Aucun créneau n'est proposé aux clients.</Warning>}
        {error ? (
          <EmptyState icon={WifiOff} title="Planning indisponible" message={error} action={<Button onClick={() => void load()}>Réessayer</Button>} />
        ) : !planning ? (
          <SkeletonGroup label="Chargement du planning…" className="space-y-2">{repeat(3, (i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</SkeletonGroup>
        ) : planning.slots.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Aucun créneau ce jour-là" message="Les créneaux se règlent dans l'onglet « Créneaux »." />
        ) : (
          <>
            <p className="text-sm text-ink-soft"><span className="font-bold text-ink">{total}</span> commande{total > 1 ? 's' : ''} prévue{total > 1 ? 's' : ''} sur ce jour (annulées non comptées).</p>
            <ul className={cn('space-y-2 transition-opacity duration-150', loading && 'opacity-60')}>
              {planning.slots.map((s) => {
                const ratio = s.capacity ? Math.min(1, s.taken / s.capacity) : 0;
                const full = s.capacity != null && s.taken >= s.capacity;
                return (
                  <li key={`${s.slot_id}-${s.start}`} className="rounded-xl border border-line px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-bold text-ink">
                        {s.label}
                        {!s.is_active && <span className="ml-2 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-ink-soft">Suspendu</span>}
                        {full && <span className="ml-2 rounded-lg bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800">Complet</span>}
                      </p>
                      <p className="text-sm tabular-nums text-ink">
                        <span className="font-extrabold">{s.taken}</span>
                        {s.capacity != null ? ` / ${s.capacity} places` : ' commande(s), sans limite'}
                      </p>
                    </div>
                    {s.capacity != null && (
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                        <div className={cn('h-full origin-left rounded-full', full ? 'bg-red-600' : ratio >= 0.8 ? 'bg-amber-500' : 'bg-primary')} style={{ transform: `scaleX(${ratio})` }} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <Button icon={ListOrdered} onClick={() => navigate('commandes', { slotDate: date })}>Voir les commandes de ce jour</Button>
          </>
        )}
      </div>
    </Panel>
  );
}
