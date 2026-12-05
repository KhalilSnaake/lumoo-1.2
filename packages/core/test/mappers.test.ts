import { describe, expect, it } from 'vitest';
import { fromProduct, toOrder, toProduct, toUser } from '../src/services/mappers';

describe('conversion des ressources de l’API', () => {
  it('convertit un produit et sa catégorie', () => {
    const p = toProduct({
      id: 3, name: 'Riz', price: 15000, promo_price: 14000, unit: 'sac 25kg',
      category_id: 1, category: { id: 1, name: 'Alimentaire', slug: 'alimentaire' },
      image_url: 'https://cdn/riz.webp', stock_quantity: 10, bg_color: '#fff',
      in_stock: true, published: true, is_popular: true, created_at: '2026-12-01T10:00:00Z',
    });
    expect(p.promo_price).toBe(14000);
    expect(p.bgColor).toBe('#fff');
    expect(p.category).toMatchObject({ id: 1, slug: 'alimentaire' });
  });

  it("n'envoie à l'API que les champs produit modifiés", () => {
    expect(fromProduct({ price: 1000, inStock: false })).toEqual({ price: 1000, in_stock: false });
    expect(fromProduct({ category: { id: 4, name: 'Légumes' } })).toEqual({ category_id: 4 });
  });

  it('convertit une commande ; code de livraison vide quand l’API ne le renvoie pas (livreur)', () => {
    const o = toOrder({
      id: 'LUM-1', user_id: 12, status: 'en_livraison', total_price: 30000,
      payment_method: 'livraison', items: [{ product_id: 3, name: 'Riz', price: 15000, quantity: 2, unit: 'sac' }],
      created_at: 'x', updated_at: 'y',
    });
    expect(o.userId).toBe('12');
    expect(o.deliveryCode).toBe('');
    expect(o.items[0]).toMatchObject({ productId: 3, quantity: 2, emoji: '📦' });
  });

  it('identifiant utilisateur toujours en texte', () => {
    expect(toUser({ id: 7, role: 'admin', blocked: 0 }).id).toBe('7');
  });

  it('convertit un compte créé par code WhatsApp (sans e-mail ni mot de passe)', () => {
    const u = toUser({ id: 9, email: null, phone: '+22370112233', phone_verified: true, has_password: false });
    expect(u.email).toBe('');
    expect(u.phoneVerified).toBe(true);
    expect(u.hasPassword).toBe(false);
    // Ancienne réponse de l'API sans ces champs : compte classique.
    expect(toUser({ id: 1 })).toMatchObject({ phoneVerified: false, hasPassword: true });
  });
});
