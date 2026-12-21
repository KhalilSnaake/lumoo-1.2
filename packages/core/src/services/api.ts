import type { Order, OrderStatus, CreateOrderInput, PaymentMethod } from '../types';
import { http, ApiError, type Paginated, type Wrapped } from '../lib/http';
import { toOrder } from './mappers';

/* eslint-disable @typescript-eslint/no-explicit-any */

// ─── Commandes ───
// Le front n'envoie que les produits, les quantités et les coordonnées de livraison.
// L'API calcule elle-même les prix, le total, le numéro et le code de livraison :
// rien de ce qui touche à l'argent n'est décidé par l'appareil du client.

export async function apiCreateOrder(input: CreateOrderInput): Promise<Order> {
  const res = await http.post<Wrapped<any>>('/orders', {
    device_id: input.deviceId,
    items: input.items.map((i) => ({ product_id: i.product.id, quantity: i.quantity })),
    customer_name: input.customerName,
    customer_phone: input.customerPhone,
    address: input.address,
    city: input.city,
    gps_lat: input.gps_lat,
    gps_lng: input.gps_lng,
    payment_method: input.paymentMethod,
    payment_phone: input.paymentPhone,
    save_address: input.saveAddress || undefined,
    address_label: input.saveAddress ? input.addressLabel?.trim() || undefined : undefined,
    delivery_district_id: input.deliveryDistrictId ?? undefined,
    delivery_slot_id: input.deliverySlotId ?? undefined,
    delivery_date: input.deliverySlotId ? input.deliveryDate ?? undefined : undefined,
  });
  return toOrder(res.data);
}

/**
 * Suivi d'une commande par son numéro (invité compris).
 * Numéro seul → vue limitée (statut, articles, total) ; numéro + code → vue complète
 * (nom, adresse, GPS, livreur). L'API ne renvoie jamais le code de livraison ici.
 * Renvoie null si introuvable ou si le code est faux. Trop de codes faux pour cette
 * commande, ou trop de recherches → ApiError 429 (message en français : errorMessage()).
 */
export async function apiTrackOrder(orderId: string, deliveryCode?: string): Promise<any | null> {
  try {
    const res = await http.post<Wrapped<any>>('/orders/track', {
      order_id: orderId.trim().toUpperCase(),
      delivery_code: deliveryCode?.trim() || undefined,
    });
    const d = res.data;
    return {
      id: d.id,
      status: d.status,
      city: d.city,
      paymentMethod: d.payment_method,
      totalPrice: d.total_price,
      deliveryFee: d.delivery_fee ?? 0,
      amountDue: d.amount_due ?? d.total_price,
      deliverySlot: d.delivery_slot ?? null,
      createdAt: d.created_at,
      limited: !!d.limited,
      customerName: d.customer_name,
      address: d.address,
      gps_lat: d.gps_lat,
      gps_lng: d.gps_lng,
      livreur: d.livreur ?? null,
      items: d.items ?? [],
    };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 422)) return null;
    throw err;
  }
}

/** Commandes de la personne connectée. */
export async function apiGetOrders(): Promise<Order[]> {
  const res = await http.get<{ data: any[] }>('/orders', { query: { per_page: 200 } });
  return res.data.map(toOrder);
}

/** Console : les 200 dernières commandes, tous clients confondus. */
export async function apiGetAllOrders(): Promise<Order[]> {
  const res = await http.get<{ data: any[] }>('/admin/orders', { query: { per_page: 200 } });
  return res.data.map(toOrder);
}

export async function apiGetOrder(orderId: string): Promise<Order | undefined> {
  try {
    const res = await http.get<Wrapped<any>>(`/orders/${encodeURIComponent(orderId)}`);
    return toOrder(res.data);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return undefined;
    throw err;
  }
}

// ─── Livreur ───

/**
 * Livraisons assignées au livreur connecté. L'API (DeliveryResource) ne renvoie que l'utile :
 * ni code de livraison, ni numéro ou preuve de paiement. Commande livrée ou annulée :
 * téléphone, adresse et GPS du client arrivent vides.
 */
export async function apiGetLivreurOrders(): Promise<Order[]> {
  const res = await http.get<{ data: any[] }>('/deliveries');
  return res.data.map(toOrder);
}

