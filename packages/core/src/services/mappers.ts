// Conversion des ressources de l'API Laravel (JSON snake_case, cf. docs/api/CONTRAT_API.md)
// vers les types utilisés par les écrans. Les écrans ne voient jamais le format brut de l'API :
// si l'API évolue, seul ce fichier change.
import type { Ad, Order, OrderItem, Product } from '../types/app';
import type { User } from '../types/auth';
import type { Category } from '../types/category';
import type { Notification } from '../types/notifications';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export function toUser(r: Row): User {
  return {
    id: String(r.id),
    name: r.name ?? '',
    email: r.email ?? '',
    pendingEmail: r.pending_email ?? '',
    phone: r.phone ?? '',
    phoneVerified: !!r.phone_verified,
    hasPassword: r.has_password !== false,
    role: r.role ?? 'client',
    createdAt: r.created_at ?? '',
    avatar: r.avatar ?? '',
    blocked: !!r.blocked,
    address: r.address ?? '',
    city: r.city ?? '',
    gps_lat: r.gps_lat ?? undefined,
    gps_lng: r.gps_lng ?? undefined,
    addresses: Array.isArray(r.addresses)
      ? r.addresses.map((a: Row) => ({
          id: String(a.id),
          label: a.label ?? '',
          address: a.address ?? '',
          city: a.city ?? '',
          gps_lat: a.gps_lat ?? null,
          gps_lng: a.gps_lng ?? null,
          isDefault: !!a.is_default,
          deliveryDistrictId: a.delivery_district_id ?? null,
        }))
      : undefined,
  };
}

export function toCategory(r: Row): Category {
  return { id: r.id, name: r.name, slug: r.slug ?? null, createdAt: r.created_at ?? undefined };
}

export function toProduct(r: Row): Product {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug ?? undefined,
    description: r.description ?? '',
    price: r.price,
    promo_price: r.promo_price ?? null,
    unit: r.unit ?? '',
    category_id: r.category_id ?? null,
    category: r.category ? toCategory(r.category) : null,
    image_url: r.image_url ?? '',
    image_thumb_url: r.image_thumb_url ?? null,
    labels: r.labels ?? '',
    stock_quantity: r.stock_quantity ?? 0,
    bgColor: r.bg_color ?? '',
    inStock: r.in_stock ?? true,
    published: r.published ?? true,
    is_popular: r.is_popular ?? false,
    createdAt: r.created_at ?? undefined,
  };
}

/** Champs produit envoyés à l'API (création / modification admin). */
export function fromProduct(p: Partial<Product>): Row {
  const out: Row = {};
  if (p.name !== undefined) out.name = p.name;
  if (p.description !== undefined) out.description = p.description;
  if (p.price !== undefined) out.price = p.price;
  if (p.promo_price !== undefined) out.promo_price = p.promo_price;
  if (p.unit !== undefined) out.unit = p.unit;
  const categoryId =
    p.category_id ?? (p.category && typeof p.category === 'object' ? p.category.id : undefined);
  if (categoryId !== undefined) out.category_id = categoryId;
  if (p.image_url !== undefined) out.image_url = p.image_url;
  if (p.labels !== undefined) out.labels = p.labels;
  if (p.stock_quantity !== undefined) out.stock_quantity = p.stock_quantity;
  if (p.bgColor !== undefined) out.bg_color = p.bgColor;
  if (p.inStock !== undefined) out.in_stock = p.inStock;
  if (p.published !== undefined) out.published = p.published;
  if (p.is_popular !== undefined) out.is_popular = p.is_popular;
  return out;
}

export function toAd(r: Row): Ad {
  return {
    id: String(r.id),
    title: r.title ?? '',
    image_url: r.image_url ?? '',
    image_thumb_url: r.image_thumb_url ?? null,
    link_url: r.link_url ?? undefined,
    position: r.position,
    active: !!r.active,
    created_at: r.created_at ?? undefined,
  };
}

function toOrderItem(i: Row): OrderItem {
  return {
    productId: i.product_id,
    name: i.name,
    emoji: i.emoji || '📦',
    price: i.price,
    quantity: i.quantity,
    unit: i.unit ?? '',
  };
}

export function toOrder(r: Row): Order {
  return {
    id: r.id,
    userId: r.user_id != null ? String(r.user_id) : undefined,
    items: (r.items ?? []).map(toOrderItem),
    customerName: r.customer_name ?? '',
    customerPhone: r.customer_phone ?? '',
    address: r.address ?? '',
    city: r.city ?? '',
    gps_lat: r.gps_lat ?? undefined,
    gps_lng: r.gps_lng ?? undefined,
    paymentMethod: r.payment_method,
    paymentPhone: r.payment_phone ?? '',
    totalPrice: r.total_price ?? 0,
    status: r.status,
    livreurId: r.livreur_id != null ? String(r.livreur_id) : undefined,
    // Le code n'est renvoyé qu'au client propriétaire et à l'admin ; jamais au livreur.
    deliveryCode: r.delivery_code ?? '',
    receivedBy: r.received_by ?? '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    // Le fichier est privé : on ne garde qu'un repère « une preuve existe ».
    // Le lien d'affichage, temporaire, s'obtient avec apiGetPaymentProofUrl(orderId).
    paymentProofUrl: r.has_payment_proof ? `preuve:${r.id}` : null,
    paymentProofFileName: r.payment_proof_file_name ?? null,
    paymentProofUploadedAt: r.payment_proof_uploaded_at ?? null,
    paidAt: r.paid_at ?? null,
    paidVia: r.paid_via ?? null,
    payOnline: !!r.pay_online || r.payment_method === 'ngpay',
    deliveryFee: r.delivery_fee ?? 0,
    amountDue: r.amount_due ?? (r.total_price ?? 0) + (r.delivery_fee ?? 0),
    deliveryDistrict: r.delivery_district ?? '',
    deliveryZone: r.delivery_zone ?? '',
    deliverySlot: r.delivery_slot
      ? { id: r.delivery_slot.id ?? null, start: r.delivery_slot.start, end: r.delivery_slot.end, label: r.delivery_slot.label }
      : null,
  };
}

export function toNotification(r: Row): Notification {
  return {
    id: String(r.id),
    userId: String(r.user_id ?? ''),
    title: r.title,
    message: r.message,
    type: r.type,
    orderId: r.order_id ?? undefined,
    read: !!r.read,
    createdAt: r.created_at,
  };
}
