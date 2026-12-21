import type {
  DeliveryClosure, DeliveryConfig, DeliveryDistrict, DeliveryPlanning, DeliverySettings, DeliverySlotTemplate, DeliveryZone,
} from '../types/delivery';
import type { Order } from '../types/app';
import { http, type Wrapped } from '../lib/http';
import { toOrder } from './mappers';

// Fichier à part : la boutique et l'appli n'importent que services/delivery.ts, ce code d'administration
// ne se retrouve donc jamais dans leurs fichiers (vérifié avant chaque mise en ligne).

// ─── Console (onglet Livraison) ───

const base = '/admin/delivery';

export async function apiGetDeliveryConfig(): Promise<DeliveryConfig> {
  const { data } = await http.get<Wrapped<DeliveryConfig>>(base);
  return data;
}

export async function apiUpdateDeliverySettings(values: Partial<DeliverySettings>): Promise<DeliverySettings> {
  const { data } = await http.put<Wrapped<DeliverySettings>>(`${base}/settings`, values);
  return data;
}

export async function apiSaveDeliveryZone(values: Partial<DeliveryZone>, id?: number): Promise<DeliveryZone> {
  const { data } = id
    ? await http.patch<Wrapped<DeliveryZone>>(`${base}/zones/${id}`, values)
    : await http.post<Wrapped<DeliveryZone>>(`${base}/zones`, values);
  return data;
}

export async function apiDeleteDeliveryZone(id: number): Promise<void> {
  await http.delete(`${base}/zones/${id}`);
}

export async function apiSaveDeliveryDistrict(values: Partial<DeliveryDistrict>, id?: number): Promise<DeliveryDistrict> {
  const { data } = id
    ? await http.patch<Wrapped<DeliveryDistrict>>(`${base}/districts/${id}`, values)
    : await http.post<Wrapped<DeliveryDistrict>>(`${base}/districts`, values);
  return data;
}

/** Rattache plusieurs quartiers à une zone (null : les détache). */
export async function apiAssignDeliveryDistricts(ids: number[], zoneId: number | null): Promise<DeliveryDistrict[]> {
  const { data } = await http.post<Wrapped<DeliveryDistrict[]>>(`${base}/districts/assign`, { ids, delivery_zone_id: zoneId });
  return data;
}

export async function apiDeleteDeliveryDistrict(id: number): Promise<void> {
  await http.delete(`${base}/districts/${id}`);
}

/** Crée le même créneau sur plusieurs jours de la semaine. */
export async function apiCreateDeliverySlots(
  values: Omit<DeliverySlotTemplate, 'id' | 'weekday' | 'is_active'> & { weekdays: number[]; is_active?: boolean },
): Promise<DeliverySlotTemplate[]> {
  const { data } = await http.post<Wrapped<DeliverySlotTemplate[]>>(`${base}/slots`, values);
  return data;
}

export async function apiUpdateDeliverySlot(id: number, values: Partial<DeliverySlotTemplate>): Promise<DeliverySlotTemplate> {
  const { data } = await http.patch<Wrapped<DeliverySlotTemplate>>(`${base}/slots/${id}`, values);
  return data;
}

export async function apiDeleteDeliverySlot(id: number): Promise<void> {
  await http.delete(`${base}/slots/${id}`);
}

export async function apiCreateDeliveryClosure(date: string, reason: string): Promise<DeliveryClosure> {
  const { data } = await http.post<Wrapped<DeliveryClosure>>(`${base}/closures`, { date, reason });
  return data;
}

export async function apiDeleteDeliveryClosure(id: number): Promise<void> {
  await http.delete(`${base}/closures/${id}`);
}

export async function apiGetDeliveryPlanning(date?: string): Promise<DeliveryPlanning> {
  const { data } = await http.get<Wrapped<DeliveryPlanning>>(`${base}/planning`, { query: date ? { date } : undefined });
  return data;
}

/**
 * Correction de la livraison d'une commande : frais (geste commercial), quartier, créneau.
 * `slot: null` retire le créneau ; un créneau donné est réservé même s'il est complet.
 */
export async function apiUpdateOrderDelivery(
  orderId: string,
  values: { deliveryFee?: number; deliveryDistrictId?: number | null; slot?: { slotId: number; date: string } | null },
): Promise<Order> {
  const body: Record<string, unknown> = {};
  if (values.deliveryFee !== undefined) body.delivery_fee = values.deliveryFee;
  if (values.deliveryDistrictId !== undefined) body.delivery_district_id = values.deliveryDistrictId;
  if (values.slot !== undefined) {
    body.delivery_slot_id = values.slot?.slotId ?? null;
    if (values.slot) body.delivery_date = values.slot.date;
  }
  const { data } = await http.patch<Wrapped<Record<string, unknown>>>(`/admin/orders/${encodeURIComponent(orderId)}`, body);
  return toOrder(data);
}
