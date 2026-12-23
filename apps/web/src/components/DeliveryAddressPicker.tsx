import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SavedAddress } from '@lumoo/core';

export const DELIVERY_CITIES = ['Bamako', 'Kati'];

/** Étiquettes proposées en un tap (le client peut aussi écrire la sienne). */
export const ADDRESS_LABEL_SUGGESTIONS = ['Maison', 'Bureau', 'Famille'];

/** Les clés gps_* ne sont présentes que si la position change (choix d'une adresse enregistrée). */
export interface PickedAddress {
  address: string;
  city: string;
  gps_lat?: number;
  gps_lng?: number;
  /** Quartier de l'adresse enregistrée (présent seulement au choix d'une adresse du carnet). */
  districtId?: number | null;
}

/** Applique un choix du sélecteur aux états du formulaire de commande. */
export function applyPickedAddress(
  p: PickedAddress,
  set: {
    address: (v: string) => void;
    city: (v: string) => void;
    gps: (v: { lat?: number; lng?: number }) => void;
    district?: (id: number | null) => void;
  },
) {
  set.address(p.address);
  set.city(p.city);
  if ('gps_lat' in p) set.gps({ lat: p.gps_lat, lng: p.gps_lng });
  if ('districtId' in p) set.district?.(p.districtId ?? null);
}

interface Props {
  idPrefix: string;
  /** Carnet du client connecté (adresse par défaut en premier). Vide : saisie libre seulement. */
  addresses: SavedAddress[];
  address: string;
  city: string;
  /** false : la ville n'est pas demandée (déduite du quartier de livraison). */
  showCity?: boolean;
  /** Choix du quartier, affiché sous l'adresse quand le client en saisit une nouvelle. */
  districtField?: ReactNode;
  onChange: (picked: PickedAddress) => void;
  /** « Enregistrer cette adresse » : coché par défaut pour une nouvelle adresse. */
  save: boolean;
  onSaveChange: (save: boolean) => void;
  label: string;
  onLabelChange: (label: string) => void;
  /** Sélection reprise (panier fermé puis rouvert) : rien n'est réappliqué, le quartier choisi reste. */
  initialSelected?: string | 'new' | null;
  onSelectedChange?: (selected: string | 'new' | null) => void;
}

const fieldClass = 'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-base text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-green-600';

/**
 * Choix de l'adresse de livraison à la commande : une des adresses enregistrées (cartes radio),
 * ou une nouvelle adresse, que le client peut ajouter à son carnet.
 */
