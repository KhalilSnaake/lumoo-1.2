// Prix d'achat d'un fournisseur : ajouter un produit, changer un prix, marquer en rupture.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  apiDeleteSupplierOffer, apiGetSupplierOffers, apiSaveSupplierOffer, apiUpdateSupplierOffer, errorMessage, getEffectiveProductPrice, useProducts,
} from '@lumoo/core';
import type { Supplier, SupplierOffer } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { useToast } from '../../../context/ToastContext';
import { Skeleton, SkeletonGroup } from '../../Skeleton';
import { Button, fieldClass, fmtMoney, Panel, SearchField, tdClass, thClass } from '../ui';
import { RowAction, Switch } from '../livraison/shared';
import { marginLabel } from './shared';

/** Prix en FCFA : chiffres seulement (« 21 500 » collé devient 21500), sans imposer de palier. */
const digits = (value: string) => value.replace(/\D/g, '').slice(0, 9);

export default function SupplierPrices({ supplier, onChanged }: { supplier: Supplier; onChanged: () => void }) {
  const { showToast } = useToast();
  const { products } = useProducts();
  const [offers, setOffers] = useState<SupplierOffer[] | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [newProduct, setNewProduct] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setOffers(await apiGetSupplierOffers(supplier.id));
    } catch (err) {
      setError(errorMessage(err, 'Les prix ne peuvent pas être chargés.'));
    }
  }, [supplier.id]);
  useEffect(() => { void load(); }, [load]);

  const priced = useMemo(() => new Set(offers?.map((o) => o.product_id)), [offers]);
  const available = useMemo(
    () => products.filter((p) => !priced.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [products, priced],
  );
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (offers ?? []).filter((o) => !term || (o.product_name ?? '').toLowerCase().includes(term));
  }, [offers, search]);

  const replace = (offer: SupplierOffer) => setOffers((list) => list?.map((o) => (o.product_id === offer.product_id ? offer : o)) ?? null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Math.round(Number(newPrice));
    if (!newProduct || !Number.isFinite(price) || price < 0 || newPrice.trim() === '') return;
    setBusy(true);
    try {
      const offer = await apiSaveSupplierOffer(supplier.id, newProduct, { purchase_price: price, is_available: true });
      setOffers((list) => [...(list ?? []), offer].sort((a, b) => (a.product_name ?? '').localeCompare(b.product_name ?? '', 'fr')));
      setNewProduct('');
      setNewPrice('');
      showToast('Prix ajouté.');
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le prix n’a pas pu être ajouté.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const savePrice = async (offer: SupplierOffer, value: string) => {
    const price = Math.round(Number(value));
    if (value.trim() === '' || !Number.isFinite(price) || price < 0 || price === offer.purchase_price) return;
    try {
      replace(await apiUpdateSupplierOffer(supplier.id, offer.product_id, { purchase_price: price }));
      showToast(`Prix de ${offer.product_name} : ${fmtMoney(price)}.`);
      onChanged(); // « Prix par produit » et ses compteurs se mettent à jour tout de suite
    } catch (err) {
      showToast(errorMessage(err, 'Le prix n’a pas pu être modifié.'), 'error');
    }
  };

  const toggle = async (offer: SupplierOffer, next: boolean) => {
    try {
      replace(await apiUpdateSupplierOffer(supplier.id, offer.product_id, { is_available: next }));
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'La disponibilité n’a pas pu être modifiée.'), 'error');
    }
  };

  const remove = async (offer: SupplierOffer) => {
    try {
      await apiDeleteSupplierOffer(supplier.id, offer.product_id);
      setOffers((list) => list?.filter((o) => o.product_id !== offer.product_id) ?? null);
      showToast(`${offer.product_name} retiré de ${supplier.name}.`);
      onChanged();
    } catch (err) {
      showToast(errorMessage(err, 'Le prix n’a pas pu être retiré.'), 'error');
    }
  };

  const selectedProduct = products.find((p) => String(p.id) === newProduct);
  const preview = selectedProduct && newPrice.trim() !== '' ? marginLabel(getEffectiveProductPrice(selectedProduct), Math.round(Number(newPrice))) : null;

  return (
    <Panel title={`Prix d'achat chez ${supplier.name}`}>
      <form onSubmit={add} className="grid grid-cols-1 gap-3 border-b border-line px-5 pb-4 pt-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end">
        <div className="min-w-0">
          <label htmlFor="offer-product" className="mb-1.5 block text-sm font-bold text-ink">Produit</label>
          <select id="offer-product" value={newProduct} onChange={(e) => setNewProduct(e.target.value)} className={cn(fieldClass, 'min-h-11 w-full min-w-0 cursor-pointer truncate')}>
            <option value="">Choisir un produit…</option>
            {available.map((p) => <option key={p.id} value={p.id}>{p.name} — vendu {fmtMoney(getEffectiveProductPrice(p))}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="offer-price" className="mb-1.5 block text-sm font-bold text-ink">Prix d'achat (FCFA)</label>
          <input id="offer-price" type="text" inputMode="numeric" autoComplete="off" placeholder="Ex. 1310" value={newPrice} onChange={(e) => setNewPrice(digits(e.target.value))} className={cn(fieldClass, 'min-h-11 w-full min-w-0 tabular-nums')} />
        </div>
        <Button type="submit" variant="primary" icon={Plus} disabled={busy || !newProduct || newPrice.trim() === ''}>Ajouter</Button>
        {preview && (
          <p className={cn('text-sm font-semibold sm:col-span-3', preview.negative ? 'text-error' : 'text-ink-soft')}>
            Marge sur ce produit : {preview.text}{preview.negative ? ' — vous perdriez de l’argent' : ''}
          </p>
        )}
      </form>

      {error ? (
        <p role="alert" className="px-5 py-6 text-sm font-semibold text-error">{error} <button type="button" onClick={() => void load()} className="ml-2 min-h-11 cursor-pointer font-bold text-primary underline">Réessayer</button></p>
      ) : !offers ? (
        <SkeletonGroup label="Chargement des prix…" className="space-y-2 p-5"><Skeleton className="h-11 rounded-xl" /><Skeleton className="h-11 rounded-xl" /></SkeletonGroup>
      ) : offers.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-ink-soft">Aucun prix pour l'instant. Ajoutez les produits que ce fournisseur vend, avec son prix d'achat.</p>
      ) : (
        <>
          {offers.length > 8 && <div className="px-5 pt-3"><SearchField value={search} onChange={setSearch} placeholder="Rechercher un produit" /></div>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead>
                <tr className="border-b border-line">
                  <th className={thClass}>Produit</th>
                  <th className={thClass}>Vendu</th>
                  <th className={thClass}>Prix d'achat</th>
                  <th className={thClass}>Marge</th>
                  <th className={thClass}>Disponible</th>
                  <th className={thClass}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((o) => {
                  const margin = marginLabel(o.sale_price, o.purchase_price);
                  return (
                    <tr key={o.product_id} className={cn(!o.is_available && 'bg-slate-50 text-ink-soft')}>
                      <td className={cn(tdClass, 'font-semibold text-ink')}>{o.product_name}</td>
                      <td className={cn(tdClass, 'tabular-nums')}>{o.sale_price != null ? fmtMoney(o.sale_price) : '—'}</td>
                      <td className={tdClass}>
                        <label className="sr-only" htmlFor={`offer-${o.product_id}`}>Prix d'achat de {o.product_name}</label>
                        <input
                          id={`offer-${o.product_id}`}
                          key={o.purchase_price}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          defaultValue={o.purchase_price}
                          onInput={(e) => { const v = digits(e.currentTarget.value); if (v !== e.currentTarget.value) e.currentTarget.value = v; }}
                          onBlur={(e) => {
                            // Champ vidé : on remet le prix enregistré.
                            if (e.currentTarget.value === '') e.currentTarget.value = String(o.purchase_price);
                            void savePrice(o, e.currentTarget.value);
                          }}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
                          className={cn(fieldClass, 'min-h-11 w-32 tabular-nums')}
                        />
                      </td>
                      <td className={cn(tdClass, 'tabular-nums font-semibold', margin?.negative ? 'text-error' : 'text-ink')}>{margin?.text ?? '—'}</td>
                      <td className={tdClass}>
                        <Switch checked={o.is_available} onChange={(next) => void toggle(o, next)} label={`${o.product_name} disponible chez ${supplier.name}`} />
                      </td>
                      <td className={cn(tdClass, 'text-right')}>
                        <RowAction icon={Trash2} label="" srLabel={`Retirer ${o.product_name}`} danger onClick={() => void remove(o)} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Panel>
  );
}
