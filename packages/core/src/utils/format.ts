import type { Order } from '../types';

/**
 * Nom donné par l'API à un compte créé par code WhatsApp sans nom (PhoneAccounts::DEFAULT_NAME).
 * Le site et le mobile demandent alors son nom au client, juste après sa première connexion.
 */
export const DEFAULT_CLIENT_NAME = 'Client Lumoo';

/** Le client n'a pas encore donné son nom (compte créé par code WhatsApp). */
export function needsClientName(user: { role: string; name: string } | null | undefined): boolean {
  return !!user && user.role === 'client' && user.name.trim() === DEFAULT_CLIENT_NAME;
}

/** Numéro WhatsApp de Lumoo (service client), au format international sans « + ». */
export const LUMOO_WHATSAPP = '22384007200';

const price = (n: number) => n.toLocaleString('fr-FR');

/**
 * Message WhatsApp « Voici ma commande » construit à partir de la commande renvoyée par l'API
 * (articles et total calculés par le serveur), et non du panier : celui-ci est vidé après la commande.
 */
type WhatsAppOrder = Pick<Order, 'id' | 'items' | 'totalPrice'>
  & Partial<Pick<Order, 'deliveryFee' | 'amountDue' | 'deliverySlot' | 'deliveryDistrict'>>;

/**
 * Frais de livraison d'une commande, à afficher : « 1 000 F », « Offerte » (quartier ou créneau
 * choisi mais frais à 0 : offre de lancement, seuil atteint, quartier gratuit), ou null pour une
 * commande passée sans le module de livraison (rien à afficher).
 */
export function orderDeliveryFeeText(
  order: { deliveryFee?: number | null; deliveryDistrict?: string | null; deliverySlot?: object | null },
): string | null {
  const fee = order.deliveryFee ?? 0;
  if (fee > 0) return `${price(fee)} F`;
  return order.deliveryDistrict || order.deliverySlot ? 'Offerte' : null;
}

export function orderWhatsAppMessage(order: WhatsAppOrder): string {
  const lines = order.items.map((i) => `- ${i.name} x${i.quantity}`).join('\n');
  const delivery: string[] = [];
  if (order.deliveryDistrict) delivery.push(`Quartier : ${order.deliveryDistrict}`);
  if (order.deliverySlot?.label) delivery.push(`Livraison : ${order.deliverySlot.label}`);
  const fee = order.deliveryFee ?? 0;
  const due = order.amountDue ?? order.totalPrice + fee;
  const totals = fee > 0
    ? `Articles : ${price(order.totalPrice)} FCFA\nLivraison : ${price(fee)} FCFA\nTotal à payer : ${price(due)} FCFA`
    : orderDeliveryFeeText(order) === 'Offerte'
      ? `Articles : ${price(order.totalPrice)} FCFA\nLivraison : offerte\nTotal à payer : ${price(due)} FCFA`
      : `Total : ${price(due)} FCFA`;
  const deliveryBlock = delivery.length ? `${delivery.join('\n')}\n\n` : '';
  return `Bonjour Lumoo ! Voici ma commande n° ${order.id}\n\nArticles :\n${lines}\n\n${deliveryBlock}${totals}`;
}

/** Lien wa.me vers Lumoo avec le message de la commande. */
export function orderWhatsAppUrl(order: WhatsAppOrder): string {
  return `https://wa.me/${LUMOO_WHATSAPP}?text=${encodeURIComponent(orderWhatsAppMessage(order))}`;
}