export default function DeliveryAddressPicker({
  idPrefix, addresses, address, city, showCity = true, districtField, onChange, save, onSaveChange, label, onLabelChange, initialSelected = null, onSelectedChange,
}: Props) {
  const [selected, setSelected] = useState<string | 'new' | null>(initialSelected);
  const selectedChangeRef = useRef(onSelectedChange);
  selectedChangeRef.current = onSelectedChange;
  useEffect(() => { selectedChangeRef.current?.(selected); }, [selected]);
  const newAddressRef = useRef<HTMLTextAreaElement>(null);
  const hasSaved = addresses.length > 0;

  // Carnet chargé (ou client connecté en cours de commande) : l'adresse par défaut est choisie,
  // sauf si le client a déjà commencé à écrire une autre adresse.
  useEffect(() => {
    if (selected !== null && selected !== 'new') {
      if (!addresses.some(a => a.id === selected)) setSelected(null);
      return;
    }
    if (!hasSaved) { if (selected === null) setSelected('new'); return; }
    const typed = address.trim();
    const match = addresses.find(a => a.address.trim() === typed && (!city || a.city === city));
    if (selected === null || (selected === 'new' && (!typed || match))) {
      const pick = match ?? (typed ? null : addresses[0]);
      if (pick) choose(pick);
      else setSelected('new');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addresses]);

  function choose(a: SavedAddress) {
    setSelected(a.id);
    onChange({ address: a.address, city: a.city, gps_lat: a.gps_lat ?? undefined, gps_lng: a.gps_lng ?? undefined, districtId: a.deliveryDistrictId ?? null });
  }

  function chooseNew() {
    if (selected !== 'new') onChange({ address: '', city: '', gps_lat: undefined, gps_lng: undefined, districtId: null });
    setSelected('new');
    // Le champ apparaît au rendu suivant.
    requestAnimationFrame(() => newAddressRef.current?.focus());
  }

  const showNewFields = !hasSaved || selected === 'new';

  return (
    <div className="space-y-3">
      {hasSaved && (
        <fieldset>
          <legend className="mb-2 block text-sm font-semibold text-gray-700">Adresse de livraison *</legend>
          <div className="space-y-2">
            {addresses.map(a => {
              const checked = selected === a.id;
              return (
                <label
                  key={a.id}
                  className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-2xl border-2 p-3 transition-colors duration-200 focus-within:ring-2 focus-within:ring-green-600 ${checked ? 'border-green-600 bg-green-50' : 'border-gray-200 bg-white hover:border-green-300'}`}
                >
                  <input
                    type="radio"
                    name={`${idPrefix}-address-choice`}
                    checked={checked}
                    onChange={() => choose(a)}
                    className="mt-1 h-5 w-5 shrink-0 accent-green-600"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-gray-900">{a.label || 'Adresse'}</span>
                      {a.isDefault && <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-900">Par défaut</span>}
                    </span>
                    <span className="mt-0.5 block break-words text-sm text-gray-700">{a.address}</span>
                    <span className="block text-sm text-gray-600">
                      {a.city}{a.gps_lat != null && a.gps_lng != null ? ' · position GPS enregistrée' : ''}
                    </span>
                  </span>
                </label>
              );
            })}
            <label
              className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed p-3 transition-colors duration-200 focus-within:ring-2 focus-within:ring-green-600 ${selected === 'new' ? 'border-green-600 bg-green-50' : 'border-gray-300 bg-white hover:border-green-300'}`}
            >
              <input
                type="radio"
                name={`${idPrefix}-address-choice`}
                checked={selected === 'new'}
                onChange={chooseNew}
                className="h-5 w-5 shrink-0 accent-green-600"
              />
              <span className="font-bold text-green-800">Livrer à une nouvelle adresse</span>
            </label>
          </div>
        </fieldset>
      )}

      {showNewFields && (
        <div className={hasSaved ? 'space-y-3 rounded-2xl border border-gray-200 p-3' : 'space-y-3'}>
          <div>
            <label htmlFor={`${idPrefix}-address`} className="mb-1.5 block text-sm font-semibold text-gray-700">
              {hasSaved ? 'Nouvelle adresse *' : 'Adresse exacte *'}
            </label>
            <textarea
              ref={newAddressRef}
              id={`${idPrefix}-address`}
              value={address}
              onChange={e => onChange({ address: e.target.value, city })}
              placeholder={showCity ? 'Ex : Badalabougou, près de la pharmacie' : 'Ex : rue 12, près de la pharmacie'}
              autoComplete="street-address"
              maxLength={500}
              required
              rows={3}
              className={`${fieldClass} resize-none`}
            />
          </div>
          {districtField}
          {showCity && <div>
            <label htmlFor={`${idPrefix}-city`} className="mb-1.5 block text-sm font-semibold text-gray-700">Ville *</label>
            <select
              id={`${idPrefix}-city`}
              value={city}
              onChange={e => onChange({ address, city: e.target.value })}
              required
              className={`${fieldClass} min-h-11`}
            >
              <option value="">-- Choisir la ville --</option>
              {DELIVERY_CITIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>}

          <div className="rounded-xl bg-gray-50 p-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={save}
                onChange={e => onSaveChange(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-green-600"
              />
              <span className="text-sm font-semibold text-gray-800">Enregistrer cette adresse dans mes adresses</span>
            </label>
            {save && (
              <div className="mt-2">
                <label htmlFor={`${idPrefix}-address-label`} className="mb-1.5 block text-sm font-semibold text-gray-700">Nom de l'adresse (facultatif)</label>
                <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Noms proposés">
                  {ADDRESS_LABEL_SUGGESTIONS.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => onLabelChange(s)}
                      aria-pressed={label === s}
                      className={`min-h-11 rounded-full border px-4 text-sm font-bold transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-green-600 active:scale-95 ${label === s ? 'border-green-600 bg-green-600 text-white' : 'border-gray-300 bg-white text-gray-800 hover:border-green-400'}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <input
                  id={`${idPrefix}-address-label`}
                  type="text"
                  value={label}
                  onChange={e => onLabelChange(e.target.value)}
                  maxLength={40}
                  placeholder="Ex : Chez maman"
                  className={`${fieldClass} min-h-11`}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
