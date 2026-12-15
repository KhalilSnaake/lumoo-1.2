import { ArrowRight, Eye, ReceiptText, WifiOff } from 'lucide-react';
import type { Order } from '@lumoo/core';
import { cn } from '../../../utils/cn';
import { Skeleton, SkeletonGroup, repeat } from '../../Skeleton';
import { fmtDate, fmtDateTime, fmtMoney, fmtTime } from '../format';
import { paymentLogos, paymentNames } from '../shared';
import { Button, EmptyState, Panel, StatusBadge } from '../ui';

const COUNT = 5;
// Cellules plus serrées que dans les autres tableaux : tout tient sur un écran de 1366 px.
const thClass = 'px-3 py-3 text-left text-xs font-semibold text-ink-soft';
const tdClass = 'px-3 align-middle';

function Payment({ order }: { order: Order }) {
  return (
    <span className="flex items-center gap-2">
      {paymentLogos[order.paymentMethod]}
      <span className="min-w-0">
        <span className="block max-w-[112px] truncate">{paymentNames[order.paymentMethod] ?? order.paymentMethod}</span>
        {order.paidAt && <span className="block text-xs font-semibold text-success">Payée</span>}
      </span>
    </span>
  );
}

export default function RecentOrders({ orders, loading, failed, onRetry, onOpen, onSeeAll }: {
  orders: Order[];
  loading: boolean;
  /** Des commandes existent mais la liste n'a pas pu être chargée. */
  failed: boolean;
  onRetry: () => void;
  onOpen: (order: Order) => void;
  onSeeAll: () => void;
}) {
  const recent = orders.slice(0, COUNT);

  return (
    <Panel
      title="Dernières commandes"
      className="overflow-hidden"
      action={
        <button type="button" onClick={onSeeAll} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
          Voir toutes les commandes
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
      }
    >
      {recent.length === 0 ? (
        loading ? <SkeletonGroup label="Chargement des commandes…" className="space-y-3 p-5">{repeat(COUNT, (i) => <Skeleton key={i} className="h-11 rounded-xl" />)}</SkeletonGroup>
          : failed ? <EmptyState icon={WifiOff} title="Commandes indisponibles" message="La liste n'a pas pu être chargée." action={<Button onClick={onRetry}>Réessayer</Button>} />
            : <EmptyState icon={ReceiptText} title="Aucune commande pour le moment" message="Les nouvelles commandes apparaîtront ici." />
      ) : (
        <>
          <div className="mt-3 hidden overflow-x-auto md:block">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="border-y border-divider bg-background">
                <tr>
                  <th className={cn(thClass, 'pl-5')}>Référence</th>
                  <th className={thClass}>Client</th>
                  <th className={thClass}>Adresse</th>
                  <th className={cn(thClass, 'text-right')}>Montant</th>
                  <th className={thClass}>Paiement</th>
                  <th className={thClass}>Statut</th>
                  <th className={thClass}>Date</th>
                  <th className={cn(thClass, 'pr-5')}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {recent.map((o) => (
                  <tr key={o.id} onClick={() => onOpen(o)} className="h-[60px] cursor-pointer transition-colors duration-200 hover:bg-background">
                    <td className={cn(tdClass, 'whitespace-nowrap py-1.5 pl-5 text-[0.8125rem] font-semibold text-primary')}>{o.id}</td>
                    <td className={cn(tdClass, 'py-1.5 font-semibold')}><span className="block max-w-[170px] truncate">{o.customerName}</span></td>
                    <td className={cn(tdClass, 'py-1.5')}>
                      <span className="block max-w-[210px] truncate">{o.address}</span>
                      <span className="block max-w-[210px] truncate text-xs text-ink-soft">{o.city}</span>
                    </td>
                    <td className={cn(tdClass, 'whitespace-nowrap py-1.5 text-right font-semibold tabular-nums')}>{fmtMoney(o.totalPrice)}</td>
                    <td className={cn(tdClass, 'py-1.5')}><Payment order={o} /></td>
                    <td className={cn(tdClass, 'py-1.5')}><StatusBadge status={o.status} /></td>
                    <td className={cn(tdClass, 'whitespace-nowrap py-1.5 text-ink-soft')}><span className="block">{fmtDate(o.createdAt)}</span><span className="block text-xs">{fmtTime(o.createdAt)}</span></td>
                    <td className={cn(tdClass, 'py-1.5 pr-5 text-right')}>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); onOpen(o); }}
                        aria-label={`Voir la commande ${o.id} de ${o.customerName}`}
                        title="Voir le détail"
                        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-ink-soft transition-colors duration-200 hover:bg-primary-light hover:text-primary"
                      >
                        <Eye aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.8} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="mt-2 divide-y divide-divider md:hidden">
            {recent.map((o) => (
              <li key={o.id}>
                <button type="button" onClick={() => onOpen(o)} className="block w-full cursor-pointer px-5 py-4 text-left text-sm hover:bg-background">
                  <span className="flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{o.customerName}</span>
                      <span className="block truncate text-xs font-semibold text-primary">{o.id}</span>
                    </span>
                    <StatusBadge status={o.status} />
                  </span>
                  <span className="mt-2 block truncate text-ink-soft">{o.address}, {o.city}</span>
                  <span className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-base font-bold tabular-nums">{fmtMoney(o.totalPrice)}</span>
                    <span className="text-xs text-ink-soft">{fmtDateTime(o.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}
