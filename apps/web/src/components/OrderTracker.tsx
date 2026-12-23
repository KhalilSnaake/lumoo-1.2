import { useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, MapPin, Package, PackageCheck, Phone, Search, Bike, Loader2, X, XCircle, type LucideIcon } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { formatPrice } from '../utils/product';
import { apiTrackOrder, errorMessage, formatPhone, orderDeliveryFeeText } from '@lumoo/core';
import type { OrderStatus, PaymentMethod } from '@lumoo/core';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import CopyButton from './CopyButton';

const paymentLogos: Record<PaymentMethod, React.ReactNode> = {
  orange_money: <OrangeMoneyLogo className="h-6 w-6 border border-line" />,
  moov_money: <MoovMoneyLogo className="h-6 w-6 border border-line" />,
  wave: <WaveLogo className="h-6 w-6 border border-line" />,
  livraison: <CashLogo className="h-6 w-6 border border-line" />,
  ngpay: <OnlinePayLogo className="h-6 w-6 border border-line" />,
};

const paymentNames: Record<PaymentMethod, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  livraison: 'Paiement à la livraison',
  ngpay: 'Paiement en ligne',
};

const statusLabels: Record<OrderStatus, { label: string; Icon: LucideIcon; tone: string; desc: string }> = {
  en_attente: { label: 'En attente', Icon: Clock, tone: 'bg-amber-50 text-amber-800', desc: 'Votre commande a été reçue et est en attente de confirmation.' },
  confirmee: { label: 'Confirmée', Icon: CheckCircle2, tone: 'bg-primary-soft text-primary', desc: 'Votre commande a été confirmée par notre équipe.' },
  en_preparation: { label: 'En préparation', Icon: Package, tone: 'bg-primary-soft text-primary', desc: 'Votre commande est en cours de préparation.' },
  en_livraison: { label: 'En livraison', Icon: Bike, tone: 'bg-primary-soft text-primary', desc: 'Votre commande est en route vers vous !' },
  livree: { label: 'Livrée', Icon: PackageCheck, tone: 'bg-primary text-white', desc: 'Votre commande a été livrée avec succès.' },
  annulee: { label: 'Annulée', Icon: XCircle, tone: 'bg-red-50 text-error', desc: 'Cette commande a été annulée.' },
};

const statusOrder: OrderStatus[] = ['en_attente', 'confirmee', 'en_preparation', 'en_livraison', 'livree'];

type TrackedItem = { name: string; emoji?: string; price: number; quantity: number; unit?: string };
type TrackedOrder = {
  id: string;
  status: OrderStatus;
  limited?: boolean;
  customerName?: string;
  address?: string;
  city: string;
  gps_lat?: number | null;
  gps_lng?: number | null;
  paymentMethod: PaymentMethod;
  totalPrice: number;
  deliveryFee?: number;
  amountDue?: number;
  deliverySlot?: { label: string } | null;
  createdAt: string;
  livreur?: { name: string; phone: string } | null;
  items: TrackedItem[];
};

