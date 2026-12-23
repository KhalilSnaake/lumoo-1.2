import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../lib/http';
import { apiGetDeliveryOptions, districtCity, quoteDelivery } from '../services/delivery';
import type { DeliveryOptions, DeliverySlotOption } from '../types/delivery';

/** Clé d'un créneau choisi : « id|AAAA-MM-JJ », ou « asap » (dès que possible). */
export type SlotKey = string;
export const ASAP: SlotKey = 'asap';

/** Refus du serveur qui concerne la livraison (quartier, créneau complet, minimum de commande). */
export function isDeliveryError(err: unknown): boolean {
  return err instanceof ApiError && ['delivery_district_id', 'delivery_slot_id', 'delivery_date', 'items']
    .some((f) => !!err.fieldErrors[f]);
}

/** Clé d'un créneau proposé. */
export const slotKey = (s: Pick<DeliverySlotOption, 'slotId' | 'date'>): SlotKey => `${s.slotId}|${s.date}`;

// Dernier choix de la visite : fermer puis rouvrir le panier (ou passer du panier au composeur)
// ne fait pas tout re-choisir. En mémoire seulement : un rechargement de la page repart de zéro.
// Lié au compte connecté (ownerId) : un autre compte sur le même appareil repart d'un choix vide.
const remembered: { ownerId: string | null; districtId: number | null; slot: SlotKey } = { ownerId: null, districtId: null, slot: '' };

/**
 * Choix de livraison à la commande : quartier, créneau, frais affichés.
 * Les réglages viennent de la console (onglet Livraison) ; le serveur recalcule tout à la commande.
 * addressDistrictId : quartier de l'adresse enregistrée choisie. S'il est livrable, il s'applique
 * d'office et n'est pas redemandé.
 */
export function useDeliveryChoice(subtotal: number, enabled = true, ownerId: string | null = null, addressDistrictId: number | null = null) {
  const [options, setOptions] = useState<DeliveryOptions | null>(null);
  const [loadError, setLoadError] = useState(false);
  const sameOwner = remembered.ownerId === ownerId;
  const [pickedDistrictId, setDistrictId] = useState<number | null>(() => (sameOwner ? remembered.districtId : null));
  const [pickedSlot, setSlot] = useState<SlotKey>(() => (sameOwner ? remembered.slot : ''));
  // Rien de choisi : « Dès que possible » est coché d'avance quand la console le propose.
  const slot: SlotKey = pickedSlot || (options?.slotsEnabled && options.asapEnabled ? ASAP : '');
  const districtFromAddress = !!options?.zonesEnabled && addressDistrictId != null
    && options.districts.some((d) => d.id === addressDistrictId);
  const districtId = districtFromAddress ? addressDistrictId : pickedDistrictId;
  // Changement de compte pendant que l'écran est ouvert : on repart d'un choix vide.
  const ownerRef = useRef(ownerId);
  useEffect(() => {
    if (ownerRef.current !== ownerId) {
      ownerRef.current = ownerId;
      setDistrictId(null);
      setSlot('');
      Object.assign(remembered, { ownerId, districtId: null, slot: '' });
      return;
    }
    Object.assign(remembered, { ownerId, districtId: pickedDistrictId, slot: pickedSlot });
  }, [ownerId, pickedDistrictId, pickedSlot]);
  const abortRef = useRef<AbortController | null>(null);

  const reload = useCallback(() => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoadError(false);
    apiGetDeliveryOptions(ctrl.signal)
      .then((o) => { if (!ctrl.signal.aborted) setOptions(o); })
      .catch(() => { if (!ctrl.signal.aborted) setLoadError(true); });
  }, []);

  // Chargé à l'ouverture de l'écran de commande (rechargé à chaque ouverture : places à jour).
  useEffect(() => {
    if (!enabled) return;
    reload();
    return () => abortRef.current?.abort();
  }, [reload, enabled]);

  // Après un rechargement : un quartier qui n'est plus livrable, ou un créneau devenu complet ou
  // disparu, est retiré du choix (le client en choisit un autre).
  useEffect(() => {
    if (!options) return;
    if (pickedDistrictId != null && !options.districts.some((d) => d.id === pickedDistrictId)) setDistrictId(null);
    if (pickedSlot === ASAP && !options.asapEnabled) setSlot('');
    if (pickedSlot && pickedSlot !== ASAP && !options.slots.some((s) => s.open && slotKey(s) === pickedSlot)) setSlot('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  const quote = useMemo(() => quoteDelivery(options, districtId, subtotal), [options, districtId, subtotal]);

  const needsDistrict = !!options?.zonesEnabled;
  /** La ville se déduit du quartier : demandée seulement quand les quartiers sont éteints. */
  const needsCity = !!options && !needsDistrict;
  const district = needsDistrict ? options?.districts.find((d) => d.id === districtId) : undefined;
  const showSlots = !!options?.slotsEnabled;
  const needsSlot = showSlots && !options?.asapEnabled;
  const chosenSlot = slot && slot !== ASAP ? options?.slots.find((s) => slotKey(s) === slot) ?? null : null;

  /** Ce qui manque encore côté livraison (null : rien, on peut continuer). */
  const missing: string | null = !options
    ? (loadError ? 'Les options de livraison ne se sont pas chargées.' : 'Chargement des options de livraison…')
    : needsDistrict && districtId == null ? 'Choisissez votre quartier.'
    : needsSlot && !chosenSlot ? 'Choisissez un créneau de livraison.'
    : quote.missingForMinimum > 0 ? 'Le minimum de commande n\'est pas atteint.'
    : null;

  return {
    options,
    loadError,
    reload,
    districtId,
    setDistrictId,
    /** true : quartier repris de l'adresse enregistrée, à ne pas redemander. */
    districtFromAddress,
    districtName: district?.name ?? '',
    slot,
    setSlot,
    chosenSlot,
    quote,
    needsDistrict,
    needsCity,
    /** Ville du quartier choisi (null : pas de quartier, la ville saisie compte). */
    districtCity: district ? districtCity(district) : null,
    showSlots,
    needsSlot,
    missing,
    ready: missing === null,
    /** Total à payer affiché (articles + livraison). */
    amountDue: subtotal + quote.fee,
    /** Champs à joindre à createOrder. */
    orderFields: {
      deliveryDistrictId: needsDistrict ? districtId ?? undefined : undefined,
      deliverySlotId: showSlots && chosenSlot ? chosenSlot.slotId : undefined,
      deliveryDate: showSlots && chosenSlot ? chosenSlot.date : undefined,
    },
  };
}

export type DeliveryChoice = ReturnType<typeof useDeliveryChoice>;
