// Créneaux de la semaine (modèles répétés chaque semaine), groupés par jour.
import { useState } from 'react';
import { CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { apiCreateDeliverySlots, apiDeleteDeliverySlot, apiUpdateDeliverySlot, errorMessage } from '@lumoo/core';
import type { DeliveryConfig, DeliverySlotTemplate } from '@lumoo/core';
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../console';
import { CheckField, Field, FormModal, Input, Select } from '../form';
import { Button, EmptyState, Panel } from '../ui';
import { fmtMinutes, intOrEmpty, RowAction, Switch, toNullableInt, WEEKDAYS } from './shared';

export default function SlotsSection({ config, onChanged }: { config: DeliveryConfig; onChanged: () => void }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<DeliverySlotTemplate | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const defaultLead = config.settings.slot_lead_minutes;

  const update = async (slot: DeliverySlotTemplate, values: Partial<DeliverySlotTemplate>, success: string) => {
    setBusy(true);
    try {
      await apiUpdateDeliverySlot(slot.id, values);
      showToast(success);
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le créneau n’a pas pu être modifié.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (slot: DeliverySlotTemplate) => {
    if (!(await confirm({
      title: `Supprimer le créneau ${WEEKDAYS[slot.weekday - 1].toLowerCase()} ${slot.starts_at} – ${slot.ends_at} ?`,
      message: 'Les commandes déjà prises sur ce créneau le gardent. Pour le suspendre sans le supprimer, désactivez-le.',
      confirmLabel: 'Supprimer',
      danger: true,
    }))) return;
    try {
      await apiDeleteDeliverySlot(slot.id);
      showToast('Créneau supprimé.');
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le créneau n’a pas pu être supprimé.'), 'error');
    }
  };

  return (
    <Panel
      title="Créneaux de la semaine"
      action={<Button variant="primary" icon={Plus} onClick={() => setForm('new')}>Ajouter un créneau</Button>}
    >
      {!config.settings.slots_enabled && (
        <p className="mx-5 mb-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-sm text-ink-soft">
          Les créneaux sont désactivés dans les réglages : vous pouvez les préparer, les clients ne les verront qu'après activation.
        </p>
      )}
      {config.slots.length === 0 ? (
        <EmptyState icon={CalendarClock} title="Aucun créneau" message="Ajoutez par exemple 8 h – 10 h, 14 h – 16 h et 17 h – 19 h du lundi au samedi." />
      ) : (
        <div className="divide-y divide-line">
          {WEEKDAYS.map((day, i) => {
            const slots = config.slots.filter((s) => s.weekday === i + 1);
            return (
              <section key={day} aria-label={day} className="grid gap-2 px-5 py-3 sm:grid-cols-[120px_1fr]">
                <h3 className="pt-2.5 font-bold text-ink">{day}</h3>
                {slots.length === 0 ? (
                  <p className="pt-2.5 text-sm text-ink-soft">Pas de livraison</p>
                ) : (
                  <ul className="space-y-1">
                    {slots.map((s) => (
                      <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-2 py-1 hover:bg-slate-50">
                        <div className="min-w-0">
                          <span className={`font-bold tabular-nums ${s.is_active ? 'text-ink' : 'text-ink-soft line-through'}`}>{s.starts_at} – {s.ends_at}</span>
                          <span className="ml-2 text-sm text-ink-soft">
                            {s.capacity == null ? 'sans limite' : `${s.capacity} commande${s.capacity > 1 ? 's' : ''} max`}
                            {' · '}fermé {fmtMinutes(s.lead_minutes ?? defaultLead)} avant{s.lead_minutes == null && ' (général)'}
                            {!s.is_active && ' · suspendu'}
                          </span>
                        </div>
                        <div className="flex items-center">
                          <Switch
                            checked={s.is_active}
                            disabled={busy}
                            label={`${s.is_active ? 'Suspendre' : 'Rouvrir'} le créneau ${day.toLowerCase()} ${s.starts_at}`}
                            onChange={(next) => void update(s, { is_active: next }, next ? 'Créneau rouvert.' : 'Créneau suspendu.')}
                          />
                          <RowAction icon={Pencil} label="Modifier" srLabel={`Modifier le créneau ${day.toLowerCase()} ${s.starts_at}`} onClick={() => setForm(s)} />
                          <RowAction icon={Trash2} label="Supprimer" srLabel={`Supprimer le créneau ${day.toLowerCase()} ${s.starts_at}`} danger onClick={() => void remove(s)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {form && (
        <SlotForm
          slot={form === 'new' ? null : form}
          defaultLead={defaultLead}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); onChanged(); }}
        />
      )}
    </Panel>
  );
}

function SlotForm({ slot, defaultLead, onClose, onSaved }: { slot: DeliverySlotTemplate | null; defaultLead: number; onClose: () => void; onSaved: () => void }) {
  const { showToast } = useToast();
  const [weekdays, setWeekdays] = useState<number[]>(slot ? [slot.weekday] : [1, 2, 3, 4, 5, 6]);
  const [weekday, setWeekday] = useState(String(slot?.weekday ?? 1));
  const [start, setStart] = useState(slot?.starts_at ?? '14:00');
  const [end, setEnd] = useState(slot?.ends_at ?? '16:00');
  const [capacity, setCapacity] = useState(intOrEmpty(slot?.capacity));
  const [lead, setLead] = useState(intOrEmpty(slot?.lead_minutes));
  const [busy, setBusy] = useState(false);

  const toggleDay = (day: number, on: boolean) => setWeekdays((prev) => (on ? [...prev, day] : prev.filter((d) => d !== day)));

  const submit = async () => {
    const common = {
      starts_at: start,
      ends_at: end,
      capacity: toNullableInt(capacity) || null,
      lead_minutes: toNullableInt(lead),
    };
    setBusy(true);
    try {
      if (slot) {
        await apiUpdateDeliverySlot(slot.id, { ...common, weekday: Number(weekday) });
        showToast('Créneau modifié.');
      } else {
        const created = await apiCreateDeliverySlots({ ...common, weekdays });
        showToast(created.length > 1 ? `${created.length} créneaux ajoutés.` : 'Créneau ajouté.');
      }
      onSaved();
    } catch (err) {
      showToast(errorMessage(err, 'Le créneau n’a pas pu être enregistré.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal
      title={slot ? 'Modifier le créneau' : 'Nouveau créneau'}
      editing={!!slot}
      submitLabel={slot ? 'Enregistrer' : 'Ajouter'}
      busy={busy}
      blocked={!slot && weekdays.length === 0}
      notice={!slot && weekdays.length === 0 ? 'Choisissez au moins un jour.' : undefined}
      onSubmit={submit}
      onClose={onClose}
      steps={[{
        title: 'Créneau',
        content: (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {slot ? (
              <Field id="slot-day" label="Jour" required className="sm:col-span-2">
                <Select value={weekday} onChange={setWeekday}>
                  {WEEKDAYS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}
                </Select>
              </Field>
            ) : (
              <fieldset className="sm:col-span-2">
                <legend className="mb-1.5 text-sm font-bold text-ink">Jours<span aria-hidden="true" className="ml-0.5 font-bold text-red-600">*</span></legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {WEEKDAYS.map((d, i) => (
                    <CheckField key={d} id={`slot-day-${i + 1}`} label={d} checked={weekdays.includes(i + 1)} onChange={(on) => toggleDay(i + 1, on)} />
                  ))}
                </div>
              </fieldset>
            )}
            <Field id="slot-start" label="Début" required><Input type="time" step={900} value={start} onChange={setStart} /></Field>
            <Field id="slot-end" label="Fin" required><Input type="time" step={900} value={end} onChange={setEnd} check={end <= start && 'La fin doit être après le début.'} /></Field>
            <Field id="slot-capacity" label="Commandes maximum" hint="Selon vos livreurs. Vide = sans limite.">
              <Input type="number" inputMode="numeric" min={1} max={10000} step={1} value={capacity} onChange={setCapacity} placeholder="Sans limite" />
            </Field>
            <Field id="slot-lead" label="Délai de préparation" hint={`Vide = réglage général (${fmtMinutes(defaultLead)}).`}>
              <Input type="number" inputMode="numeric" min={0} max={2880} step={15} value={lead} onChange={setLead} suffix="min" placeholder={String(defaultLead)} />
            </Field>
          </div>
        ),
      }]}
    />
  );
}
