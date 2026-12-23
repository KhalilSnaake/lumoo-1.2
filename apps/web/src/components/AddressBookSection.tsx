import { useEffect, useRef, useState } from 'react';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { ApiError, MAX_SAVED_ADDRESSES, apiGetDeliveryOptions, districtCity, errorMessage, useAuth, type DeliveryDistrictOption, type SavedAddress } from '@lumoo/core';
import { useToast } from '../context/ToastContext';
import LocationPicker from './LocationPicker';
import { ADDRESS_LABEL_SUGGESTIONS, DELIVERY_CITIES } from './DeliveryAddressPicker';

type Field = 'label' | 'address' | 'city' | 'district' | 'gps' | 'form';
type Errors = Partial<Record<Field, string>>;

interface Draft {
  label: string;
  address: string;
  city: string;
  lat?: number | null;
  lng?: number | null;
  districtId: number | null;
  isDefault: boolean;
}

const EMPTY: Draft = { label: '', address: '', city: '', lat: null, lng: null, districtId: null, isDefault: false };

const fieldClass = 'w-full rounded-xl border bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:border-green-700 focus:bg-white focus:ring-2 focus:ring-green-100';

function errorsFrom(err: unknown): Errors {
  const errors: Errors = {};
  if (err instanceof ApiError) {
    const map: Record<string, Field> = { label: 'label', address: 'address', city: 'city', delivery_district_id: 'district', gps_lat: 'gps', gps_lng: 'gps' };
    for (const [key, messages] of Object.entries(err.fieldErrors)) {
      const f = map[key];
      if (f && messages?.[0] && !errors[f]) errors[f] = messages[0];
    }
  }
  if (Object.keys(errors).length === 0) errors.form = errorMessage(err, "L'adresse n'a pas pu être enregistrée. Réessayez.");
  return errors;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="mt-1.5 text-sm font-semibold text-red-700">{message}</p>;
}

/**
 * « Mes adresses de livraison » (profil) : plusieurs adresses (Maison, Bureau…), une par défaut,
 * proposées ensuite au moment de commander.
 */
