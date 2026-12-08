import { describe, expect, it } from 'vitest';
import { DEFAULT_CLIENT_NAME, needsClientName, orderWhatsAppMessage, orderWhatsAppUrl } from '../src/utils/format';
import { formatPhone, isValidPhone, parsePhone, tryNormalizePhone } from '../src/utils/phone';

describe('format d’affichage du numéro', () => {
  it('donne le même format quelle que soit la saisie', () => {
    for (const p of ['+22370000001', '+223 70000001', '22370000001', '70 00 00 01', '70000001']) {
      expect(formatPhone(p)).toBe('+223 70 00 00 01');
    }
  });

  it('découpe les numéros des autres pays à leur façon', () => {
    expect(formatPhone('+33612345678')).toBe('+33 6 12 34 56 78');
    expect(formatPhone('+221 771234567')).toBe('+221 77 123 45 67');
    expect(formatPhone('0033612345678')).toBe('+33 6 12 34 56 78');
  });

  it('laisse tel quel un texte qui n’est pas un numéro complet, ou vide', () => {
    expect(formatPhone('+33 6 12')).toBe('+33 6 12');
    expect(formatPhone('')).toBe('');
    expect(formatPhone(undefined)).toBe('');
  });
});

describe('numéros de tous les pays', () => {
  it('garde le Mali par défaut pour 8 chiffres sans indicatif', () => {
    expect(tryNormalizePhone('70 11 22 33')).toBe('+22370112233');
    expect(parsePhone('70112233')?.country?.iso).toBe('ML');
  });

  it('reconnaît le pays par son indicatif, le plus long d’abord', () => {
    expect(parsePhone('+221 771234567')?.country?.iso).toBe('SN');
    expect(parsePhone('+1 2025550123')?.country?.iso).toBe('US');
    expect(tryNormalizePhone('+1 202 555 0123')).toBe('+12025550123');
  });

  it('refuse un numéro au mauvais nombre de chiffres pour son pays', () => {
    expect(isValidPhone('+223 7011223')).toBe(false);
    expect(isValidPhone('+33 6123456')).toBe(false);
    expect(isValidPhone('+221 771234567')).toBe(true);
    expect(isValidPhone('123456789')).toBe(false);
  });

  it('accepte un indicatif hors liste s’il respecte la norme internationale', () => {
    expect(tryNormalizePhone('+81 9012345678')).toBe('+819012345678');
    expect(parsePhone('+81 9012345678')?.country).toBeNull();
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

describe('needsClientName', () => {
  it('demande le nom d\'un client créé par code WhatsApp', () => {
    expect(needsClientName({ role: 'client', name: DEFAULT_CLIENT_NAME })).toBe(true);
  });
  it('ne demande rien à un client nommé, à l\'équipe ou sans compte', () => {
    expect(needsClientName({ role: 'client', name: 'Aminata Traoré' })).toBe(false);
    expect(needsClientName({ role: 'admin', name: DEFAULT_CLIENT_NAME })).toBe(false);
    expect(needsClientName(null)).toBe(false);
  });
});
