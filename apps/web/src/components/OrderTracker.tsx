import { useState } from 'react';
import { apiTrackOrder, errorMessage, formatPhone, orderDeliveryFeeText } from '@lumoo/core';
import type { OrderStatus, PaymentMethod } from '@lumoo/core';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import CopyButton from './CopyButton';

const paymentLogos: Record<PaymentMethod, React.ReactNode> = {
  orange_money: <OrangeMoneyLogo className="w-6 h-6 shadow-sm border border-gray-100" />,
  moov_money: <MoovMoneyLogo className="w-6 h-6 shadow-sm border border-gray-100" />,
  wave: <WaveLogo className="w-6 h-6 shadow-sm border border-gray-100" />,
  livraison: <CashLogo className="w-6 h-6 shadow-sm border border-gray-100" />,
  ngpay: <OnlinePayLogo className="w-6 h-6 shadow-sm border border-gray-100" />,
};

const paymentNames: Record<PaymentMethod, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  livraison: 'Paiement à la livraison',
  ngpay: 'Paiement en ligne',
};

const statusLabels: Record<OrderStatus, { label: string; emoji: string; color: string; bg: string; desc: string }> = {
  en_attente: { label: 'En attente', emoji: '⏳', color: 'text-yellow-700', bg: 'bg-yellow-100', desc: 'Votre commande a été reçue et est en attente de confirmation.' },
  confirmee: { label: 'Confirmée', emoji: '✅', color: 'text-blue-700', bg: 'bg-blue-100', desc: 'Votre commande a été confirmée par notre équipe.' },
  en_preparation: { label: 'En préparation', emoji: '📦', color: 'text-purple-700', bg: 'bg-purple-100', desc: 'Votre commande est en cours de préparation.' },
  en_livraison: { label: 'En livraison', emoji: '🚚', color: 'text-orange-700', bg: 'bg-orange-100', desc: 'Votre commande est en route vers vous !' },
  livree: { label: 'Livrée', emoji: '🎉', color: 'text-green-700', bg: 'bg-green-100', desc: 'Votre commande a été livrée avec succès.' },
  annulee: { label: 'Annulée', emoji: '❌', color: 'text-red-700', bg: 'bg-red-100', desc: 'Cette commande a été annulée.' },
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

  const formatPrice = (p: number) => p.toLocaleString('fr-FR');

  const formatDate = (d: string) => {
    return new Date(d).toLocaleDateString('fr-FR', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  const handleSearch = async () => {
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white rounded-t-3xl border-b border-gray-100 p-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-gray-800">📍 Suivi de commande</h2>
            <p className="text-xs text-gray-400">Entrez votre numéro de commande</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="relative after:absolute after:-inset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
          >
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="p-5 space-y-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={orderId}
              onChange={e => { setOrderId(e.target.value); if (error) setError(''); }}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              placeholder="N° commande — Ex: LUM-M5X7KQ-A2B4"
              aria-label="Numéro de commande"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'order-tracker-error' : undefined}
              className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
            <button
              onClick={handleSearch}
              disabled={searching || !orderId.trim()}
              aria-label="Rechercher"
              className="px-5 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-green-200 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {searching ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                '🔍'
              )}
            </button>
          </div>

          {error && (
            <div id="order-tracker-error" role="alert" className="mt-3 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700 font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Order Result */}
        {order && (
          <div className="px-5 pb-6 space-y-5">
            {/* Status badge */}
            <div className={`${statusLabels[order.status].bg} rounded-2xl p-4 text-center`}>
              <span className="text-4xl block mb-2">{statusLabels[order.status].emoji}</span>
              <p className={`text-lg font-extrabold ${statusLabels[order.status].color}`}>
                {statusLabels[order.status].label}
              </p>
              <p className={`text-xs mt-1 ${statusLabels[order.status].color} opacity-75`}>
                {statusLabels[order.status].desc}
              </p>
            </div>

            {/* Progress bar */}
            {order.status !== 'annulee' && (
              <div className="flex items-center justify-between gap-1">
                {statusOrder.map((s, i) => (
                  <div key={s} className="flex-1 flex flex-col items-center gap-1">
                    <div className={`w-full h-1.5 rounded-full transition-all ${
                      i <= currentStepIndex ? 'bg-green-500' : 'bg-gray-200'
                    }`} />
                    <span className={`text-[9px] font-medium ${i <= currentStepIndex ? 'text-green-600' : 'text-gray-300'}`}>
                      {statusLabels[s].label}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Order details */}
            <div className="bg-gray-50 rounded-2xl p-4 space-y-3 relative overflow-hidden">
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400">N° Commande</span>
                <span className="-my-3 flex items-center">
                  <span className="font-mono font-bold text-gray-700">{order.id}</span>
                  <CopyButton value={order.id} label="numéro de commande" size={16} />
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-gray-400">Date</span>
                <span className="text-gray-700">{formatDate(order.createdAt)}</span>
              </div>
              {order.customerName && (
                <div className="flex justify-between text-xs">
                  <span className="text-gray-400">Client</span>
                  <span className="text-gray-700">{order.customerName}</span>
                </div>
              )}
              <div className="flex justify-between text-xs">
                <span className="text-gray-400">Adresse</span>
                <div className="text-right">
                  <span className="text-gray-700 block">{order.address ? `${order.address}, ${order.city}` : order.city}</span>
                  {order.gps_lat && order.gps_lng && (
                    <a
                      href={`https://www.google.com/maps?q=${order.gps_lat},${order.gps_lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-blue-500 font-bold hover:underline inline-flex items-center gap-1 mt-1"
                    >
                      📍 Voir sur la carte
                    </a>
                  )}
                </div>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-400">Paiement</span>
                <div className="flex items-center gap-1.5 font-medium text-gray-700">
                  {paymentLogos[order.paymentMethod]}
                  <span>{paymentNames[order.paymentMethod]}</span>
                </div>
              </div>

              {order.livreur && (
                <div className="mt-2 pt-2 border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">🛵 Livreur assigné</p>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-700">{order.livreur.name}</span>
                    <a href={`tel:${order.livreur.phone}`} className="text-xs font-bold text-green-600 flex items-center gap-1 bg-green-50 px-2 py-1 rounded-lg">
                      📞 {formatPhone(order.livreur.phone)}
                    </a>
                  </div>
                </div>
              )}

              <div className="border-t border-gray-200 pt-2 space-y-1">
                {order.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span className="text-gray-600">{item.emoji || '📦'} {item.name} ×{item.quantity}</span>
                    <span className="font-medium text-gray-700">{formatPrice(item.price * item.quantity)} F</span>
                  </div>
                ))}
              </div>
              {order.deliverySlot?.label && (
                <div className="border-t border-gray-200 pt-2 flex justify-between gap-3 text-sm">
                  <span className="text-gray-600">Livraison prévue</span>
                  <span className="font-bold text-gray-800">{order.deliverySlot.label}</span>
                </div>
              )}
              {orderDeliveryFeeText(order) && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Livraison</span>
                  <span className="font-medium text-gray-700">{orderDeliveryFeeText(order)}</span>
                </div>
              )}
              <div className="border-t border-gray-200 pt-2 flex justify-between">
                <span className="text-sm font-bold text-gray-700">Total</span>
                <span className="text-lg font-extrabold text-green-600">{formatPrice(order.amountDue ?? order.totalPrice)} FCFA</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
