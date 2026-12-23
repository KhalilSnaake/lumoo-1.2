import type { DeliveryOptions, DeliveryQuote } from '../types/delivery';
import { http, type Wrapped } from '../lib/http';

/* eslint-disable @typescript-eslint/no-explicit-any */

// ─── Boutique et appli ───

/** Quartiers, frais, créneaux et offre en cours, en un seul appel (affichage seulement). */
export async function apiGetDeliveryOptions(signal?: AbortSignal): Promise<DeliveryOptions> {
  const { data: d } = await http.get<Wrapped<any>>('/delivery/options', { signal });
  return {
    zonesEnabled: !!d.zones_enabled,
    slotsEnabled: !!d.slots_enabled,
    asapEnabled: !!d.asap_enabled,
    defaultFee: d.default_fee ?? 0,
    freeDeliveryThreshold: d.free_delivery_threshold ?? null,
    minOrderAmount: d.min_order_amount ?? null,
    launchOffer: d.launch_offer ? { endsOn: d.launch_offer.ends_on } : null,
    districts: (d.districts ?? []).map((x: any) => ({
      id: x.id,
      name: x.name,
      commune: x.commune ?? '',
      zone: x.zone ?? '',
      fee: x.fee ?? 0,
      freeFrom: x.free_from ?? null,
    })),
    slots: (d.slots ?? []).map((s: any) => ({
      slotId: s.slot_id,
      date: s.date,
      start: s.start,
      end: s.end,
      label: s.label,
      remaining: s.remaining ?? null,
      open: !!s.open,
    })),
  };
}

/**
 * Frais affichés à l'écran, mêmes règles que le serveur (App\Support\Delivery\DeliveryPricing) :
 * offre de lancement → 0 ; total ≥ seuil (de la zone, sinon général) → 0 ; sinon prix de la zone
 * (ou frais uniques quand les zones sont éteintes). Le serveur reste seul juge à la commande.
 */
export function quoteDelivery(options: DeliveryOptions | null, districtId: number | null | undefined, subtotal: number): DeliveryQuote {
  const missingForMinimum = Math.max(0, (options?.minOrderAmount ?? 0) - subtotal);
  if (!options) {
    return { fee: 0, baseFee: 0, freeReason: null, threshold: null, missingForFree: null, missingForMinimum };
  }
  const district = options.zonesEnabled ? options.districts.find((d) => d.id === districtId) : undefined;
  const baseFee = options.zonesEnabled ? district?.fee ?? 0 : options.defaultFee;
  const threshold = district?.freeFrom ?? options.freeDeliveryThreshold;

  let freeReason: DeliveryQuote['freeReason'] = null;
  if (baseFee > 0 && options.launchOffer) freeReason = 'launch_offer';
  else if (baseFee > 0 && threshold != null && subtotal >= threshold) freeReason = 'threshold';

  return {
    fee: freeReason ? 0 : baseFee,
    baseFee,
    freeReason,
    threshold: threshold ?? null,
    missingForFree: baseFee > 0 && !freeReason && threshold != null ? threshold - subtotal : null,
    missingForMinimum,
  };
}

/** Livraison annoncée dans le panier, avant le choix du quartier. */
export type DeliveryHint =
  /** Offerte partout pour ce panier (until : fin de l'offre de lancement, sinon null). */
  | { kind: 'free'; until: string | null }
  /** Même prix partout. */
  | { kind: 'fee'; fee: number }
  /** Prix différent selon le quartier (from : le moins cher). */
  | { kind: 'district'; from: number };

/** Ce qu'on peut annoncer dans le panier sans connaître le quartier (null : réglages pas chargés). */
export function deliveryHint(options: DeliveryOptions | null, subtotal: number): DeliveryHint | null {
  if (!options) return null;
  const ids = options.zonesEnabled ? options.districts.map((d) => d.id) : [null];
  if (ids.length === 0) return null;
  const fees = ids.map((id) => quoteDelivery(options, id, subtotal).fee);
  const min = Math.min(...fees);
  const max = Math.max(...fees);
  if (max === 0) return { kind: 'free', until: options.launchOffer?.endsOn ?? null };
  return min === max ? { kind: 'fee', fee: max } : { kind: 'district', from: min };
}

/** Ville d'une commande d'après son quartier : « Kati » pour Kati, « Bamako » pour les autres. */
export function districtCity(district: { name: string }): string {
  return district.name.trim().toLowerCase() === 'kati' ? 'Kati' : 'Bamako';
}

/** « 31 mars » à partir de « 2027-03-31 » (sans décalage de fuseau). */
export function formatDayMonth(isoDate: string): string {
  const months = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const [, m, d] = isoDate.split('-').map(Number);
  return m && d ? `${d === 1 ? '1er' : d} ${months[m - 1]}` : isoDate;
}

const WEEKDAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

/** Date du jour à Bamako (UTC toute l'année), décalée de `offsetDays`. */
function bamakoDate(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** « Aujourd'hui », « Demain », « Lundi 23 décembre ». */
export function deliveryDayHeading(isoDate: string): string {
  if (isoDate === bamakoDate()) return "Aujourd'hui";
  if (isoDate === bamakoDate(1)) return 'Demain';
  const weekday = WEEKDAYS[new Date(`${isoDate}T12:00:00Z`).getUTCDay()];
  return `${weekday} ${formatDayMonth(isoDate)}`;
}

/**
 * Heure lisible d'un créneau : « 14 h », « 14 h 30 ».
 * Accepte « 14:00 » ou la date complète envoyée par l'API (« 2026-12-22T14:00:00+00:00 »).
 * Bamako est à l'heure UTC toute l'année (pas d'heure d'été) : on lit l'heure UTC.
 */
export function deliveryHour(value: string): string {
  let h: number;
  let m: number;
  const hhmm = /^(\d{1,2}):(\d{2})/.exec(value);
  if (hhmm && !value.includes('T')) {
    h = Number(hhmm[1]);
    m = Number(hhmm[2]);
  } else {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    h = d.getUTCHours();
    m = d.getUTCMinutes();
  }
  return `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`;
}

/** Créneaux regroupés par jour, dans l'ordre reçu. */
export function groupSlotsByDay<T extends { date: string }>(slots: T[]): [string, T[]][] {
  const days = new Map<string, T[]>();
  for (const s of slots) days.set(s.date, [...(days.get(s.date) ?? []), s]);
  return [...days.entries()];
}

/** Quartiers regroupés par commune (« Autres quartiers » sans commune). */
export function groupDistrictsByCommune<T extends { commune: string }>(districts: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const d of districts) {
    const c = d.commune || 'Autres quartiers';
    groups.set(c, [...(groups.get(c) ?? []), d]);
  }
  return [...groups.entries()];
}
