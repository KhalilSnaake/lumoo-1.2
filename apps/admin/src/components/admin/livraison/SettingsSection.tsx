// Réglages généraux de la livraison : zones, frais, gratuité, minimum, offre de lancement, créneaux.
import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { apiUpdateDeliverySettings, errorMessage, formatDayMonth } from '@lumoo/core';
import type { DeliveryConfig, DeliverySettings } from '@lumoo/core';
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../console';
import { Field, Input } from '../form';
import { Button, fmtMoney, Panel } from '../ui';
import { intOrEmpty, SwitchRow, toNullableInt, Warning } from './shared';

export default function SettingsSection({ config, onSaved }: { config: DeliveryConfig; onSaved: () => void }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const s = config.settings;

  const [zonesEnabled, setZonesEnabled] = useState(s.zones_enabled);
  const [defaultFee, setDefaultFee] = useState(String(s.default_fee));
  const [threshold, setThreshold] = useState(intOrEmpty(s.free_delivery_threshold));
  const [minimum, setMinimum] = useState(intOrEmpty(s.min_order_amount));
  const [offerEnds, setOfferEnds] = useState(s.launch_offer_ends_on ?? '');
  const [slotsEnabled, setSlotsEnabled] = useState(s.slots_enabled);
  const [asap, setAsap] = useState(s.asap_enabled);
  const [lead, setLead] = useState(String(s.slot_lead_minutes));
  const [horizon, setHorizon] = useState(String(s.slot_horizon_days));
  const [saving, setSaving] = useState(false);

  const deliverable = config.districts.filter((d) => {
    const zone = config.zones.find((z) => z.id === d.delivery_zone_id);
    return d.is_active && zone?.is_active;
  }).length;
  const activeSlots = config.slots.filter((x) => x.is_active).length;
  const today = new Date().toISOString().slice(0, 10);

  // Réglages qui empêcheraient toute commande : on prévient avant d'enregistrer.
  const blockers = [
    zonesEnabled && deliverable === 0 && "aucun quartier n'est livrable (rattachez des quartiers à une zone active)",
    slotsEnabled && !asap && activeSlots === 0 && "aucun créneau n'est actif et « Dès que possible » est désactivé",
  ].filter(Boolean) as string[];

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (blockers.length > 0 && !(await confirm({
      title: 'Les clients ne pourront plus commander',
      message: `Attention : ${blockers.join(' ; ')}. Enregistrer quand même ?`,
      confirmLabel: 'Enregistrer quand même',
      danger: true,
    }))) return;

    const values: Partial<DeliverySettings> = {
      zones_enabled: zonesEnabled,
      default_fee: toNullableInt(defaultFee) ?? 0,
      free_delivery_threshold: toNullableInt(threshold),
      min_order_amount: toNullableInt(minimum),
      launch_offer_ends_on: offerEnds || null,
      slots_enabled: slotsEnabled,
      asap_enabled: asap,
      slot_lead_minutes: toNullableInt(lead) ?? 0,
      slot_horizon_days: Math.min(14, Math.max(1, toNullableInt(horizon) ?? 3)),
    };
    setSaving(true);
    try {
      await apiUpdateDeliverySettings(values);
      showToast('Réglages de livraison enregistrés. Ils s’appliquent tout de suite.');
      onSaved();
    } catch (err) {
      showToast(errorMessage(err, "Les réglages n'ont pas pu être enregistrés."), 'error');
    } finally {
      setSaving(false);
    }
  };

  const offerActive = !!offerEnds && offerEnds >= today;

  return (
    <form onSubmit={save} className="grid gap-5 xl:grid-cols-2">
      <Panel title="Frais de livraison">
        <div className="space-y-4 p-5 pt-3">
          <SwitchRow
            title="Frais selon le quartier"
            hint="Le client choisit son quartier ; les frais suivent sa zone. Désactivé : mêmes frais partout."
            checked={zonesEnabled}
            onChange={setZonesEnabled}
          />
          {zonesEnabled && deliverable === 0 && <Warning>Aucun quartier n'est encore livrable : rattachez des quartiers à une zone dans « Zones et quartiers ».</Warning>}
          {!zonesEnabled && (
            <Field id="dl-default-fee" label="Frais de livraison (partout)" hint="0 = livraison gratuite.">
              <Input type="number" inputMode="numeric" min={0} step={50} value={defaultFee} onChange={setDefaultFee} suffix="FCFA" />
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="dl-threshold" label="Livraison offerte dès" hint="Total des articles. Vide = jamais. Une zone peut avoir son propre seuil.">
              <Input type="number" inputMode="numeric" min={0} step={500} value={threshold} onChange={setThreshold} suffix="FCFA" placeholder="Jamais" />
            </Field>
            <Field id="dl-minimum" label="Commande minimum" hint="Vide = pas de minimum.">
              <Input type="number" inputMode="numeric" min={0} step={500} value={minimum} onChange={setMinimum} suffix="FCFA" placeholder="Aucun" />
            </Field>
          </div>
          <Field
            id="dl-offer"
            label="Offre de lancement : livraison offerte jusqu'au"
            hint={offerActive
              ? `En cours : livraison gratuite partout jusqu'au ${formatDayMonth(offerEnds)} inclus. Le lendemain, les frais s'appliquent tout seuls.`
              : 'Vide = pas d’offre. Pendant l’offre, la livraison est gratuite partout, quel que soit le prix des zones.'}
          >
            <div className="flex flex-wrap gap-2">
              <Input type="date" min={today} value={offerEnds} onChange={setOfferEnds} className="w-auto" />
              {offerEnds && <Button onClick={() => setOfferEnds('')}>Arrêter l’offre</Button>}
            </div>
          </Field>
          {toNullableInt(threshold) != null && (
            <p className="text-sm text-ink-soft">Message vu par le client sous ce montant : « Plus que … pour la livraison offerte (dès {fmtMoney(toNullableInt(threshold) ?? 0)}) ».</p>
          )}
        </div>
      </Panel>

      <Panel title="Créneaux de livraison">
        <div className="space-y-4 p-5 pt-3">
          <SwitchRow
            title="Le client choisit son créneau"
            hint="Il voit les créneaux des prochains jours, avec les places restantes."
            checked={slotsEnabled}
            onChange={setSlotsEnabled}
          />
          <SwitchRow
            title="Proposer « Dès que possible »"
            hint="Le client peut aussi commander sans choisir de créneau."
            checked={asap}
            onChange={setAsap}
            disabled={!slotsEnabled}
          />
          {slotsEnabled && !asap && activeSlots === 0 && <Warning>Aucun créneau actif : ajoutez des créneaux dans l'onglet « Créneaux », sinon personne ne pourra commander.</Warning>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="dl-lead" label="Délai de préparation" hint="Un créneau se ferme ce nombre de minutes avant son début. Chaque créneau peut avoir le sien.">
              <Input type="number" inputMode="numeric" min={0} max={2880} step={15} value={lead} onChange={setLead} suffix="min" />
            </Field>
            <Field id="dl-horizon" label="Jours proposés à l'avance" hint="Aujourd'hui compris (1 à 14).">
              <Input type="number" inputMode="numeric" min={1} max={14} step={1} value={horizon} onChange={setHorizon} suffix="jours" />
            </Field>
          </div>
        </div>
      </Panel>

      <div className="xl:col-span-2">
        <Button type="submit" variant="primary" icon={Save} disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer les réglages'}</Button>
      </div>
    </form>
  );
}