export default function OrderTracker({ onClose }: { onClose: () => void }) {
  const [orderId, setOrderId] = useState('');
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState('');
  const [searching, setSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Fenêtre modale : Échap ferme, focus gardé dedans ; à l'ouverture, il va dans le champ.
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, inputRef);

  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const handleSearch = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!orderId.trim()) return;
    setSearching(true);
    setError('');
    setOrder(null);

    // Lecture sécurisée : numéro seul → vue limitée (sans données personnelles ni code de livraison).
    try {
      const data = await apiTrackOrder(orderId);
      if (!data) {
        setError('Commande introuvable. Vérifiez le numéro de commande.');
      } else {
        setOrder(data as TrackedOrder);
      }
    } catch (err) {
      // Trop de recherches (429) ou réseau : message de l'API, en français.
      setError(errorMessage(err, 'Une erreur est survenue. Réessayez dans un instant.'));
    } finally {
      setSearching(false);
    }
  };

  const currentStepIndex = order ? statusOrder.indexOf(order.status) : -1;
  const status = order ? statusLabels[order.status] : null;
  const row = 'flex justify-between gap-3 text-sm';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-ink/55" onClick={onClose} aria-hidden="true" />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-tracker-title"
        aria-describedby="order-tracker-help"
        className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[24px] bg-white shadow-lift"
      >
        <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-white px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <MapPin aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="order-tracker-title" className="text-lg font-extrabold text-ink">Suivi de commande</h2>
            <p id="order-tracker-help" className="text-sm text-ink-soft">Entrez votre numéro de commande</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le suivi de commande"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:bg-cream"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="space-y-2 p-5">
          <label htmlFor="order-tracker-id" className="block text-sm font-semibold text-ink">Numéro de commande</label>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              id="order-tracker-id"
              type="text"
              value={orderId}
              onChange={e => { setOrderId(e.target.value); if (error) setError(''); }}
              placeholder="Ex. : LUM-M5X7KQ-A2B4"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'order-tracker-error' : undefined}
              className="min-h-12 min-w-0 flex-1 rounded-[12px] border border-line bg-white px-4 font-mono text-base text-ink placeholder:font-sans placeholder:text-ink-soft focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10"
            />
            <button
              type="submit"
              disabled={searching || !orderId.trim()}
              aria-busy={searching}
              className="inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-[12px] bg-primary px-4 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-disabled disabled:text-ink-soft"
            >
              {searching
                ? <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />
                : <Search aria-hidden="true" className="h-5 w-5" />}
              <span className="sr-only sm:not-sr-only">{searching ? 'Recherche…' : 'Rechercher'}</span>
              <span className="sr-only">{searching ? '' : ' la commande'}</span>
            </button>
          </div>

          {error && (
            <p id="order-tracker-error" role="alert" className="mt-3 rounded-[12px] border border-red-200 bg-red-50 p-3 text-sm font-semibold text-error">
              {error}
            </p>
          )}
        </form>

        {order && status && (
          <div className="space-y-5 px-5 pb-6">
            <div role="status" className={`rounded-[16px] p-4 text-center ${status.tone}`}>
              <status.Icon aria-hidden="true" className="mx-auto mb-2 h-9 w-9" />
              <p className="text-lg font-extrabold">{status.label}</p>
              <p className="mt-1 text-sm">{status.desc}</p>
            </div>

            {order.status !== 'annulee' && (
              <ol aria-label="Avancement de la commande" className="flex items-start justify-between gap-1">
                {statusOrder.map((s, i) => (
                  <li key={s} aria-current={i === currentStepIndex ? 'step' : undefined} className="flex flex-1 flex-col items-center gap-1">
                    <span aria-hidden="true" className={`h-1.5 w-full rounded-full ${i <= currentStepIndex ? 'bg-primary' : 'bg-line'}`} />
                    <span className={`text-center text-[11px] font-semibold leading-tight ${i <= currentStepIndex ? 'text-primary' : 'text-ink-soft'}`}>
                      {statusLabels[s].label}
                    </span>
                  </li>
                ))}
              </ol>
            )}

            <div className="space-y-3 rounded-[16px] bg-cream p-4">
              <div className={`${row} items-center`}>
                <span className="text-ink-soft">N° de commande</span>
                <span className="-my-3 flex items-center">
                  <span className="font-mono font-bold text-ink">{order.id}</span>
                  <CopyButton value={order.id} label="numéro de commande" size={16} />
                </span>
              </div>
              <div className={row}>
                <span className="text-ink-soft">Date</span>
                <span className="text-right text-ink">{formatDate(order.createdAt)}</span>
              </div>
              {order.customerName && (
                <div className={row}>
                  <span className="text-ink-soft">Client</span>
                  <span className="text-right text-ink">{order.customerName}</span>
                </div>
              )}
              <div className={row}>
                <span className="text-ink-soft">Adresse</span>
                <div className="text-right">
                  <span className="block text-ink">{order.address ? `${order.address}, ${order.city}` : order.city}</span>
                  {order.gps_lat && order.gps_lng && (
                    <a
                      href={`https://www.google.com/maps?q=${order.gps_lat},${order.gps_lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex min-h-11 items-center gap-1 font-bold text-primary underline-offset-2 hover:underline"
                    >
                      <MapPin aria-hidden="true" className="h-4 w-4" /> Voir sur la carte
                    </a>
                  )}
                </div>
              </div>
              <div className={`${row} items-center`}>
                <span className="text-ink-soft">Paiement</span>
                <span className="flex items-center gap-1.5 font-semibold text-ink">
                  {paymentLogos[order.paymentMethod]}
                  {paymentNames[order.paymentMethod]}
                </span>
              </div>

              {order.livreur && (
                <div className="border-t border-line pt-3">
                  <p className="mb-1 flex items-center gap-1.5 text-sm font-bold text-ink-soft">
                    <Bike aria-hidden="true" className="h-4 w-4" /> Livreur assigné
                  </p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-ink">{order.livreur.name}</span>
                    <a
                      href={`tel:${order.livreur.phone}`}
                      aria-label={`Appeler le livreur ${order.livreur.name}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-primary-soft px-3 text-sm font-bold text-primary transition-colors duration-200 hover:bg-primary hover:text-white"
                    >
                      <Phone aria-hidden="true" className="h-4 w-4" /> {formatPhone(order.livreur.phone)}
                    </a>
                  </div>
                </div>
              )}

              <ul className="space-y-1 border-t border-line pt-3">
                {order.items.map((item, i) => (
                  <li key={i} className={row}>
                    <span className="text-ink">{item.name} × {item.quantity}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">{formatPrice(item.price * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              {order.deliverySlot?.label && (
                <div className={`${row} border-t border-line pt-3`}>
                  <span className="text-ink-soft">Livraison prévue</span>
                  <span className="text-right font-bold text-ink">{order.deliverySlot.label}</span>
                </div>
              )}
              {orderDeliveryFeeText(order) && (
                <div className={row}>
                  <span className="text-ink-soft">Livraison</span>
                  <span className="font-semibold text-ink">{orderDeliveryFeeText(order)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-line pt-3">
                <span className="text-base font-bold text-ink">Total</span>
                <span className="text-lg font-extrabold tabular-nums text-primary">{formatPrice(order.amountDue ?? order.totalPrice)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