export type DeliveryConfirmation = { ok: true } | { ok: false; message: string };

/**
 * Validation de livraison : le code est vérifié par l'API (5 essais au maximum par commande).
 * Code faux ou champ invalide → { ok: false, message } à afficher sous le champ
 * (le message indique les essais restants). Les autres refus (commande pas en livraison,
 * trop d'essais, réseau) sont levés en ApiError : à afficher avec errorMessage().
 */
export async function apiConfirmDelivery(
  orderId: string,
  deliveryCode: string,
  receivedBy: string,
): Promise<DeliveryConfirmation> {
  try {
    await http.post(`/deliveries/${encodeURIComponent(orderId)}/confirm`, {
      delivery_code: deliveryCode.trim(),
      received_by: receivedBy.trim(),
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof ApiError && err.status === 422) {
      return { ok: false, message: err.field('delivery_code') ?? err.field('received_by') ?? err.message };
    }
    throw err;
  }
}

// ─── Administration des commandes ───

export interface AdminOrdersQuery {
  /** Commence à 1. */
  page: number;
  perPage: number;
  status?: OrderStatus;
  /** Numéro, nom ou téléphone du client. */
  search?: string;
  livreurId?: string;
  /** Commandes confirmées ou en préparation sans livreur. */
  withoutLivreur?: boolean;
  /** Dates de commande incluses, au format AAAA-MM-JJ. */
  from?: string;
  to?: string;
  /** Commandes à livrer ce jour-là (créneau), AAAA-MM-JJ. */
  slotDate?: string;
  /** Quartier de livraison (nom exact). */
  district?: string;
}

/** Admin : une page de commandes, cherchées et filtrées par l'API sur tout l'historique. */
export async function apiGetAdminOrdersPage(q: AdminOrdersQuery): Promise<{ orders: Order[]; total: number; pageCount: number }> {
  const res = await http.get<Paginated<any>>('/admin/orders', {
    query: {
      page: q.page,
      per_page: q.perPage,
      status: q.status,
      search: q.search?.trim() || undefined,
      livreur_id: q.livreurId || undefined,
      without_livreur: q.withoutLivreur ? 1 : undefined,
      from: q.from || undefined,
      to: q.to || undefined,
      slot_date: q.slotDate || undefined,
      district: q.district || undefined,
    },
  });
  return { orders: res.data.map(toOrder), total: res.meta.total, pageCount: res.meta.last_page };
}

export async function apiUpdateOrderStatus(orderId: string, status: OrderStatus): Promise<Order | null> {
  const res = await http.patch<Wrapped<any>>(`/admin/orders/${encodeURIComponent(orderId)}/status`, { status });
  return toOrder(res.data);
}

/**
 * Admin : modification d'une commande (coordonnées, livreur, articles…).
 * Si des articles sont envoyés, l'API recalcule les prix et le total.
 */
export async function apiUpdateOrder(
  orderId: string,
  updates: Partial<Omit<Order, 'id' | 'createdAt'>>,
): Promise<Order | null> {
  const body: Record<string, unknown> = {};
  if (updates.customerName !== undefined) body.customer_name = updates.customerName;
  if (updates.customerPhone !== undefined) body.customer_phone = updates.customerPhone;
  if (updates.address !== undefined) body.address = updates.address;
  if (updates.city !== undefined) body.city = updates.city;
  if (updates.gps_lat !== undefined) body.gps_lat = updates.gps_lat;
  if (updates.gps_lng !== undefined) body.gps_lng = updates.gps_lng;
  if (updates.paymentMethod !== undefined) body.payment_method = updates.paymentMethod;
  if (updates.paymentPhone !== undefined) body.payment_phone = updates.paymentPhone;
  if (updates.status !== undefined) body.status = updates.status;
  if (updates.livreurId !== undefined) body.livreur_id = updates.livreurId || null;
  if (updates.deliveryFee !== undefined) body.delivery_fee = updates.deliveryFee;
  if (updates.items !== undefined) {
    body.items = updates.items.map((i) => ({ product_id: i.productId, quantity: i.quantity }));
  }
  const res = await http.patch<Wrapped<any>>(`/admin/orders/${encodeURIComponent(orderId)}`, body);
  return toOrder(res.data);
}

export async function apiDeleteOrder(orderId: string): Promise<boolean> {
  await http.delete(`/admin/orders/${encodeURIComponent(orderId)}`);
  return true;
}

/** Admin : dépôt d'une preuve de paiement (image ou PDF, 5 Mo max, vérifié par l'API). */
export async function apiUploadPaymentProof(orderId: string, file: Blob, fileName: string): Promise<Order> {
  const form = new FormData();
  form.append('file', file, fileName);
  const res = await http.post<Wrapped<any>>(`/admin/orders/${encodeURIComponent(orderId)}/payment-proof`, form);
  return toOrder(res.data);
}

/** Admin : suppression de la preuve de paiement (fichier et référence). */
export async function apiDeletePaymentProof(orderId: string): Promise<Order> {
  const res = await http.delete<Wrapped<any>>(`/admin/orders/${encodeURIComponent(orderId)}/payment-proof`);
  return toOrder(res.data);
}

/** Admin : lien temporaire (quelques minutes) vers la preuve de paiement. */
export async function apiGetPaymentProofUrl(orderId: string): Promise<string> {
  const res = await http.get<{ url: string }>(`/admin/orders/${encodeURIComponent(orderId)}/payment-proof`);
  return res.url;
}

// ─── Statistiques (calculées par l'API, pas dans le navigateur) ───

export interface DashboardStats {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  deliveredOrders: number;
  todayOrders: number;
  todayRevenue: number;
  byStatus: Record<OrderStatus, number>;
}

export async function apiGetStats(): Promise<DashboardStats> {
  const res = await http.get<Wrapped<any>>('/admin/stats');
  const d = res.data;
  return {
    totalOrders: d.total_orders,
    totalRevenue: d.total_revenue,
    pendingOrders: d.pending_orders,
    deliveredOrders: d.delivered_orders,
    todayOrders: d.today_orders,
    todayRevenue: d.today_revenue,
    byStatus: d.by_status ?? {},
  };
}

export interface PeriodTotals {
  orders: number;
  revenue: number;
  delivered: number;
  cancelled: number;
  averageBasket: number;
  newClients: number;
}

/** Bilan d'une période (tableau de bord admin). L'argent exclut les commandes annulées. */
export interface PeriodReport {
  totals: PeriodTotals;
  /** Période précédente de même durée. */
  previous: PeriodTotals;
  byStatus: Record<OrderStatus, number>;
  byDay: { date: string; orders: number; revenue: number }[];
  topProducts: { productId: number | null; name: string; quantity: number; revenue: number }[];
  couriers: { id: string; name: string; delivered: number; assigned: number }[];
  byPaymentMethod: { paymentMethod: PaymentMethod; orders: number; revenue: number }[];
  /** À traiter maintenant, quelle que soit la période. */
  waiting: { toConfirm: number; withoutCourier: number };
}

const toTotals = (t: any): PeriodTotals => ({
  orders: t.orders,
  revenue: t.revenue,
  delivered: t.delivered,
  cancelled: t.cancelled,
  averageBasket: t.average_basket,
  newClients: t.new_clients,
});

/** `from` et `to` inclus, au format AAAA-MM-JJ (un an maximum). */
export async function apiGetPeriodReport(from: string, to: string, signal?: AbortSignal): Promise<PeriodReport> {
  const { data: d } = await http.get<Wrapped<any>>('/admin/reports', { query: { from, to }, signal });
  return {
    totals: toTotals(d.totals),
    previous: toTotals(d.previous),
    byStatus: d.by_status,
    byDay: d.by_day,
    topProducts: d.top_products.map((p: any) => ({ productId: p.product_id, name: p.name, quantity: p.quantity, revenue: p.revenue })),
    couriers: d.couriers,
    byPaymentMethod: d.by_payment_method.map((m: any) => ({ paymentMethod: m.payment_method, orders: m.orders, revenue: m.revenue })),
    waiting: { toConfirm: d.waiting.to_confirm, withoutCourier: d.waiting.without_courier },
  };
}

// ─── Paiement en ligne (NG Pay) ───
// Le montant est toujours le total de la commande calculé par l'API. Une commande n'est « payée »
// que lorsque l'API l'a vérifié auprès de NG Pay.

export type OnlinePaymentState = {
  paid: boolean;
  paidAt: string | null;
  /** Moyen utilisé, ex. « WAVE », « ORANGE_MONEY ». */
  paidVia: string | null;
  /** Page de paiement NG Pay (absente si la commande est déjà payée). */
  paymentUrl?: string;
};

function toPaymentState(r: any): OnlinePaymentState {
  return {
    paid: !!r.paid,
    paidAt: r.paid_at ?? null,
    paidVia: r.paid_via ?? null,
    paymentUrl: typeof r.payment_url === 'string' ? r.payment_url : undefined,
  };
}

/** Lien de paiement NG Pay de la commande (redonne le lien récent s'il existe). */
export async function apiStartOnlinePayment(orderId: string): Promise<OnlinePaymentState> {
  return toPaymentState(await http.post<any>(`/orders/${encodeURIComponent(orderId)}/payment/ngpay`, {}));
}

/** La commande est-elle payée ? (l'API vérifie auprès de NG Pay au besoin). */
export async function apiGetOnlinePaymentStatus(orderId: string): Promise<OnlinePaymentState> {
  return toPaymentState(await http.get<any>(`/orders/${encodeURIComponent(orderId)}/payment`));
}

/** « ORANGE_MONEY » → « Orange Money ». */
export function paymentModeLabel(mode: string | null | undefined): string {
  const labels: Record<string, string> = {
    WAVE: 'Wave', ORANGE_MONEY: 'Orange Money', MOOV_MONEY: 'Moov Money', SAMA_MONEY: 'Sama Money',
    STRIPE: 'carte bancaire', CARD: 'carte bancaire', VISA: 'carte bancaire',
  };
  const key = (mode ?? '').toUpperCase();
  return labels[key] ?? (key ? key.toLowerCase().split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') : '');
}

// ─── Méthodes de paiement (configurées par l'admin) ───

// 'cash' = à la livraison · 'manual' = numéro + WhatsApp · 'link' = page de paiement hébergée (pay_url)
// · 'online' = Orange Money, Moov Money ou Wave payé en ligne par NG Pay (lien demandé à l'API,
//   voir apiStartOnlinePayment)
export type PaymentMethodType = 'cash' | 'manual' | 'link' | 'online';

export type PaymentMethodConfig = {
  id: PaymentMethod;
  label: string;
  description: string;
  enabled: boolean;
  sortOrder: number;
  type: PaymentMethodType;
  payUrl: string | null;
};

function toPaymentMethod(r: any): PaymentMethodConfig {
  return {
    id: r.id as PaymentMethod,
    label: r.label,
    description: r.description ?? '',
    enabled: !!r.enabled,
    sortOrder: r.sort_order ?? 0,
    type: (r.type ?? 'manual') as PaymentMethodType,
    payUrl: r.pay_url ?? null,
  };
}

/**
 * Toutes les méthodes, triées. Le checkout filtre `enabled` ; l'admin voit tout.
 * Renvoie [] en cas d'échec : l'interface bascule alors sur sa liste par défaut.
 */
export async function apiGetPaymentMethods(): Promise<PaymentMethodConfig[]> {
  try {
    const res = await http.get<{ data: any[] }>('/payment-methods');
    return res.data.map(toPaymentMethod);
  } catch {
    return [];
  }
}

export async function apiUpdatePaymentMethod(
  id: PaymentMethod,
  updates: Partial<Omit<PaymentMethodConfig, 'id'>>,
): Promise<boolean> {
  const patch: Record<string, unknown> = {};
  if (updates.label !== undefined) patch.label = updates.label;
  if (updates.description !== undefined) patch.description = updates.description;
  if (updates.enabled !== undefined) patch.enabled = updates.enabled;
  if (updates.sortOrder !== undefined) patch.sort_order = updates.sortOrder;
  if (updates.type !== undefined) patch.type = updates.type;
  if (updates.payUrl !== undefined) patch.pay_url = updates.payUrl;
  try {
    await http.patch(`/admin/payment-methods/${id}`, patch);
    return true;
  } catch {
    return false;
  }
}
