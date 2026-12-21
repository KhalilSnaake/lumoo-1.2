// Zones (prix) et quartiers (rattachés à une zone). Rattachement un par un ou par lot.
import { useMemo, useState } from 'react';
import { MapPinned, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  apiAssignDeliveryDistricts, apiDeleteDeliveryDistrict, apiDeleteDeliveryZone, apiSaveDeliveryDistrict, apiSaveDeliveryZone, errorMessage,
} from '@lumoo/core';
import type { DeliveryConfig, DeliveryDistrict, DeliveryZone } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../console';
import { CheckField, Field, FormModal, Input, Select } from '../form';
import { Button, EmptyState, fieldClass, fmtMoney, Panel, SearchField, tdClass, thClass } from '../ui';
import { intOrEmpty, RowAction, Switch, toNullableInt } from './shared';

const NO_ZONE = 'none';

export default function ZonesSection({ config, onChanged }: { config: DeliveryConfig; onChanged: () => void }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [zoneForm, setZoneForm] = useState<DeliveryZone | 'new' | null>(null);
  const [districtForm, setDistrictForm] = useState<DeliveryDistrict | 'new' | null>(null);

  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkZone, setBulkZone] = useState('');
  const [busy, setBusy] = useState(false);

  const zoneName = (id: number | null) => config.zones.find((z) => z.id === id)?.name;
  const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
    setBusy(true);
    try {
      await action();
      showToast(success);
      onChanged();
      return true;
    } catch (err) {
      showToast(errorMessage(err, failure), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const districts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return config.districts.filter((d) =>
      (!term || d.name.toLowerCase().includes(term) || d.commune.toLowerCase().includes(term))
      && (zoneFilter === '' || (zoneFilter === NO_ZONE ? d.delivery_zone_id == null : String(d.delivery_zone_id) === zoneFilter)));
  }, [config.districts, search, zoneFilter]);
  const withoutZone = config.districts.filter((d) => d.delivery_zone_id == null).length;
  const allShownSelected = districts.length > 0 && districts.every((d) => selected.has(d.id));

  const toggleOne = (id: number) => setSelected((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelected(allShownSelected ? new Set() : new Set(districts.map((d) => d.id)));

  const assign = async (ids: number[], zone: string) => {
    const zoneId = zone === NO_ZONE ? null : Number(zone);
    const ok = await run(
      () => apiAssignDeliveryDistricts(ids, zoneId),
      ids.length > 1 ? `${ids.length} quartiers rattachés à ${zoneName(zoneId) ?? 'aucune zone'}.` : 'Quartier mis à jour.',
      'Le rattachement a échoué.',
    );
    if (ok) { setSelected(new Set()); setBulkZone(''); }
  };

  const removeZone = async (zone: DeliveryZone) => {
    if (!(await confirm({ title: `Supprimer la zone « ${zone.name} » ?`, message: 'Les commandes passées gardent leurs frais.', confirmLabel: 'Supprimer', danger: true }))) return;
    await run(() => apiDeleteDeliveryZone(zone.id), 'Zone supprimée.', 'La zone n’a pas pu être supprimée.');
  };
  const removeDistrict = async (d: DeliveryDistrict) => {
    if (!(await confirm({ title: `Supprimer le quartier « ${d.name} » ?`, message: 'Les commandes passées gardent le nom du quartier. Pour arrêter de livrer ce quartier sans le supprimer, désactivez-le.', confirmLabel: 'Supprimer', danger: true }))) return;
    await run(() => apiDeleteDeliveryDistrict(d.id), 'Quartier supprimé.', 'Le quartier n’a pas pu être supprimé.');
  };

  return (
    <div className="space-y-5">
      <Panel title="Zones" action={<Button variant="primary" icon={Plus} onClick={() => setZoneForm('new')}>Ajouter une zone</Button>}>
        {config.zones.length === 0 ? (
          <EmptyState icon={MapPinned} title="Aucune zone" message="Créez par exemple « Zone 1 : proche » à 500 FCFA, puis rattachez-y des quartiers." />
        ) : (
          <ul className="divide-y divide-line">
            {config.zones.map((z) => (
              <li key={z.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-bold text-ink">
                    {z.name}
                    {!z.is_active && <span className="ml-2 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-ink-soft">Désactivée</span>}
                  </p>
                  <p className="text-sm text-ink-soft">
                    <span className="font-bold text-ink">{z.fee === 0 ? 'Gratuite' : fmtMoney(z.fee)}</span>
                    {' · '}{z.free_from != null ? `offerte dès ${fmtMoney(z.free_from)}` : 'seuil général'}
                    {' · '}{z.districts_count} quartier{z.districts_count > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Switch
                    checked={z.is_active}
                    label={`${z.is_active ? 'Désactiver' : 'Activer'} la zone ${z.name}`}
                    disabled={busy}
                    onChange={(next) => void run(() => apiSaveDeliveryZone({ is_active: next }, z.id), next ? 'Zone activée.' : 'Zone désactivée : ses quartiers ne sont plus livrés.', 'La zone n’a pas pu être modifiée.')}
                  />
                  <RowAction icon={Pencil} label="Modifier" srLabel={`Modifier la zone ${z.name}`} onClick={() => setZoneForm(z)} />
                  <RowAction icon={Trash2} label="Supprimer" srLabel={`Supprimer la zone ${z.name}`} danger onClick={() => void removeZone(z)} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Quartiers" action={<Button icon={Plus} onClick={() => setDistrictForm('new')}>Ajouter un quartier</Button>}>
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 pb-3 pt-1">
          <SearchField value={search} onChange={setSearch} placeholder="Chercher un quartier ou une commune" className="min-w-[220px] flex-1" />
          <select value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)} aria-label="Filtrer par zone" className={fieldClass}>
            <option value="">Toutes les zones</option>
            <option value={NO_ZONE}>Sans zone ({withoutZone})</option>
            {config.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
        </div>

        {selected.size > 0 && (
          <div role="region" aria-label="Action sur la sélection" className="flex flex-wrap items-center gap-2 border-b border-line bg-primary-soft px-5 py-3 text-sm">
            <span className="font-bold text-ink">{selected.size} sélectionné{selected.size > 1 ? 's' : ''}</span>
            <select value={bulkZone} onChange={(e) => setBulkZone(e.target.value)} aria-label="Zone à appliquer" className={fieldClass}>
              <option value="">Choisir une zone…</option>
              {config.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
              <option value={NO_ZONE}>Aucune zone (non livré)</option>
            </select>
            <Button variant="primary" disabled={!bulkZone || busy} onClick={() => void assign([...selected], bulkZone)}>Rattacher</Button>
            <Button onClick={() => setSelected(new Set())}>Annuler</Button>
          </div>
        )}

        {districts.length === 0 ? (
          <EmptyState icon={MapPinned} title="Aucun quartier ne correspond" message="Changez la recherche ou le filtre." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-line bg-slate-50">
                <tr>
                  <th className={cn(thClass, 'w-12')}>
                    <input type="checkbox" checked={allShownSelected} onChange={toggleAll} aria-label="Tout sélectionner" className="h-5 w-5 cursor-pointer accent-primary" />
                  </th>
                  <th className={thClass}>Quartier</th>
                  <th className={thClass}>Commune</th>
                  <th className={thClass}>Zone</th>
                  <th className={thClass}>Livré</th>
                  <th className={thClass}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {districts.map((d) => (
                  <tr key={d.id} className={cn(selected.has(d.id) && 'bg-primary-soft')}>
                    <td className={tdClass}>
                      <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggleOne(d.id)} aria-label={`Sélectionner ${d.name}`} className="h-5 w-5 cursor-pointer accent-primary" />
                    </td>
                    <td className={cn(tdClass, 'font-bold')}>{d.name}</td>
                    <td className={cn(tdClass, 'text-ink-soft')}>{d.commune || '—'}</td>
                    <td className={tdClass}>
                      <select
                        value={d.delivery_zone_id == null ? NO_ZONE : String(d.delivery_zone_id)}
                        onChange={(e) => void assign([d.id], e.target.value)}
                        disabled={busy}
                        aria-label={`Zone de ${d.name}`}
                        className={cn(fieldClass, d.delivery_zone_id == null && 'border-amber-400 text-amber-900')}
                      >
                        <option value={NO_ZONE}>Sans zone (non livré)</option>
                        {config.zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
                      </select>
                    </td>
                    <td className={tdClass}>
                      <Switch
                        checked={d.is_active}
                        label={`${d.is_active ? 'Ne plus livrer' : 'Livrer'} ${d.name}`}
                        disabled={busy}
                        onChange={(next) => void run(() => apiSaveDeliveryDistrict({ is_active: next }, d.id), next ? `${d.name} : livré.` : `${d.name} : plus livré.`, 'Le quartier n’a pas pu être modifié.')}
                      />
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap text-right')}>
                      <RowAction icon={Pencil} label="Modifier" srLabel={`Modifier ${d.name}`} onClick={() => setDistrictForm(d)} />
                      <RowAction icon={Trash2} label="Supprimer" srLabel={`Supprimer ${d.name}`} danger onClick={() => void removeDistrict(d)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {zoneForm && <ZoneForm zone={zoneForm === 'new' ? null : zoneForm} onClose={() => setZoneForm(null)} onSaved={() => { setZoneForm(null); onChanged(); }} />}
      {districtForm && (
        <DistrictForm
          district={districtForm === 'new' ? null : districtForm}
          zones={config.zones}
          onClose={() => setDistrictForm(null)}
          onSaved={() => { setDistrictForm(null); onChanged(); }}
        />
      )}
    </div>
  );
}

function ZoneForm({ zone, onClose, onSaved }: { zone: DeliveryZone | null; onClose: () => void; onSaved: () => void }) {
  const { showToast } = useToast();
  const [name, setName] = useState(zone?.name ?? '');
  const [fee, setFee] = useState(zone ? String(zone.fee) : '');
  const [freeFrom, setFreeFrom] = useState(intOrEmpty(zone?.free_from));
  const [active, setActive] = useState(zone?.is_active ?? true);
  const [sortOrder, setSortOrder] = useState(String(zone?.sort_order ?? 0));
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await apiSaveDeliveryZone({
        name: name.trim(),
        fee: toNullableInt(fee) ?? 0,
        free_from: toNullableInt(freeFrom),
        is_active: active,
        sort_order: toNullableInt(sortOrder) ?? 0,
      }, zone?.id);
      showToast(zone ? 'Zone modifiée.' : 'Zone créée.');
      onSaved();
    } catch (err) {
      showToast(errorMessage(err, 'La zone n’a pas pu être enregistrée.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal
      title={zone ? `Modifier ${zone.name}` : 'Nouvelle zone'}
      editing={!!zone}
      submitLabel={zone ? 'Enregistrer' : 'Créer la zone'}
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
      steps={[{
        title: 'Zone',
        content: (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <Field id="zone-name" label="Nom" required className="sm:col-span-2"><Input value={name} onChange={setName} minLength={2} maxLength={60} placeholder="Zone 1 : proche" /></Field>
            <Field id="zone-fee" label="Frais de livraison" required hint="0 = gratuite dans cette zone.">
              <Input type="number" inputMode="numeric" min={0} step={50} value={fee} onChange={setFee} suffix="FCFA" />
            </Field>
            <Field id="zone-free" label="Offerte dès" hint="Vide = le seuil général.">
              <Input type="number" inputMode="numeric" min={0} step={500} value={freeFrom} onChange={setFreeFrom} suffix="FCFA" placeholder="Seuil général" />
            </Field>
            <Field id="zone-order" label="Ordre d'affichage" hint="0 s'affiche en premier.">
              <Input type="number" inputMode="numeric" min={0} max={1000} step={1} value={sortOrder} onChange={setSortOrder} />
            </Field>
            <CheckField id="zone-active" label="Zone active" hint="Désactivée : ses quartiers ne sont plus livrés." checked={active} onChange={setActive} className="self-end" />
          </div>
        ),
      }]}
    />
  );
}

function DistrictForm({ district, zones, onClose, onSaved }: { district: DeliveryDistrict | null; zones: DeliveryZone[]; onClose: () => void; onSaved: () => void }) {
  const { showToast } = useToast();
  const [name, setName] = useState(district?.name ?? '');
  const [commune, setCommune] = useState(district?.commune ?? '');
  const [zone, setZone] = useState(district?.delivery_zone_id == null ? '' : String(district.delivery_zone_id));
  const [active, setActive] = useState(district?.is_active ?? true);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      await apiSaveDeliveryDistrict({
        name: name.trim(),
        commune: commune.trim(),
        delivery_zone_id: zone ? Number(zone) : null,
        is_active: active,
      }, district?.id);
      showToast(district ? 'Quartier modifié.' : 'Quartier ajouté.');
      onSaved();
    } catch (err) {
      showToast(errorMessage(err, 'Le quartier n’a pas pu être enregistré.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal
      title={district ? `Modifier ${district.name}` : 'Nouveau quartier'}
      editing={!!district}
      submitLabel={district ? 'Enregistrer' : 'Ajouter le quartier'}
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
      steps={[{
        title: 'Quartier',
        content: (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <Field id="district-name" label="Nom du quartier" required><Input value={name} onChange={setName} minLength={2} maxLength={100} /></Field>
            <Field id="district-commune" label="Commune"><Input value={commune} onChange={setCommune} maxLength={40} placeholder="Commune IV" /></Field>
            <Field id="district-zone" label="Zone" hint="Sans zone : quartier non livré.">
              <Select value={zone} onChange={setZone}>
                <option value="">Sans zone</option>
                {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
              </Select>
            </Field>
            <CheckField id="district-active" label="Quartier livré" checked={active} onChange={setActive} className="self-end" />
          </div>
        ),
      }]}
    />
  );
}