export default function AddressBookSection() {
  const { user, saveAddress, deleteAddress, setDefaultAddress } = useAuth();
  const { showToast } = useToast();
  const addresses = user?.addresses ?? [];
  // null : formulaire fermé ; 'new' : ajout ; sinon id de l'adresse modifiée.
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const addressRef = useRef<HTMLTextAreaElement>(null);

  const full = addresses.length >= MAX_SAVED_ADDRESSES;

  // Quartiers livrables (seulement si les zones de livraison sont activées dans la console).
  const [districts, setDistricts] = useState<DeliveryDistrictOption[]>([]);
  useEffect(() => {
    const ctrl = new AbortController();
    apiGetDeliveryOptions(ctrl.signal)
      .then(o => setDistricts(o.zonesEnabled ? o.districts : []))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);
  const districtName = (id?: number | null) => districts.find(d => d.id === id)?.name;
  const communes = [...new Set(districts.map(d => d.commune || 'Autres quartiers'))];

  function open(a?: SavedAddress) {
    setErrors({});
    setConfirmDelete(null);
    if (a) {
      setDraft({ label: a.label, address: a.address, city: a.city, lat: a.gps_lat, lng: a.gps_lng, districtId: a.deliveryDistrictId ?? null, isDefault: a.isDefault });
      setEditing(a.id);
    } else {
      setDraft({ ...EMPTY, label: addresses.length === 0 ? 'Maison' : '' });
      setEditing('new');
    }
    requestAnimationFrame(() => addressRef.current?.focus());
  }

  function close() {
    setEditing(null);
    setErrors({});
    requestAnimationFrame(() => titleRef.current?.focus());
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local: Errors = {};
    if (draft.address.trim().length < 3) local.address = "Indiquez l'adresse (quartier, rue, repère…).";
    // Quartiers activés : le quartier est demandé ici (plus à la commande) et la ville s'en déduit.
    const district = districts.find(d => d.id === draft.districtId);
    const city = district ? districtCity(district) : draft.city;
    if (districts.length > 0) {
      if (!district) local.district = 'Choisissez le quartier.';
    } else if (!city) local.city = 'Choisissez la ville.';
    if (Object.keys(local).length) { setErrors(local); return; }

    setSaving(true);
    try {
      await saveAddress(
        { label: draft.label, address: draft.address, city, gps_lat: draft.lat, gps_lng: draft.lng, deliveryDistrictId: draft.districtId, isDefault: draft.isDefault },
        editing === 'new' || editing === null ? undefined : editing,
      );
      showToast(editing === 'new' ? 'Adresse ajoutée' : 'Adresse modifiée');
      close();
    } catch (err) {
      setErrors(errorsFrom(err));
    } finally {
      setSaving(false);
    }
  }

  async function run(id: string, action: () => Promise<unknown>, done: string) {
    setBusyId(id);
    try {
      await action();
      showToast(done);
    } catch (err) {
      showToast(errorMessage(err), 'error');
    } finally {
      setBusyId(null);
      setConfirmDelete(null);
    }
  }

  const btn = 'inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-bold transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-700 disabled:opacity-50 cursor-pointer';

  return (
    <section aria-labelledby="address-book-title" className="space-y-3 border-t border-gray-100 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 id="address-book-title" ref={titleRef} tabIndex={-1} className="text-lg font-black text-gray-900 focus:outline-none">Mes adresses de livraison</h3>
          <p className="text-sm text-gray-600">Maison, bureau, famille… Choisissez-en une au moment de commander.</p>
        </div>
        {editing === null && (
          <button
            type="button"
            onClick={() => open()}
            disabled={full}
            className={`${btn} bg-green-600 px-4 text-white shadow-md shadow-green-200 hover:bg-green-700 active:scale-95`}
          >
            <Plus aria-hidden="true" className="h-5 w-5" /> Ajouter une adresse
          </button>
        )}
      </div>
      {full && editing === null && (
        <p className="text-sm text-gray-600">Vous avez atteint {MAX_SAVED_ADDRESSES} adresses : supprimez-en une pour en ajouter une autre.</p>
      )}

      {addresses.length === 0 && editing === null && (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-gray-200 p-4 text-sm text-gray-700">
          <MapPin aria-hidden="true" className="h-6 w-6 shrink-0 text-green-700" />
          Aucune adresse enregistrée. Ajoutez-en une pour commander plus vite.
        </div>
      )}

      <ul className="space-y-2">
        {addresses.map(a => (
          <li key={a.id} className={`rounded-2xl border-2 p-4 ${a.isDefault ? 'border-green-600 bg-green-50/60' : 'border-gray-100 bg-gray-50'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-gray-900">{a.label || 'Adresse'}</span>
              {a.isDefault && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">Par défaut</span>}
            </div>
            <p className="mt-1 break-words text-sm text-gray-800">{a.address}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-gray-600">
              <span>{districtName(a.deliveryDistrictId) ? `${districtName(a.deliveryDistrictId)}, ` : ''}{a.city}</span>
              {a.gps_lat != null && a.gps_lng != null && (
                <a
                  href={`https://www.google.com/maps?q=${a.gps_lat},${a.gps_lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 font-bold text-green-800 hover:bg-white focus:outline-none focus:ring-2 focus:ring-green-700"
                >
                  <MapPin aria-hidden="true" className="h-4 w-4" /> Voir sur la carte
                </a>
              )}
            </p>

            {confirmDelete === a.id ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-red-50 p-2" role="group" aria-label={`Confirmer la suppression de ${a.label || 'cette adresse'}`}>
                <span className="px-1 text-sm font-semibold text-red-900">Supprimer cette adresse ?</span>
                <button type="button" onClick={() => run(a.id, () => deleteAddress(a.id), 'Adresse supprimée')} disabled={busyId === a.id} className={`${btn} bg-red-600 text-white hover:bg-red-700`}>
                  Oui, supprimer
                </button>
                <button type="button" onClick={() => setConfirmDelete(null)} className={`${btn} bg-white text-gray-800 hover:bg-gray-100`}>Annuler</button>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1">
                <button type="button" onClick={() => open(a)} disabled={busyId !== null} className={`${btn} text-gray-800 hover:bg-white`} aria-label={`Modifier ${a.label || 'cette adresse'}`}>
                  <Pencil aria-hidden="true" className="h-4 w-4" /> Modifier
                </button>
                {!a.isDefault && (
                  <button type="button" onClick={() => run(a.id, () => setDefaultAddress(a.id), 'Adresse par défaut changée')} disabled={busyId !== null} className={`${btn} text-green-800 hover:bg-white`} aria-label={`Utiliser ${a.label || 'cette adresse'} par défaut`}>
                    <Star aria-hidden="true" className="h-4 w-4" /> Par défaut
                  </button>
                )}
                <button type="button" onClick={() => setConfirmDelete(a.id)} disabled={busyId !== null} className={`${btn} text-red-700 hover:bg-white`} aria-label={`Supprimer ${a.label || 'cette adresse'}`}>
                  <Trash2 aria-hidden="true" className="h-4 w-4" /> Supprimer
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing !== null && (
        <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl border border-green-100 bg-white p-4 shadow-sm" aria-labelledby="address-form-title">
          <h4 id="address-form-title" className="text-base font-bold text-gray-900">{editing === 'new' ? 'Nouvelle adresse' : 'Modifier l’adresse'}</h4>

          <div>
            <label htmlFor="address-book-label" className="mb-1 block text-sm font-semibold text-gray-800">Nom de l'adresse (facultatif)</label>
            <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Noms proposés">
              {ADDRESS_LABEL_SUGGESTIONS.map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDraft(d => ({ ...d, label: s }))}
                  aria-pressed={draft.label === s}
                  className={`min-h-11 rounded-full border px-4 text-sm font-bold transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-600 active:scale-95 ${draft.label === s ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white text-gray-800 hover:border-green-400'}`}
                >
                  {s}
                </button>
              ))}
            </div>
            <input id="address-book-label" type="text" maxLength={40} value={draft.label} onChange={e => setDraft(d => ({ ...d, label: e.target.value }))} placeholder="Ex : Chez maman" className={`${fieldClass} min-h-11 border-gray-300`} />
            <FieldError id="address-book-label-error" message={errors.label} />
          </div>

          <div>
            <label htmlFor="address-book-address" className="mb-1 block text-sm font-semibold text-gray-800">Adresse *</label>
            <textarea
              ref={addressRef}
              id="address-book-address"
              rows={3}
              maxLength={500}
              value={draft.address}
              onChange={e => { setDraft(d => ({ ...d, address: e.target.value })); setErrors(x => ({ ...x, address: undefined })); }}
              placeholder="Ex : Badalabougou, rue 12, près de la pharmacie"
              autoComplete="street-address"
              aria-invalid={errors.address ? true : undefined}
              aria-describedby={errors.address ? 'address-book-address-error' : undefined}
              className={`${fieldClass} resize-y ${errors.address ? 'border-red-600' : 'border-gray-300'}`}
            />
            <FieldError id="address-book-address-error" message={errors.address} />
          </div>

          {districts.length === 0 && <div>
            <label htmlFor="address-book-city" className="mb-1 block text-sm font-semibold text-gray-800">Ville *</label>
            <select
              id="address-book-city"
              value={draft.city}
              onChange={e => { setDraft(d => ({ ...d, city: e.target.value })); setErrors(x => ({ ...x, city: undefined })); }}
              aria-invalid={errors.city ? true : undefined}
              aria-describedby={errors.city ? 'address-book-city-error' : undefined}
              className={`${fieldClass} min-h-11 ${errors.city ? 'border-red-600' : 'border-gray-300'}`}
            >
              <option value="">Sélectionner une ville</option>
              {DELIVERY_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <FieldError id="address-book-city-error" message={errors.city} />
          </div>}

          {districts.length > 0 && (
            <div>
              <label htmlFor="address-book-district" className="mb-1 block text-sm font-semibold text-gray-800">Quartier *</label>
              <select
                id="address-book-district"
                value={draft.districtId ?? ''}
                onChange={e => { const v = e.target.value; setDraft(d => ({ ...d, districtId: v ? Number(v) : null })); setErrors(x => ({ ...x, district: undefined })); }}
                aria-invalid={errors.district ? true : undefined}
                aria-describedby={errors.district ? 'address-book-district-error' : 'address-book-district-help'}
                className={`${fieldClass} min-h-11 ${errors.district ? 'border-red-600' : 'border-gray-300'}`}
              >
                <option value="">Choisir le quartier</option>
                {communes.map(c => (
                  <optgroup key={c} label={c}>
                    {districts.filter(d => (d.commune || 'Autres quartiers') === c).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </optgroup>
                ))}
              </select>
              <p id="address-book-district-help" className="mt-1 text-sm text-gray-600">Il fixe le prix de la livraison. On ne vous le redemandera pas à la commande.</p>
              <FieldError id="address-book-district-error" message={errors.district} />
            </div>
          )}

          <div className="space-y-2 rounded-xl bg-green-50/60 p-3">
            <p className="text-sm font-semibold text-gray-800">Position GPS (facultatif)</p>
            <LocationPicker
              currentLat={draft.lat ?? undefined}
              currentLng={draft.lng ?? undefined}
              onLocationSelect={(lat, lng) => setDraft(d => ({ ...d, lat, lng }))}
            />
            {draft.lat != null && draft.lng != null && (
              <button type="button" onClick={() => setDraft(d => ({ ...d, lat: null, lng: null }))} className={`${btn} text-red-700 hover:bg-white`}>
                Retirer la position
              </button>
            )}
            <FieldError id="address-book-gps-error" message={errors.gps} />
          </div>

          {!(editing !== 'new' && addresses.find(a => a.id === editing)?.isDefault) && addresses.length > 0 && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={draft.isDefault} onChange={e => setDraft(d => ({ ...d, isDefault: e.target.checked }))} className="h-5 w-5 accent-green-600" />
              <span className="text-sm font-semibold text-gray-800">Utiliser comme adresse par défaut</span>
            </label>
          )}

          {errors.form && <p role="alert" className="text-sm font-semibold text-red-700">{errors.form}</p>}

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className={`${btn} bg-green-600 px-5 text-white hover:bg-green-700 active:scale-95`}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
            <button type="button" onClick={close} disabled={saving} className={`${btn} border border-gray-300 bg-white px-5 text-gray-800 hover:bg-gray-50`}>
              Annuler
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
