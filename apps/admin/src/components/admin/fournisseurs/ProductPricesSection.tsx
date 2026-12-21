// Vue par produit : meilleur prix d'achat, marge, nombre de fournisseurs ; détail en un clic.
import { Fragment, useMemo, useState } from 'react';
import { ChevronDown, PackageSearch } from 'lucide-react';
import { apiGetProductOffers, errorMessage, getEffectiveProductPrice, useProducts } from '@lumoo/core';
import type { SupplierConfig, SupplierOffer } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { EmptyState, FilterTabs, fmtMoney, Panel, SearchField, tdClass, thClass } from '../ui';
import { marginLabel } from './shared';

type Filter = 'tous' | 'sans' | 'perte';

export default function ProductPricesSection({ config }: { config: SupplierConfig; onChanged: () => void }) {
  const { products } = useProducts();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('tous');
  const [open, setOpen] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<number, SupplierOffer[] | string>>({});

  const summary = useMemo(() => new Map(config.products.map((p) => [p.product_id, p])), [config.products]);
  const rows = useMemo(() => products.map((p) => {
    const s = summary.get(p.id);
    const sale = getEffectiveProductPrice(p);
    return { product: p, sale, offers: s?.offers_count ?? 0, best: s?.best_price ?? null };
  }), [products, summary]);

  const counts = {
    sans: rows.filter((r) => r.best == null).length,
    perte: rows.filter((r) => r.best != null && r.best > r.sale).length,
  };
  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows
      .filter((r) => !term || r.product.name.toLowerCase().includes(term))
      .filter((r) => filter === 'tous' || (filter === 'sans' ? r.best == null : r.best != null && r.best > r.sale))
      .sort((a, b) => a.product.name.localeCompare(b.product.name, 'fr'));
  }, [rows, search, filter]);

  const toggle = async (productId: number) => {
    if (open === productId) { setOpen(null); return; }
    setOpen(productId);
    if (Array.isArray(details[productId])) return;
    try {
      const offers = await apiGetProductOffers(productId);
      setDetails((d) => ({ ...d, [productId]: offers }));
    } catch (err) {
      setDetails((d) => ({ ...d, [productId]: errorMessage(err, 'Les prix de ce produit ne peuvent pas être chargés.') }));
    }
  };

  if (products.length === 0) {
    return <EmptyState icon={PackageSearch} title="Aucun produit" message="Ajoutez d'abord des produits dans l'onglet Produits." />;
  }

  return (
    <Panel title="Prix d'achat par produit">
      <div className="flex flex-wrap items-center gap-3 px-5 pb-3 pt-2">
        <SearchField value={search} onChange={setSearch} placeholder="Rechercher un produit" className="min-w-[14rem] flex-1" />
        <FilterTabs<Filter>
          label="Filtrer les produits"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'tous', label: 'Tous', count: rows.length },
            { value: 'sans', label: 'Sans fournisseur', count: counts.sans },
            { value: 'perte', label: 'Vendus à perte', count: counts.perte },
          ]}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[44rem] text-sm">
          <thead>
            <tr className="border-y border-line">
              <th className={thClass}>Produit</th>
              <th className={thClass}>Vendu</th>
              <th className={thClass}>Meilleur prix d'achat</th>
              <th className={thClass}>Marge</th>
              <th className={thClass}>Fournisseurs</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((r) => {
              const margin = r.best != null ? marginLabel(r.sale, r.best) : null;
              const detail = details[r.product.id];
              const expanded = open === r.product.id;
              return (
                <Fragment key={r.product.id}>
                  <tr>
                    <td className={tdClass}>
                      <button
                        type="button"
                        onClick={() => void toggle(r.product.id)}
                        aria-expanded={expanded}
                        disabled={r.offers === 0}
                        className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl text-left font-semibold text-ink disabled:cursor-default"
                      >
                        {r.offers > 0 && <ChevronDown aria-hidden="true" className={cn('h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none', expanded && 'rotate-180')} />}
                        {r.product.name}
                      </button>
                    </td>
                    <td className={cn(tdClass, 'tabular-nums')}>{fmtMoney(r.sale)}</td>
                    <td className={cn(tdClass, 'tabular-nums')}>
                      {r.best != null ? fmtMoney(r.best) : <span className="font-semibold text-amber-800">{r.offers > 0 ? 'Partout en rupture' : 'Aucun prix'}</span>}
                    </td>
                    <td className={cn(tdClass, 'tabular-nums font-semibold', margin?.negative ? 'text-error' : 'text-ink')}>{margin?.text ?? '—'}</td>
                    <td className={cn(tdClass, 'tabular-nums')}>{r.offers}</td>
                  </tr>
                  {expanded && (
                    <tr className="bg-slate-50">
                      <td colSpan={5} className="px-4 py-3">
                        {typeof detail === 'string' ? (
                          <p role="alert" className="text-sm font-semibold text-error">{detail}</p>
                        ) : !detail ? (
                          <p className="text-sm text-ink-soft">Chargement…</p>
                        ) : (
                          <ul className="grid gap-2 sm:grid-cols-2">
                            {detail.map((o, i) => {
                              const usable = o.is_available && o.supplier_active !== false;
                              const m = marginLabel(r.sale, o.purchase_price);
                              return (
                                <li key={o.supplier_id} className={cn('rounded-xl border border-line bg-white px-3 py-2', !usable && 'opacity-70')}>
                                  <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                                    {o.supplier_name}
                                    {i === 0 && usable && <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-bold text-primary">Le moins cher</span>}
                                    {!o.is_available && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Rupture</span>}
                                    {o.supplier_active === false && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-ink-soft">Désactivé</span>}
                                  </p>
                                  <p className="text-sm tabular-nums text-ink">{fmtMoney(o.purchase_price)} <span className={cn('font-semibold', m?.negative ? 'text-error' : 'text-ink-soft')}>· marge {m?.text}</span></p>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-5 py-3 text-sm text-ink-soft">Pour ajouter ou changer un prix, ouvrez le fournisseur dans « Fournisseurs et prix ».</p>
    </Panel>
  );
}
