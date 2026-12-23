// Liste des fournisseurs (à gauche) et prix d'achat du fournisseur choisi (à droite).
import { useMemo, useState } from 'react';
import { Loader2, LocateFixed, MessageCircle, Pencil, Store, Trash2 } from 'lucide-react';
import { apiDeleteSupplier, apiSaveSupplier, errorMessage } from '@lumoo/core';
import type { DeliveryDistrict, Supplier, SupplierConfig } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { useToast } from '../../../context/ToastContext';
import { useConfirm } from '../console';
import { CheckField, Field, FormModal, Input, PhoneField, Select, Textarea } from '../form';
import { Button, EmptyState, Panel, SearchField } from '../ui';
import { RowAction, Switch } from '../livraison/shared';
import SupplierPrices from './SupplierPrices';
import { displayPhone, parseGps, supplierWhatsAppUrl } from './shared';

export default function SuppliersSection({ config, districts, onChanged, onCreate }: {
  config: SupplierConfig;
  districts: DeliveryDistrict[];
  onChanged: () => void;
  onCreate: () => void;
}) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(config.suppliers[0]?.id ?? null);
  const [editing, setEditing] = useState<Supplier | null>(null);

  const suppliers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return config.suppliers.filter((s) => !term
      || s.name.toLowerCase().includes(term)
      || s.contact_name.toLowerCase().includes(term)
      || (s.district ?? '').toLowerCase().includes(term)
      || s.phone.includes(term.replace(/\s/g, '')));
  }, [config.suppliers, search]);
  const selected = config.suppliers.find((s) => s.id === selectedId) ?? null;

  const toggleActive = async (s: Supplier, next: boolean) => {
    try {
      await apiSaveSupplier({ is_active: next }, s.id);
      showToast(next ? `${s.name} est de nouveau proposé.` : `${s.name} n'est plus proposé dans les suggestions.`);
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le fournisseur n’a pas pu être modifié.'), 'error');
    }
  };

  const remove = async (s: Supplier) => {
    if (!(await confirm({ title: `Supprimer « ${s.name} » ?`, message: 'Ses prix d’achat sont supprimés avec lui. S’il a déjà servi pour une commande, désactivez-le plutôt.', confirmLabel: 'Supprimer', danger: true }))) return;
    try {
      await apiDeleteSupplier(s.id);
      showToast('Fournisseur supprimé.');
      if (selectedId === s.id) setSelectedId(null);
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le fournisseur n’a pas pu être supprimé.'), 'error');
    }
  };

  if (config.suppliers.length === 0) {
    return (
      <EmptyState
        icon={Store}
        title="Aucun fournisseur pour l'instant"
        message="Ajoutez vos fournisseurs et leurs prix d'achat : la console proposera ensuite, pour chaque commande, où acheter pour gagner le plus."
        action={<Button variant="primary" onClick={onCreate}>Ajouter un fournisseur</Button>}
      />
    );
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Panel title="Fournisseurs">
        <div className="px-5 pb-3 pt-2">
          <SearchField value={search} onChange={setSearch} placeholder="Nom, quartier, téléphone" />
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {suppliers.map((s) => {
            const wa = supplierWhatsAppUrl(s.phone, `Bonjour ${s.contact_name || s.name}, ici Lumoo.`);
            const active = s.id === selectedId;
            return (
              <li key={s.id} className={cn('flex flex-col gap-1 px-3 py-2 sm:flex-row sm:items-start sm:gap-2', active && 'bg-primary-soft')}>
                <button
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  aria-pressed={active}
                  className="min-h-11 w-full min-w-0 flex-1 cursor-pointer rounded-xl px-2 py-1.5 text-left transition-colors duration-150 hover:bg-slate-50"
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">{s.name}</span>
                    {!s.is_active && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-ink-soft">Désactivé</span>}
                  </span>
                  <span className="mt-0.5 block text-sm text-ink-soft">
                    {[s.district, s.contact_name].filter(Boolean).join(' · ') || 'Quartier non renseigné'}
                  </span>
                  {s.phone && <span className="block whitespace-nowrap text-sm tabular-nums text-ink-soft">{displayPhone(s.phone)}</span>}
                  <span className="mt-0.5 block text-sm font-semibold text-ink">
                    {s.offers_count ? `${s.offers_count} produit${s.offers_count > 1 ? 's' : ''} avec un prix` : 'Aucun prix pour l’instant'}
                  </span>
                </button>
                <div className="flex shrink-0 items-center justify-end gap-0.5 border-t border-line/70 pt-1 sm:border-0 sm:pt-0">
                  {wa && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Écrire à ${s.name} sur WhatsApp`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-[#128C7E] transition-colors duration-150 hover:bg-emerald-50"
                    >
                      <MessageCircle aria-hidden="true" className="h-5 w-5" />
                    </a>
                  )}
                  <Switch checked={s.is_active} onChange={(next) => void toggleActive(s, next)} label={`Proposer ${s.name} dans les suggestions`} />
                  <RowAction icon={Pencil} label="" srLabel={`Modifier ${s.name}`} onClick={() => setEditing(s)} />
                  <RowAction icon={Trash2} label="" srLabel={`Supprimer ${s.name}`} danger onClick={() => void remove(s)} />
                </div>
              </li>
            );
          })}
          {suppliers.length === 0 && <li className="px-5 py-6 text-sm text-ink-soft">Aucun fournisseur ne correspond à « {search} ».</li>}
        </ul>
      </Panel>

      {selected ? (
        <SupplierPrices key={selected.id} supplier={selected} onChanged={onChanged} />
      ) : (
        <EmptyState icon={Store} title="Choisissez un fournisseur" message="Ses produits et prix d'achat s'afficheront ici." />
      )}

      {editing && (
        <SupplierForm supplier={editing} districts={districts} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} />
      )}
    </div>
  );
}

export function SupplierForm({ supplier, districts, onClose, onSaved }: {
  supplier: Supplier | null;
  districts: DeliveryDistrict[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { showToast } = useToast();
  const [name, setName] = useState(supplier?.name ?? '');
  const [contact, setContact] = useState(supplier?.contact_name ?? '');
  const [phone, setPhone] = useState(supplier?.phone ?? '');
  const [address, setAddress] = useState(supplier?.address ?? '');
  const [district, setDistrict] = useState(supplier?.delivery_district_id ? String(supplier.delivery_district_id) : '');
  const [gps, setGps] = useState(supplier?.gps_lat != null && supplier.gps_lng != null ? `${supplier.gps_lat}, ${supplier.gps_lng}` : '');
  const [notes, setNotes] = useState(supplier?.notes ?? '');
  const [active, setActive] = useState(supplier?.is_active ?? true);
  const [busy, setBusy] = useState(false);

  const [locating, setLocating] = useState(false);
  // Résultat de la capture, affiché sous le champ (précision, ou raison de l'échec).
  const [gpsNote, setGpsNote] = useState<{ ok: boolean; text: string } | null>(null);

  /** Remplit le champ avec la position de cet appareil : à utiliser sur place, chez le fournisseur. */
  const captureGps = () => {
    if (!navigator.geolocation) {
      setGpsNote({ ok: false, text: 'Cet appareil ne donne pas sa position. Collez les chiffres depuis Google Maps.' });
      return;
    }
    setLocating(true);
    setGpsNote(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setGps(`${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`);
        const m = Math.round(coords.accuracy);
        setGpsNote(m > 100
          ? { ok: false, text: `Position peu précise (à ${m.toLocaleString('fr-FR')} m près). Réessayez dehors, avec le GPS du téléphone.` }
          : { ok: true, text: `Position capturée, à ${m} m près.` });
        setLocating(false);
      },
      (error) => {
        setGpsNote({
          ok: false,
          text: error.code === error.PERMISSION_DENIED
            ? 'Position refusée. Autorisez la localisation pour ce site dans le navigateur, puis réessayez.'
            : 'Position introuvable. Activez la localisation de l’appareil, puis réessayez.',
        });
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };

  const parsedGps = parseGps(gps);
  const gpsInvalid = gps.trim() !== '' && !parsedGps;
  const communes = useMemo(() => [...new Set(districts.map((d) => d.commune || 'Autres quartiers'))], [districts]);

  const submit = async () => {
    setBusy(true);
    try {
      await apiSaveSupplier({
        name: name.trim(),
        contact_name: contact.trim(),
        phone,
        address: address.trim(),
        delivery_district_id: district ? Number(district) : null,
        gps_lat: parsedGps?.lat ?? null,
        gps_lng: parsedGps?.lng ?? null,
        notes: notes.trim() || null,
        is_active: active,
      }, supplier?.id);
      showToast(supplier ? 'Fournisseur modifié.' : 'Fournisseur ajouté. Ajoutez maintenant ses prix d’achat.');
      onSaved();
    } catch (err) {
      showToast(errorMessage(err, 'Le fournisseur n’a pas pu être enregistré.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <FormModal
      title={supplier ? `Modifier ${supplier.name}` : 'Nouveau fournisseur'}
      editing={!!supplier}
      submitLabel={supplier ? 'Enregistrer' : 'Ajouter le fournisseur'}
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
      steps={[
        {
          title: 'Contact',
          content: (
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <Field id="supplier-name" label="Nom du fournisseur" required className="sm:col-span-2">
                <Input value={name} onChange={setName} minLength={2} maxLength={120} placeholder="Grossiste du Grand Marché" />
              </Field>
              <Field id="supplier-contact" label="Personne à contacter">
                <Input value={contact} onChange={setContact} maxLength={120} placeholder="Moussa Diarra" />
              </Field>
              <Field id="supplier-phone" label="Téléphone WhatsApp" hint="Pour lui envoyer les commandes à préparer.">
                <PhoneField value={phone} onChange={setPhone} />
              </Field>
              <Field id="supplier-notes" label="Notes" className="sm:col-span-2" hint="Horaires, conditions, délai de paiement…">
                <Textarea value={notes} onChange={setNotes} maxLength={2000} rows={3} />
              </Field>
              <CheckField id="supplier-active" label="Proposé dans les suggestions" hint="Décoché : gardé dans l'historique, mais plus suggéré." checked={active} onChange={setActive} className="sm:col-span-2" />
            </div>
          ),
        },
        {
          title: 'Emplacement',
          content: (
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              <Field id="supplier-district" label="Quartier" hint="Sert à trouver le fournisseur le plus proche du client.">
                <Select value={district} onChange={setDistrict}>
                  <option value="">Non renseigné</option>
                  {communes.map((c) => (
                    <optgroup key={c} label={c}>
                      {districts.filter((d) => (d.commune || 'Autres quartiers') === c).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </optgroup>
                  ))}
                </Select>
              </Field>
              <Field id="supplier-address" label="Adresse ou repère">
                <Input value={address} onChange={setAddress} maxLength={500} placeholder="Grand Marché, allée des grossistes" />
              </Field>
              <Field
                id="supplier-gps"
                label="Position GPS (facultatif)"
                className="sm:col-span-2"
                hint="Chez le fournisseur : touchez « Capturer ». À distance, dans Google Maps : appui long sur le lieu, puis copiez les chiffres (ex. 12.6392, -8.0029)."
              >
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <Input value={gps} onChange={(v) => { setGps(v); setGpsNote(null); }} placeholder="12.6392, -8.0029" check={gpsInvalid && 'Écrivez la latitude puis la longitude, séparées par une virgule.'} />
                  </div>
                  <button
                    type="button"
                    onClick={captureGps}
                    disabled={locating}
                    aria-label="Capturer ma position GPS actuelle"
                    className="inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-xl border border-primary bg-white px-3.5 text-sm font-bold text-primary transition-colors duration-150 hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/25 disabled:cursor-wait disabled:opacity-60"
                  >
                    {locating
                      ? <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />
                      : <LocateFixed aria-hidden="true" className="h-5 w-5" />}
                    {locating ? 'Recherche…' : 'Capturer'}
                  </button>
                </div>
                <p role="status" className={cn('text-sm font-semibold', gpsNote && 'mt-1.5', gpsNote?.ok ? 'text-primary' : 'text-error')}>{gpsNote?.text}</p>
              </Field>
            </div>
          ),
        },
      ]}
    />
  );
}
