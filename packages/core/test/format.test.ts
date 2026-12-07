import { describe, expect, it } from 'vitest';
import { formatMaliPhone, orderWhatsAppMessage, orderWhatsAppUrl } from '../src/utils/format';

describe('format d’affichage du numéro', () => {
  it('donne le même format quelle que soit la saisie', () => {
    for (const p of ['+22370000001', '+223 70000001', '22370000001', '70 00 00 01', '70000001']) {
      expect(formatMaliPhone(p)).toBe('+223 70 00 00 01');
    }
  });

  it('laisse tel quel un numéro non malien ou vide', () => {
    expect(formatMaliPhone('+33 6 12 34 56 78')).toBe('+33 6 12 34 56 78');
    expect(formatMaliPhone('')).toBe('');
    expect(formatMaliPhone(undefined)).toBe('');
  });
});

describe('message WhatsApp de la commande', () => {
  const order = {
    id: 'LUM-ABC-12345678',
    totalPrice: 34000,
    items: [
      { productId: 1, name: 'Riz 25kg', emoji: '', price: 14000, quantity: 2, unit: 'sac' },
      { productId: 2, name: 'Huile 5L', emoji: '', price: 6000, quantity: 1, unit: 'bidon' },
    ],
  };

  it('liste les articles et le total de la commande (pas un panier vidé)', () => {
    const msg = orderWhatsAppMessage(order);
    expect(msg).toContain('LUM-ABC-12345678');
    expect(msg).toContain('- Riz 25kg x2\n- Huile 5L x1');
    expect(msg.replace(/\s/g, ' ')).toContain('Total : 34 000 FCFA');
    expect(msg).not.toContain('Total : 0 FCFA');
  });

  it('encode le message dans le lien wa.me de Lumoo', () => {
    const url = orderWhatsAppUrl(order);
    expect(url.startsWith('https://wa.me/22384007200?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1])).toBe(orderWhatsAppMessage(order));
  });
});
