import type { ReactNode } from 'react';
import { MapPin, X } from 'lucide-react';
import { orderDeliveryFeeText } from '@lumoo/core';
import type { Order, OrderStatus, PaymentMethod } from '@lumoo/core';
import { useModalDialog } from '../hooks/useModalDialog';
import { formatPrice, formatUnit } from '../utils/product';
import CopyButton from './CopyButton';
import OnlinePaymentBox from './OnlinePaymentBox';

const PAYMENT_NAMES: Record<PaymentMethod, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  livraison: 'Paiement à la livraison',
  ngpay: 'Paiement en ligne',
};

const STATUS: Record<OrderStatus, { label: string; tone: string; text: string }> = {
  en_attente: { label: 'En attente', tone: 'bg-yellow-100 text-yellow-900', text: 'Commande reçue, en attente de confirmation.' },
  confirmee: { label: 'Confirmée', tone: 'bg-blue-100 text-blue-900', text: 'Commande confirmée par notre équipe.' },
  en_preparation: { label: 'En préparation', tone: 'bg-purple-100 text-purple-900', text: 'Commande en cours de préparation.' },
  en_livraison: { label: 'En livraison', tone: 'bg-orange-100 text-orange-900', text: 'Commande en route.' },
  livree: { label: 'Livrée', tone: 'bg-green-100 text-green-900', text: 'Commande livrée.' },
  annulee: { label: 'Annulée', tone: 'bg-red-100 text-red-900', text: 'Commande annulée.' },
};

const STEPS: OrderStatus[] = ['en_attente', 'confirmee', 'en_preparation', 'en_livraison', 'livree'];

/** Détail d'une commande de « Mon compte » (client ou livreur) : étapes, articles, montants, livraison, code. */
export default function OrderDetailsModal({ order, isCourier, onClose, onPaid }: {
  order: Order;
  isCourier: boolean;
  onClose: () => void;
  onPaid: () => void;
}) {
  const ref = useModalDialog<HTMLDivElement>(true, onClose);
  const status = STATUS[order.status];
  const step = STEPS.indexOf(order.status);
  const deliveryFee = orderDeliveryFeeText(order);
  const place = [order.address, order.deliveryDistrict, order.city].filter(Boolean).join(', ');
  const date = new Date(order.createdAt).toLocaleString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 animate-fade-in bg-ink/55 motion-reduce:animate-none" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-details-title"
        className="relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div className="min-w-0">
            <h2 id="order-details-title" className="text-lg font-extrabold text-ink">Détails de la commande</h2>
            <p className="text-sm text-ink-soft">{date}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer les détails" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:bg-cream">
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4" style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}>
          <div>
            <div className="flex items-center">
              <p className="break-all font-mono text-sm font-bold text-ink">{order.id}</p>
              <CopyButton value={order.id} label="numéro de commande" size={16} />
            </div>
            <div className={`rounded-2xl p-3 ${status.tone}`}>
              <p className="font-extrabold">{status.label}</p>
              <p className="text-sm">{status.text}</p>
            </div>
            {step >= 0 && (
              <div className="mt-2 flex gap-1.5" role="img" aria-label={`Étape ${step + 1} sur ${STEPS.length} : ${status.label}`}>
                {STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-line'}`} />)}
              </div>
            )}
          </div>

          {!isCourier && order.payOnline && !order.paidAt && order.status !== 'annulee' && (
            <OnlinePaymentBox order={order} onPaid={onPaid} />
          )}

          <Section title={`Articles (${order.items.length})`}>
            <ul className="divide-y divide-line">
              {order.items.map((item, i) => {
                const unit = formatUnit(item.unit);
                return (
                  <li key={`${item.productId}-${i}`} className="flex justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">{item.name}</span>
                      <span className="block text-sm tabular-nums text-ink-soft">{item.quantity} × {formatPrice(item.price)}{unit ? ` · ${unit}` : ''}</span>
                    </span>
                    <span className="shrink-0 font-bold tabular-nums text-ink">{formatPrice(item.price * item.quantity)}</span>
                  </li>
                );
              })}
            </ul>
            <dl className="space-y-1.5 border-t border-line pt-3">
              <Row label="Total des articles">{formatPrice(order.totalPrice)}</Row>
              {deliveryFee ? <Row label="Livraison">{order.deliveryFee > 0 ? formatPrice(order.deliveryFee) : deliveryFee}</Row> : null}
              <div className="flex justify-between gap-3 text-lg font-extrabold text-primary">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatPrice(order.amountDue ?? order.totalPrice)}</dd>
              </div>
            </dl>
          </Section>

          <Section title="Livraison">
            <dl className="space-y-1.5">
              <Row label="Nom">{order.customerName}</Row>
              {place ? <Row label="Adresse">{place}</Row> : null}
              {order.deliverySlot?.label ? <Row label="Prévue">{order.deliverySlot.label}</Row> : null}
              {order.receivedBy ? <Row label="Reçue par">{order.receivedBy}</Row> : null}
            </dl>
            {order.gps_lat != null && order.gps_lng != null && (
              <a
                href={`https://www.google.com/maps?q=${order.gps_lat},${order.gps_lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-bold text-primary hover:underline"
              >
                <MapPin aria-hidden="true" className="h-4 w-4" /> Voir sur la carte
              </a>
            )}
          </Section>

          <Section title="Paiement">
            <dl className="space-y-1.5">
              <Row label="Moyen">{PAYMENT_NAMES[order.paymentMethod] ?? order.paymentMethod}</Row>
              {order.paidAt ? <Row label="État">Payé</Row> : null}
            </dl>
          </Section>

          {!isCourier && order.deliveryCode && order.status !== 'annulee' && order.status !== 'livree' && (
            <div className="rounded-2xl bg-primary-soft p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-primary">Code de livraison</span>
                <span className="-my-2 flex items-center">
                  <span className="font-mono text-xl font-black tracking-widest text-primary">{order.deliveryCode}</span>
                  <CopyButton value={order.deliveryCode} label="code de livraison" size={18} className="text-primary" />
                </span>
              </div>
              <p className="mt-1 text-sm text-ink">Donnez ce code au livreur seulement quand vous recevez le colis.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-base font-extrabold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 text-[0.9375rem]">
      <dt className="shrink-0 text-ink-soft">{label}</dt>
      <dd className="min-w-0 break-words text-right font-semibold tabular-nums text-ink">{children}</dd>
    </div>
  );
}
