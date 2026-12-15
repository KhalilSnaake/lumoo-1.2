// Bas du tableau de bord, téléchargé seulement quand on s'en approche : produits, livreurs, paiements.
import { ShoppingBasket } from 'lucide-react';
import { useAuth, useCategories, useProducts } from '@lumoo/core';
import type { PeriodReport } from '@lumoo/core';
import ProductImage from '../../ProductImage';
import { fmt, fmtMoney, fmtShare } from '../format';
import { paymentLogos, paymentNames } from '../shared';
import { Avatar, EmptyState, Panel } from '../ui';

export default function DashboardExtras({ report }: { report: PeriodReport }) {
  const { products } = useProducts();
  const { categories } = useCategories();
  const { users } = useAuth();
  const best = Math.max(1, ...report.topProducts.map((p) => p.revenue));

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,66fr)_minmax(0,34fr)]">
      <Panel title="Produits les plus vendus">
        {report.topProducts.length === 0 ? <EmptyState icon={ShoppingBasket} title="Aucun produit vendu sur cette période" /> : (
          <ol className="mt-2 divide-y divide-divider">
            {report.topProducts.map((p) => {
              const product = products.find((x) => x.id === p.productId);
              const category = categories.find((c) => c.id === product?.category_id)?.name;
              return (
                <li key={`${p.productId}-${p.name}`} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-3 text-sm md:grid-cols-[2.75rem_minmax(0,1.2fr)_minmax(0,1fr)_8.5rem]">
                  <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-line bg-white text-ink-soft">
                    {product
                      ? <ProductImage src={product.image_thumb_url ?? product.image_url} alt="" loading="lazy" className="h-full w-full object-contain p-0.5" />
                      : <ShoppingBasket aria-hidden="true" className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block truncate text-[0.8125rem] text-ink-soft">{category ? `${category} · ` : ''}{fmt(p.quantity)} vendu{p.quantity > 1 ? 's' : ''}</span>
                  </span>
                  <span aria-hidden="true" className="hidden h-1.5 overflow-hidden rounded-full bg-divider md:block">
                    <span className="block h-full origin-left rounded-full bg-[#16a34a]" style={{ transform: `scaleX(${p.revenue / best})` }} />
                  </span>
                  <span className="whitespace-nowrap text-right font-semibold tabular-nums">{fmtMoney(p.revenue)}</span>
                </li>
              );
            })}
          </ol>
        )}
      </Panel>

      <div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-1">
        <Panel title="Performance des livreurs">
          {report.couriers.length === 0 ? <p className="px-5 pb-5 pt-2 text-sm text-ink-soft">Aucune commande confiée à un livreur sur cette période.</p> : (
            <ul className="mt-2 divide-y divide-divider">
              {report.couriers.map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <Avatar name={c.name} src={users.find((u) => u.id === c.id)?.avatar} className="h-9 w-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{c.name}</span>
                    <span className="block text-[0.8125rem] text-ink-soft">{fmt(c.delivered)} livrée{c.delivered > 1 ? 's' : ''} sur {fmt(c.assigned)} confiée{c.assigned > 1 ? 's' : ''}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{fmtShare(c.delivered / c.assigned)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Moyens de paiement">
          {report.byPaymentMethod.length === 0 ? <p className="px-5 pb-5 pt-2 text-sm text-ink-soft">Aucune commande sur cette période.</p> : (
            <ul className="mt-2 divide-y divide-divider">
              {report.byPaymentMethod.map((m) => (
                <li key={m.paymentMethod} className="flex items-center gap-3 px-5 py-3 text-sm">
                  {paymentLogos[m.paymentMethod]}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{paymentNames[m.paymentMethod] ?? m.paymentMethod}</span>
                    <span className="block text-[0.8125rem] text-ink-soft">{fmt(m.orders)} commande{m.orders > 1 ? 's' : ''}</span>
                  </span>
                  <span className="whitespace-nowrap font-semibold tabular-nums">{fmtMoney(m.revenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
