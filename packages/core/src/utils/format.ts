import type { Order } from '../types';

/** Numéro WhatsApp de Lumoo (service client), au format international sans « + ». */
export const LUMOO_WHATSAPP = '22384007200';

/**
 * Affichage d'un numéro malien, le même partout (site et mobile) : « +223 70 00 00 01 ».
 * Le stockage ne change pas (+22370000001). Un numéro qui n'est pas malien est rendu tel quel.
 */
export function formatMaliPhone(phone: string | null | undefined): string {
  const raw = (phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  const local = /^223\d{8}$/.test(digits) ? digits.slice(3) : /^\d{8}$/.test(digits) ? digits : null;
  if (!local) return raw;
  return `+223 ${local.replace(/(\d{2})(?=\d)/g, '$1 ')}`;
}

const price = (n: number) => n.toLocaleString('fr-FR');

/**
 * Message WhatsApp « Voici ma commande » construit à partir de la commande renvoyée par l'API
 * (articles et total calculés par le serveur), et non du panier : celui-ci est vidé après la commande.
 */
export function orderWhatsAppMessage(order: Pick<Order, 'id' | 'items' | 'totalPrice'>): string {
  const lines = order.items.map((i) => `- ${i.name} x${i.quantity}`).join('\n');
  return `Bonjour Lumoo ! Voici ma commande n° ${order.id}\n\nArticles :\n${lines}\n\nTotal : ${price(order.totalPrice)} FCFA`;
}

/** Lien wa.me vers Lumoo avec le message de la commande. */
export function orderWhatsAppUrl(order: Pick<Order, 'id' | 'items' | 'totalPrice'>): string {
  return `https://wa.me/${LUMOO_WHATSAPP}?text=${encodeURIComponent(orderWhatsAppMessage(order))}`;
}
