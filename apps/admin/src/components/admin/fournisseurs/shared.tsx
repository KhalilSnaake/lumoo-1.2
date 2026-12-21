// Briques communes de l'onglet Fournisseurs et du panneau « Achat » des commandes.
import { formatPhone } from '@lumoo/core';
import { fmtMoney } from '../ui';

/** Lien WhatsApp vers un fournisseur, avec un message prérempli (null si pas de numéro). */
export function supplierWhatsAppUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 8 ? `https://wa.me/${digits}?text=${encodeURIComponent(message)}` : null;
}

export const displayPhone = (phone: string) => (phone ? formatPhone(phone) : '');

/** Marge d'un prix d'achat sur un prix de vente : « 2 500 FCFA (17 %) ». */
export function marginLabel(sale: number | null | undefined, purchase: number): { text: string; negative: boolean } | null {
  if (sale == null || sale <= 0) return null;
  const margin = sale - purchase;
  return { text: `${fmtMoney(margin)} (${Math.round((margin / sale) * 100)} %)`, negative: margin < 0 };
}

/** « 12.6392, -8.0029 » (copié de Google Maps) → coordonnées, ou null si le texte n'en est pas. */
export function parseGps(text: string): { lat: number; lng: number } | null {
  const m = text.trim().match(/^(-?\d{1,2}(?:[.,]\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:[.,]\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1].replace(',', '.'));
  const lng = Number(m[2].replace(',', '.'));
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export const DISTANCE_SOURCE: Record<string, string> = {
  gps: 'distance GPS',
  quartier: 'même quartier',
  commune: 'même commune',
  estimation: 'distance estimée',
};
