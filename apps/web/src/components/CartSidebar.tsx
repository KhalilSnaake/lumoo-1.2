import { useCart, useOrders, useAuth, apiGetPaymentMethods, usePhoneVerification, errorMessage, isValidPhone } from '@lumoo/core';
import type { Order, PaymentMethod, PaymentMethodConfig } from '@lumoo/core';
import { getEffectiveProductPrice } from '@lumoo/core';
import { useState, useEffect, useRef, type JSX } from 'react';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import OnlinePaymentBox, { goToPayment, openPaymentTab } from './OnlinePaymentBox';
import PhoneInput from './PhoneInput';
import PhoneVerificationBox from './PhoneVerificationBox';
import LocationPicker from './LocationPicker';
import DeliveryAddressPicker, { applyPickedAddress } from './DeliveryAddressPicker';
import ProductImage from './ProductImage';
import { useModalDialog } from '../hooks/useModalDialog';
import CopyButton from './CopyButton';

export default function CartSidebar() {
  const { items, isCartOpen, setIsCartOpen, setIsCartBuilderOpen, updateQuantity, removeFromCart, totalPrice, totalItems } = useCart();
  const [showCheckout, setShowCheckout] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const formatPrice = (price: number) => price.toLocaleString('fr-FR');
  const close = () => { setIsCartOpen(false); setShowCheckout(false); };

  // Fenêtre modale : Échap ferme le panier à toutes les étapes, le focus reste dans le panier et
  // revient au bouton du panier à la fermeture. À l'ouverture, il va sur « Fermer ».
  const dialogRef = useModalDialog<HTMLDivElement>(isCartOpen, close, closeRef);

  if (!isCartOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 transition-opacity"
        onClick={close}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="cart-sidebar-title" className="fixed right-0 top-0 h-full w-full sm:w-[420px] bg-white z-50 shadow-2xl flex flex-col animate-slide-in motion-reduce:animate-none">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-100 bg-gradient-to-r from-green-50 to-emerald-50">
          <div>
            <h2 id="cart-sidebar-title" className="text-lg font-bold text-gray-800">
              🛒 Mon Panier
            </h2>
            <p className="text-xs text-gray-500">{totalItems} article{totalItems > 1 ? 's' : ''}</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Fermer le panier"
            title="Fermer"
            className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          >
            <svg aria-hidden="true" className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Cart Items */}
        {items.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="px-6 text-center">
              <span aria-hidden="true" className="mb-4 block text-6xl">🛒</span>
              <p className="font-bold text-gray-700">Votre panier est vide</p>
              <p className="mt-1 text-sm text-gray-600">Composez votre panier avec les produits qui vous plaisent.</p>
              <button
                onClick={() => {
                  setIsCartOpen(false);
                  setIsCartBuilderOpen(true);
                }}
                className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-md shadow-green-200 transition-all duration-200 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-2 active:scale-95"
              >
                <svg aria-hidden="true" className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v14m-7-7h14" />
                </svg>
                Créer mon panier
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {items.map(item => (
                <div key={item.product.id} className="flex gap-3 bg-gray-50 rounded-xl p-3 group hover:bg-green-50 transition-colors">
                  {/* Product image */}
                  <div className="w-14 h-14 rounded-lg bg-white border border-gray-100 flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm">
                    <ProductImage src={item.product.image_url} thumbSrc={item.product.image_thumb_url} sizes="80px" className="w-full h-full object-cover" />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-gray-800 truncate">
                      {item.product.name}
                    </h4>
                    <p className="text-xs text-gray-400">{item.product.unit}</p>
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-sm font-bold text-green-600">
                        {formatPrice(getEffectiveProductPrice(item.product) * item.quantity)} FCFA
                      </span>

                      {/* Quantity controls */}
                      <div className="flex items-center gap-1">
                        <button
                          aria-label={`Diminuer la quantité de ${item.product.name}`}
                          onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                          className="w-6 h-6 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:border-red-300 hover:text-red-500 transition-colors text-xs"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-sm font-bold text-gray-700">
                          {item.quantity}
                        </span>
                        <button
                          aria-label={`Augmenter la quantité de ${item.product.name}`}
                          onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                          className="w-6 h-6 rounded-md bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:border-green-300 hover:text-green-500 transition-colors text-xs"
                        >
                          +
                        </button>
                        <button
                          aria-label={`Retirer ${item.product.name} du panier`}
                          onClick={() => removeFromCart(item.product.id)}
                          className="ml-1 w-6 h-6 rounded-md flex items-center justify-center text-gray-300 hover:text-red-500 transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="border-t border-gray-100 p-4 bg-gray-50/50 space-y-3">
              <div className="flex justify-between text-sm text-gray-500">
                <span>Livraison</span>
                <span className="text-green-600 font-medium">Gratuite</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-semibold text-gray-700">Total</span>
                <span className="text-xl font-extrabold text-green-600">
                  {formatPrice(totalPrice)} <span className="text-xs font-medium">FCFA</span>
                </span>
              </div>
              <button
                onClick={() => setShowCheckout(true)}
                className="w-full py-3.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-green-200 transition-all hover:scale-[1.02] active:scale-[0.98] text-sm"
              >
                Valider la commande →
              </button>
            </div>
          </>
        )}

        {/* Checkout Overlay */}
        {showCheckout && (
          <CheckoutOverlay onBack={() => setShowCheckout(false)} onCloseAll={close} />
        )}
      </div>
    </>
  );
}

function CheckoutOverlay({ onBack, onCloseAll }: { onBack: () => void; onCloseAll: () => void }) {
  const { items, totalPrice, clearCart, setIsCartOpen } = useCart();
  const { createOrder } = useOrders();
  const { user, refreshUser } = useAuth();
  const [step, setStep] = useState<'form' | 'payment' | 'success'>('form');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [gps, setGps] = useState<{lat?: number, lng?: number}>({});
  // Nouvelle adresse : l'ajouter au carnet du client (coché par défaut), avec un nom facultatif.
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [addressLabel, setAddressLabel] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [createdOrderId, setCreatedOrderId] = useState('');
  const [createdDeliveryCode, setCreatedDeliveryCode] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payError, setPayError] = useState('');
  const [pmConfig, setPmConfig] = useState<PaymentMethodConfig[]>([]);

  // Pré-remplir nom + téléphone depuis le profil quand l'utilisateur est connecté
  useEffect(() => {
    if (user) {
      setName(prev => prev || user.name || '');
      setPhone(prev => prev || user.phone || '');
      setAddress(prev => prev || user.address || '');
      setCity(prev => prev || user.city || '');
    }
  }, [user]);

  // Méthodes de paiement configurables (admin) ; n'affiche que les activées, repli si vide.
  useEffect(() => { apiGetPaymentMethods().then(setPmConfig); }, []);

  const formatPrice = (price: number) => price.toLocaleString('fr-FR');

  const PM_LOGOS: Record<PaymentMethod, JSX.Element> = {
    orange_money: <OrangeMoneyLogo />,
    moov_money: <MoovMoneyLogo />,
    wave: <WaveLogo />,
    livraison: <CashLogo />,
    ngpay: <OnlinePayLogo />,
  };
  const PM_DEFAULT: { id: PaymentMethod; name: string }[] = [
    { id: 'orange_money', name: 'Orange Money' },
    { id: 'moov_money', name: 'Moov Money' },
    { id: 'wave', name: 'Wave' },
    { id: 'livraison', name: 'Paiement à la livraison' },
  ];
  // N'affiche que les méthodes ACTIVÉES en admin (repli sur la liste par défaut si la table est vide).
  const paymentMethods = (pmConfig.length ? pmConfig.filter(m => m.enabled).map(m => ({ id: m.id, name: m.label })) : PM_DEFAULT)
    .map(m => ({ ...m, icon: PM_LOGOS[m.id] }));

  // Sans compte : code WhatsApp obligatoire ; il connecte le client (commande rattachée à son compte).
  const phoneVerification = usePhoneVerification(phone, { name });
  const phoneReady = isValidPhone(phone);
  const canProceedToPayment = name && phone && address && city && phoneVerification.canOrder;
  // Numéro de paiement demandé seulement pour les paiements « à la main » (Orange Money, Moov, Wave).
  const selectedType = pmConfig.find(m => m.id === paymentMethod)?.type ?? (paymentMethod === 'livraison' ? 'cash' : 'manual');
  const needsPaymentPhone = selectedType === 'manual';
  const canPay = paymentMethod && (!needsPaymentPhone || paymentPhone);

  const handlePayment = async () => {
    if (!paymentMethod) return;
    setIsSubmitting(true);
    setPayError('');
    // Paiement en ligne : onglet ouvert pendant le clic, page NG Pay une fois la commande créée.
    const payTab = selectedType === 'online' ? openPaymentTab() : null;
    try {
      const order = await createOrder({
        userId: user?.id,
        items,
        customerName: name,
        customerPhone: phone,
        address,
        city,
        gps_lat: gps.lat,
        gps_lng: gps.lng,
        paymentMethod: paymentMethod as PaymentMethod,
        paymentPhone,
        saveAddress: saveNewAddress,
        addressLabel,
      });
      if (saveNewAddress) refreshUser().catch(() => undefined);
      setCreatedOrderId(order.id);
      setCreatedDeliveryCode(order.deliveryCode);
      setCreatedOrder(order);
      clearCart();
      setStep('success');
      if (selectedType === 'online') goToPayment(order.id, payTab).catch(() => undefined);
    } catch (err) {
      payTab?.close();
      setPayError(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="absolute inset-0 bg-white z-10 flex flex-col">
      <div className="flex items-center gap-3 p-4 border-b border-gray-100">
        {step !== 'success' ? (
          <button
            type="button"
            onClick={step === 'payment' ? () => setStep('form') : onBack}
            aria-label={step === 'payment' ? 'Retour aux informations de livraison' : 'Retour au panier'}
            title="Retour"
            className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
          >
            <svg aria-hidden="true" className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        ) : null}
        <h3 className="flex-1 font-bold text-gray-800">
          {step === 'form' ? '📋 Informations de livraison' : step === 'payment' ? '💳 Paiement' : '✅ Commande confirmée'}
        </h3>
        {/* Croix « Fermer » à chaque étape : un seul appui ferme le panier. */}
        <button
          type="button"
          onClick={onCloseAll}
          aria-label="Fermer le panier"
          title="Fermer"
          className="w-11 h-11 shrink-0 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600"
        >
          <svg aria-hidden="true" className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {step === 'form' && (
          <div className="space-y-4">
            <div className="bg-green-50 rounded-xl p-3 mb-4">
              <p className="text-xs text-green-700 font-medium mb-2">Récapitulatif ({items.length} article{items.length > 1 ? 's' : ''})</p>
              <div className="space-y-1">
                {items.map(item => (
                  <div key={item.product.id} className="flex justify-between text-xs text-gray-600 py-0.5">
                    <span>{item.product.name} ×{item.quantity}</span>
                    <span className="font-medium">{formatPrice(getEffectiveProductPrice(item.product) * item.quantity)} FCFA</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-green-200 mt-2 pt-2 flex justify-between text-sm font-bold text-green-700">
                <span>Total</span>
                <span>{formatPrice(totalPrice)} FCFA</span>
              </div>
            </div>

            <div>
              <label htmlFor="sidebar-checkout-name" className="block text-xs font-medium text-gray-600 mb-1">Nom complet *</label>
              <input id="sidebar-checkout-name" autoComplete="name" required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Jean Dupont" className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
            </div>
            <div>
              <label htmlFor="sidebar-checkout-phone" className="block text-xs font-medium text-gray-600 mb-1">Téléphone (WhatsApp) *</label>
              <PhoneInput id="sidebar-checkout-phone" value={phone} onChange={setPhone} required />
              <div className="mt-2"><PhoneVerificationBox verification={phoneVerification} phoneReady={phoneReady} inputId="sidebar-phone-code" /></div>
            </div>
            <DeliveryAddressPicker
                idPrefix="sidebar-checkout"
                addresses={user?.addresses ?? []}
                address={address}
                city={city}
                onChange={p => applyPickedAddress(p, { address: setAddress, city: setCity, gps: setGps })}
                save={saveNewAddress}
                onSaveChange={setSaveNewAddress}
                label={addressLabel}
                onLabelChange={setAddressLabel}
              />

            <div className="pt-1">
              <p className="block text-xs font-medium text-gray-600 mb-2">Localisation exacte (GPS)</p>
              <LocationPicker 
                currentLat={gps.lat} 
                currentLng={gps.lng} 
                onLocationSelect={(lat, lng) => setGps({ lat, lng })} 
              />
            </div>

            <button onClick={() => setStep('payment')} disabled={!canProceedToPayment} className="w-full py-3.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-xl shadow-lg hover:shadow-green-200 transition-all text-sm disabled:opacity-50">Continuer vers le paiement →</button>
          </div>
        )}

        {step === 'payment' && (
          <div className="space-y-4">
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-3"><p className="text-xs text-yellow-700">💡 Montant à payer : <strong>{formatPrice(totalPrice)} FCFA</strong></p></div>
            <p className="text-sm font-medium text-gray-700">Choisissez votre mode de paiement :</p>
            <div className="space-y-2.5">
              {paymentMethods.map(method => (
                <button key={method.id} onClick={() => setPaymentMethod(method.id as PaymentMethod)} className={`w-full flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all text-left ${paymentMethod === method.id ? 'border-green-500 bg-green-50 shadow-md' : 'border-gray-100 bg-white'}`}>
                  {method.icon}
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-800">{method.name}</p>
                    {method.id === 'livraison' && <p className="text-[10px] text-gray-400">Payez en espèces à la réception</p>}
                  </div>
                </button>
              ))}
            </div>

            {needsPaymentPhone && (
              <div>
                <label htmlFor="sidebar-payment-phone" className="block text-xs font-medium text-gray-600 mb-1">Numéro de paiement *</label>
                <PhoneInput international={false} id="sidebar-payment-phone" value={paymentPhone} onChange={setPaymentPhone} required />
              </div>
            )}

            {payError ? <p role="alert" className="text-sm font-medium text-red-700">{payError}</p> : null}
            <button onClick={handlePayment} disabled={!canPay || isSubmitting} className="w-full py-3.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-xl shadow-lg disabled:opacity-50 flex items-center justify-center gap-2">
              {isSubmitting ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Traitement...</> : selectedType === 'cash' ? '✅ Confirmer la commande' : `💳 Payer ${formatPrice(totalPrice)} FCFA`}
            </button>
          </div>
        )}

        {step === 'success' && (
          <div className="flex flex-col items-center justify-center text-center py-10 space-y-4">
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center animate-bounce-in"><span className="text-4xl">✅</span></div>
            <h3 className="text-xl font-bold text-gray-800">Commande confirmée !</h3>
            <p className="text-sm text-gray-500 max-w-xs">Votre commande a été enregistrée avec succès.</p>
            <div className="bg-green-50 rounded-xl p-3 border border-green-200 w-full max-w-xs">
              <p className="text-[10px] text-green-700 font-medium">Numéro de commande et code de suivi</p>
              <div className="flex items-center justify-center gap-1">
                <p className="text-sm font-extrabold font-mono text-green-800 tracking-wider break-all">{createdOrderId}</p>
                <CopyButton value={createdOrderId} label="numéro de commande" size={16} className="text-green-800 hover:bg-green-100" />
              </div>
            </div>
            <div className="bg-emerald-600 text-white rounded-xl p-3 w-full max-w-xs">
              <p className="text-[10px] font-medium opacity-80">🔒 Code de livraison</p>
              <div className="flex items-center justify-center gap-1">
                <p className="text-2xl font-black font-mono tracking-[0.3em]">{createdDeliveryCode}</p>
                <CopyButton value={createdDeliveryCode} label="code de livraison" className="text-white hover:bg-white/20" />
              </div>
              <p className="text-xs opacity-90 mt-1">À donner au livreur à la réception.</p>
            </div>
            {createdOrder?.paymentMethod === 'ngpay' ? (
              <div className="w-full max-w-xs"><OnlinePaymentBox order={createdOrder} started /></div>
            ) : null}
            <p role="note" className="w-full max-w-xs rounded-xl border border-green-100 bg-white p-3 text-left text-sm text-gray-700">
              <strong className="text-gray-900">Retrouvez vos commandes à tout moment avec votre numéro.</strong>{' '}
              Connectez-vous avec « Code WhatsApp », sans mot de passe.
            </p>
            <button onClick={() => { setIsCartOpen(false); }} className="px-8 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold rounded-xl shadow-lg transition-all text-sm">Continuer mes achats</button>
          </div>
        )}
      </div>
    </div>
  );
}
