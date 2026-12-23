import { describe, expect, it } from 'vitest';
import { deliveryHint, districtCity } from '../src/services/delivery';
import type { DeliveryOptions } from '../src/types/delivery';

const district = (id: number, name: string, fee: number) => ({ id, name, commune: '', zone: '', fee, freeFrom: null });
const options = (over: Partial<DeliveryOptions> = {}): DeliveryOptions => ({
  zonesEnabled: true, slotsEnabled: true, asapEnabled: true, defaultFee: 0, freeDeliveryThreshold: 50000,
  minOrderAmount: null, launchOffer: null, slots: [],
  districts: [district(1, 'Bozola', 500), district(2, 'Baguinéda', 2500)], ...over,
});

describe('deliveryHint (ligne Livraison du panier)', () => {
  it('annonce la livraison offerte et sa date pendant l’offre de lancement', () => {
    expect(deliveryHint(options({ launchOffer: { endsOn: '2027-01-31' } }), 4000)).toEqual({ kind: 'free', until: '2027-01-31' });
  });
  it('après l’offre : prix selon le quartier, puis offerte dès le seuil', () => {
    expect(deliveryHint(options(), 49999)).toEqual({ kind: 'district', from: 500 });
    expect(deliveryHint(options(), 50000)).toEqual({ kind: 'free', until: null });
  });
  it('quartiers éteints : prix unique', () => {
    expect(deliveryHint(options({ zonesEnabled: false, defaultFee: 1000 }), 4000)).toEqual({ kind: 'fee', fee: 1000 });
  });
  it('ne promet rien tant que les réglages ne sont pas chargés', () => {
    expect(deliveryHint(null, 4000)).toBeNull();
    expect(deliveryHint(options({ districts: [] }), 4000)).toBeNull();
  });
});

describe('districtCity', () => {
  it('déduit la ville du quartier', () => {
    expect(districtCity({ name: 'Kati' })).toBe('Kati');
    expect(districtCity({ name: 'Kalaban Coro' })).toBe('Bamako');
  });
});
