// Jours fermés (fêtes, fermetures) : aucun créneau proposé ce jour-là.
import { useState, type FormEvent } from 'react';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { apiCreateDeliveryClosure, apiDeleteDeliveryClosure, errorMessage } from '@lumoo/core';
import type { DeliveryClosure, DeliveryConfig } from '@lumoo/core';
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../console';
import { Field, Input } from '../form';
import { Button, EmptyState, Panel } from '../ui';
import { RowAction, WEEKDAYS } from './shared';

/** « Lundi 8 février 2027 » à partir de « 2027-02-08 ». */
function longDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`);
  const day = WEEKDAYS[(d.getUTCDay() + 6) % 7];
  return `${day} ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}`;
}

export default function ClosuresSection({ config, onChanged }: { config: DeliveryConfig; onChanged: () => void }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setBusy(true);
    try {
      await apiCreateDeliveryClosure(date, reason.trim());
      showToast(`${longDate(date)} : fermé.`);
      setDate('');
      setReason('');
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le jour n’a pas pu être fermé.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c: DeliveryClosure) => {
    if (!(await confirm({ title: `Rouvrir le ${longDate(c.date)} ?`, message: 'Les créneaux de ce jour seront de nouveau proposés.', confirmLabel: 'Rouvrir' }))) return;
    try {
      await apiDeleteDeliveryClosure(c.id);
      showToast('Jour rouvert.');
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le jour n’a pas pu être rouvert.'), 'error');
    }
  };

  return (
    <Panel title="Jours fermés">
      <form onSubmit={add} className="grid gap-3 border-b border-line px-5 pb-4 pt-2 sm:grid-cols-[200px_1fr_auto] sm:items-end">
        <Field id="closure-date" label="Date" required><Input type="date" min={today} value={date} onChange={setDate} /></Field>
        <Field id="closure-reason" label="Raison (pour l'équipe)"><Input value={reason} onChange={setReason} maxLength={120} placeholder="Tabaski" /></Field>
        <Button type="submit" variant="primary" icon={Plus} disabled={busy || !date}>Fermer ce jour</Button>
      </form>
      {config.closures.length === 0 ? (
        <EmptyState icon={CalendarOff} title="Aucun jour fermé à venir" message="Ajoutez les fêtes et fermetures : aucun créneau ne sera proposé ces jours-là." />
      ) : (
        <ul className="divide-y divide-line">
          {config.closures.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
              <span><span className="font-bold text-ink">{longDate(c.date)}</span>{c.reason && <span className="text-ink-soft"> · {c.reason}</span>}</span>
              <RowAction icon={Trash2} label="Rouvrir" srLabel={`Rouvrir le ${longDate(c.date)}`} danger onClick={() => void remove(c)} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
