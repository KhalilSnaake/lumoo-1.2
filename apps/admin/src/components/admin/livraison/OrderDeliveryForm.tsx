// Correction de la livraison d'une commande : frais (geste commercial), quartier, jour et créneau.
import { useEffect, useState } from 'react';
import { apiGetDeliveryConfig, apiUpdateOrderDelivery, errorMessage } from '@lumoo/core';
import type { DeliveryConfig, Order } from '@lumoo/core';
import { useToast } from '../../../context/ToastContext';
import { Field, FormModal, Input, Select } from '../form';
import { toNullableInt, WEEKDAYS } from './shared';

const NONE = '';

/** Jour de la semaine ISO (1 = lundi) d'une date AAAA-MM-JJ. */
const isoWeekday = (iso: string) => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

export default function OrderDeliveryForm({ order, onClose, onSaved }: { order: Order; onClose: () => void; onSaved: (o: Order) => void }) {
  const { showToast } = useToast();
  const [config, setConfig] = useState<DeliveryConfig | null>(null);
  const [loadError, setLoadError] = useState('');
  const [fee, setFee] = useState(String(order.deliveryFee));
  const [district, setDistrict] = useState(NONE);
  const [date, setDate] = useState(order.deliverySlot?.start.slice(0, 10) ?? '');
  const [slot, setSlot] = useState(order.deliverySlot?.id ? String(order.deliverySlot.id) : NONE);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiGetDeliveryConfig()
      .then((c) => {
        setConfig(c);
        const current = c.districts.find((d) => d.name === order.deliveryDistrict);
        if (current) setDistrict(String(current.id));
      })
      .catch((err) => setLoadError(errorMessage(err, 'Les réglages de livraison ne peuvent pas être chargés.')));
  }, [order.deliveryDistrict]);

  const daySlots = config && date ? config.slots.filter((s) => s.weekday === isoWeekday(date)) : [];
  const slotChanged = slot !== (order.deliverySlot?.id ? String(order.deliverySlot.id) : NONE) || date !== (order.deliverySlot?.start.slice(0, 10) ?? '');
  const currentDistrictId = config?.districts.find((d) => d.name === order.deliveryDistrict)?.id;

  const submit = async () => {
    setBusy(true);
    try {
      const updated = await apiUpdateOrderDelivery(order.id, {
        deliveryFee: toNullableInt(fee) ?? 0,
        deliveryDistrictId: district === NONE
          ? (order.deliveryDistrict ? null : undefined)
          : Number(district) !== currentDistrictId ? Number(district) : undefined,
        slot: slotChanged ? (slot === NONE ? null : { slotId: Number(slot), date }) : undefined,
      });
      showToast('Livraison de la commande mise à jour.');
      onSaved(updated);
    } catch (err) {
      showToast(errorMessage(err, 'La livraison n’a pas pu être modifiée.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal
      title="Modifier la livraison"
      editing
      submitLabel="Enregistrer"
      busy={busy}
      blocked={!config}
      notice={loadError || undefined}
      onSubmit={submit}
      onClose={onClose}
      steps={[{
        title: 'Livraison',
        content: (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <Field id="od-fee" label="Frais de livraison" required hint="Les frais ne sont jamais recalculés tout seuls : 0 pour offrir la livraison.">
              <Input type="number" inputMode="numeric" min={0} step={50} value={fee} onChange={setFee} suffix="FCFA" />
            </Field>
            <Field id="od-district" label="Quartier">
              <Select value={district} onChange={setDistrict}>
                <option value={NONE}>Non précisé</option>
                {config?.districts.map((d) => <option key={d.id} value={d.id}>{d.name}{d.commune ? ` (${d.commune})` : ''}</option>)}
              </Select>
            </Field>
            <Field id="od-date" label="Jour de livraison" hint="Une place est réservée même si le créneau est complet.">
              <Input type="date" value={date} onChange={(v) => { setDate(v); setSlot(NONE); }} />
            </Field>
            <Field id="od-slot" label="Créneau" hint={date && daySlots.length === 0 ? `Aucun créneau le ${WEEKDAYS[isoWeekday(date) - 1].toLowerCase()}.` : undefined}>
              <Select value={slot} onChange={setSlot}>
                <option value={NONE}>Sans créneau</option>
                {daySlots.map((s) => <option key={s.id} value={s.id}>{s.starts_at} – {s.ends_at}{s.is_active ? '' : ' (suspendu)'}</option>)}
              </Select>
            </Field>
          </div>
        ),
      }]}
    />
  );
}
