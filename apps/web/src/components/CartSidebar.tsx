import { useCart, useOrders, useAuth, apiGetPaymentMethods, usePhoneVerification, errorMessage, isValidPhone } from '@lumoo/core';
import type { Order, PaymentMethod, PaymentMethodConfig } from '@lumoo/core';
import { getEffectiveProductPrice } from '@lumoo/core';
import { useState, useEffect, useRef, type JSX } from 'react';
import { ArrowLeft, Check, Info, ListChecks, Loader2, ShieldCheck, ShoppingBasket, ShoppingCart, Trash2, X } from 'lucide-react';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import OnlinePaymentBox, { goToPayment, openPaymentTab } from './OnlinePaymentBox';
import PhoneInput from './PhoneInput';
import PhoneVerificationBox from './PhoneVerificationBox';
import LocationPicker from './LocationPicker';
import DeliveryAddressPicker, { applyPickedAddress, DELIVERY_CITIES } from './DeliveryAddressPicker';
import ProductImage from './ProductImage';
import QuantitySelector from './QuantitySelector';
import CheckoutSteps from './CheckoutSteps';
import { scrollToProducts } from './SearchBar';
import { useModalDialog } from '../hooks/useModalDialog';
import CopyButton from './CopyButton';
import DeliveryChoiceSection, { DeliveryTotals, DistrictField } from './DeliveryChoiceSection';
import { apiGetDeliveryOptions, deliveryHint, formatDayMonth, isDeliveryError, useDeliveryChoice } from '@lumoo/core';
import type { DeliveryOptions } from '@lumoo/core';
import { formatPrice, formatUnit } from '../utils/product';

const closeBtn =
  'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:bg-cream';
const primaryBtn =
  'flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-disabled disabled:text-ink-soft';

export default function CartSidebar() {
  const { items, isCartOpen, setIsCartOpen, setIsCartBuilderOpen, updateQuantity, removeFromCart, totalPrice, totalItems } = useCart();
  const [showCheckout, setShowCheckout] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = () => { setIsCartOpen(false); setShowCheckout(false); };

  // Fenêtre modale : Échap ferme le panier à toutes les étapes, le focus reste dans le panier et
  // revient au bouton du panier à la fermeture. À l'ouverture, il va sur « Fermer ».
  const dialogRef = useModalDialog<HTMLDivElement>(isCartOpen, close, closeRef);

  // Livraison annoncée dans le panier (offre en cours, prix) : réglages de la console, à l'ouverture.
  const [deliveryOptions, setDeliveryOptions] = useState<DeliveryOptions | null>(null);
  const showDelivery = isCartOpen && items.length > 0;
  useEffect(() => {
    if (!showDelivery) return;
    const ctrl = new AbortController();
    apiGetDeliveryOptions(ctrl.signal)
      .then((o) => { if (!ctrl.signal.aborted) setDeliveryOptions(o); })
      .catch(() => undefined); // le panier reste utilisable : les frais s'affichent à l'étape suivante
    return () => ctrl.abort();
  }, [showDelivery]);
  const hint = deliveryHint(deliveryOptions, totalPrice);

  if (!isCartOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 z-50 animate-fade-in bg-ink/55" onClick={close} aria-hidden="true" />

      {/* Tiroir */}
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-sidebar-title"
        className="fixed right-0 top-0 z-50 flex h-full w-full flex-col bg-white shadow-drawer animate-slide-in motion-reduce:animate-none sm:w-[460px]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary">
              <ShoppingCart aria-hidden="true" className="h-5 w-5" />
            </span>
            <div>
              <h2 id="cart-sidebar-title" className="text-lg font-extrabold text-ink">Mon panier</h2>
              <p className="text-sm text-ink-soft">{totalItems} article{totalItems > 1 ? 's' : ''}</p>
            </div>
          </div>
          <button ref={closeRef} type="button" onClick={close} aria-label="Fermer le panier" className={closeBtn}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 items-center justify-center px-6">
            <div className="text-center">
              <span className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-cream text-primary">
                <ShoppingBasket aria-hidden="true" className="h-10 w-10" strokeWidth={1.5} />
              </span>
              <p className="text-lg font-bold text-ink">Votre panier est vide</p>
              <p className="mx-auto mt-1 max-w-xs text-[0.9375rem] text-ink-soft">
                Ajoutez des produits depuis le catalogue, ou composez votre panier à partir d'une liste.
              </p>
              <div className="mt-6 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => { close(); setTimeout(scrollToProducts, 50); }}
                  className={primaryBtn}
                >
                  Voir les produits
                </button>
                <button
                  type="button"
                  onClick={() => { setIsCartOpen(false); setIsCartBuilderOpen(true); }}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-primary px-5 text-base font-bold text-primary transition-colors duration-200 hover:bg-primary-soft"
                >
                  <ListChecks aria-hidden="true" className="h-5 w-5" />
                  Composer mon panier
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {items.map(item => {
                const unitPrice = getEffectiveProductPrice(item.product);
                const unit = formatUnit(item.product.unit);
                return (
                  <li key={item.product.id} className="flex gap-3 py-4">
                    <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-line bg-white">
                      <ProductImage src={item.product.image_url} thumbSrc={item.product.image_thumb_url} alt="" sizes="80px" width={64} height={64} fallbackSize="text-xl" className="h-full w-full object-contain p-1" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <h3 className="line-clamp-2 flex-1 text-[0.9375rem] font-bold leading-snug text-ink">{item.product.name}</h3>
                        <button
                          type="button"
                          aria-label={`Retirer ${item.product.name} du panier`}
                          onClick={() => removeFromCart(item.product.id)}
                          className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors duration-200 hover:bg-red-50 hover:text-error"
                        >
                          <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" />
                        </button>
                      </div>
                      <p className="text-sm text-ink-soft">
                        {unit ? `${unit} · ` : ''}{formatPrice(unitPrice)} l'unité
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <QuantitySelector
                          size="sm"
                          value={item.quantity}
                          min={1}
                          productName={item.product.name}
                          onChange={(q) => updateQuantity(item.product.id, q)}
                        />
                        <span className="text-base font-extrabold tabular-nums text-ink">{formatPrice(unitPrice * item.quantity)}</span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-3 border-t border-line bg-cream/60 px-5 pt-4" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
              <div className="flex justify-between text-[0.9375rem] text-ink-soft">
                <span>Sous-total ({totalItems} article{totalItems > 1 ? 's' : ''})</span>
                <span className="tabular-nums">{formatPrice(totalPrice)}</span>
              </div>
              <div className="flex items-start justify-between gap-4 text-[0.9375rem] text-ink-soft">
                <span>Livraison</span>
                <span className="text-right tabular-nums">
                  {!hint ? 'Calculée à l\'étape suivante'
                    : hint.kind === 'free' ? <strong className="text-primary">Offerte{hint.until ? ` jusqu'au ${formatDayMonth(hint.until)}` : ''}</strong>
                    : hint.kind === 'fee' ? formatPrice(hint.fee)
                    : `Selon le quartier${hint.from > 0 ? `, dès ${formatPrice(hint.from)}` : ''}`}
                </span>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-3">
                <span className="text-base font-bold text-ink">Total des articles</span>
                <span className="text-xl font-extrabold tabular-nums text-primary">{formatPrice(totalPrice)}</span>
              </div>
              <button type="button" onClick={() => setShowCheckout(true)} className={primaryBtn}>
                Commander · {formatPrice(totalPrice)}
              </button>
            </div>
          </>
        )}

        {showCheckout && (
          <CheckoutOverlay onBack={() => setShowCheckout(false)} onCloseAll={close} />
        )}
      </div>
    </>
  );
}

/**
 * Formulaire de commande en cours, gardé en mémoire pendant la visite : fermer puis rouvrir le panier
 * ne fait rien perdre (nom, téléphone, adresse choisie ou tapée, GPS, moyen de paiement).
 * Lié au compte : un autre compte connecté repart d'un formulaire vide. Rien n'est écrit sur le disque.
 */
interface CheckoutDraft {
  userId: string | null;
  name: string;
  phone: string;
  address: string;
  city: string;
  gps: { lat?: number; lng?: number };
  saveNewAddress: boolean;
  addressLabel: string;
  paymentMethod: PaymentMethod | '';
  paymentPhone: string;
  picked: string | 'new' | null;
}
let checkoutDraft: CheckoutDraft | null = null;

function CheckoutOverlay({ onBack, onCloseAll }: { onBack: () => void; onCloseAll: () => void }) {
  const { items, totalPrice, clearCart, setIsCartOpen } = useCart();
  const { createOrder } = useOrders();
  const { user, refreshUser } = useAuth();
  const [draft] = useState(() => (checkoutDraft && checkoutDraft.userId === (user?.id ?? null) ? checkoutDraft : null));
  const [step, setStep] = useState<'form' | 'payment' | 'success'>('form');
  const [name, setName] = useState(draft?.name ?? '');
  const [phone, setPhone] = useState(draft?.phone ?? '');
  const [address, setAddress] = useState(draft?.address ?? '');
  const [typedCity, setCity] = useState(draft?.city ?? '');
  const [gps, setGps] = useState<{lat?: number, lng?: number}>(draft?.gps ?? {});
  // Nouvelle adresse : l'ajouter au carnet du client (coché par défaut), avec un nom facultatif.
  const [saveNewAddress, setSaveNewAddress] = useState(draft?.saveNewAddress ?? true);
  const [addressLabel, setAddressLabel] = useState(draft?.addressLabel ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>(draft?.paymentMethod ?? '');
  const [paymentPhone, setPaymentPhone] = useState(draft?.paymentPhone ?? '');
  const [picked, setPicked] = useState<string | 'new' | null>(draft?.picked ?? null);
  const [createdOrderId, setCreatedOrderId] = useState('');
  const [createdDeliveryCode, setCreatedDeliveryCode] = useState('');
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [payError, setPayError] = useState('');
  const [pmConfig, setPmConfig] = useState<PaymentMethodConfig[]>([]);
  // Quartier, créneau et frais (réglés dans la console, onglet Livraison).
  const savedAddress = user?.addresses?.find(a => a.id === picked);
  const delivery = useDeliveryChoice(totalPrice, true, user?.id ?? null, savedAddress?.deliveryDistrictId ?? null);
  const city = delivery.districtCity ?? typedCity;

  // Pré-remplir nom + téléphone depuis le profil quand l'utilisateur est connecté
  // (l'adresse seulement au premier passage : un formulaire repris garde l'adresse du client).
  useEffect(() => {
    if (user) {
      setName(prev => prev || user.name || '');
      setPhone(prev => prev || user.phone || '');
      if (!draft) {
        setAddress(prev => prev || user.address || '');
        setCity(prev => prev || (DELIVERY_CITIES.includes(user.city ?? '') ? user.city! : ''));
      }
    }
  }, [user, draft]);

  // Formulaire gardé pour la prochaine ouverture du panier.
  useEffect(() => {
    checkoutDraft = {
      userId: user?.id ?? null, name, phone, address, city: typedCity, gps, saveNewAddress, addressLabel, paymentMethod, paymentPhone, picked,
    };
  }, [user?.id, name, phone, address, typedCity, gps, saveNewAddress, addressLabel, paymentMethod, paymentPhone, picked]);

  // Méthodes de paiement configurables (admin) ; n'affiche que les activées, repli si vide.
  useEffect(() => { apiGetPaymentMethods().then(setPmConfig); }, []);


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
  const canProceedToPayment = name && phone && address && city && phoneVerification.canOrder && delivery.ready;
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
        // Adresse enregistrée sans quartier : l'API y ajoute celui de la commande.
        saveAddress: saveNewAddress || !!savedAddress,
        addressLabel,
        ...delivery.orderFields,
      });
      delivery.setSlot(''); // créneau utilisé : la prochaine commande en choisira un nouveau
      if (saveNewAddress || savedAddress) refreshUser().catch(() => undefined);
      setCreatedOrderId(order.id);
      setCreatedDeliveryCode(order.deliveryCode);
      setCreatedOrder(order);
      clearCart();
      setStep('success');
      if (selectedType === 'online') goToPayment(order.id, payTab).catch(() => undefined);
    } catch (err) {
      payTab?.close();
      setPayError(errorMessage(err));
      // Créneau peut-être complet entre-temps : les places sont rechargées, et le client revient
      // au choix de livraison pour en prendre un autre.
      delivery.reload();
      if (isDeliveryError(err)) setStep('form');
    } finally {
      setIsSubmitting(false);
    }
  };

  const field = 'w-full rounded-[12px] border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-ink-soft focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10';
  const fieldLabel = 'mb-1.5 block text-sm font-semibold text-ink';

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-white">
      <div className="border-b border-line px-5 pb-4 pt-4">
        <div className="flex items-center gap-3">
          {step !== 'success' ? (
            <button
              type="button"
              onClick={step === 'payment' ? () => setStep('form') : onBack}
              aria-label={step === 'payment' ? 'Retour aux informations de livraison' : 'Retour au panier'}
              className={closeBtn}
            >
              <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            </button>
          ) : null}
          <h3 className="flex-1 text-lg font-extrabold text-ink">
            {step === 'form' ? 'Informations de livraison' : step === 'payment' ? 'Paiement' : 'Commande confirmée'}
          </h3>
          {/* Croix « Fermer » à chaque étape : un seul appui ferme le panier. */}
          <button type="button" onClick={onCloseAll} aria-label="Fermer le panier" className={closeBtn}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <CheckoutSteps
          className="mt-4"
          current={step === 'form' ? 'Livraison' : step === 'payment' ? 'Paiement' : 'Confirmation'}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5">
        {step === 'form' && (
          <div className="space-y-4">
            <div className="rounded-[16px] bg-cream p-4">
              <p className="mb-2 text-sm font-bold text-ink">Récapitulatif ({items.length} article{items.length > 1 ? 's' : ''})</p>
              <ul className="space-y-1">
                {items.map(item => (
                  <li key={item.product.id} className="flex justify-between gap-3 text-sm text-ink-soft">
                    <span className="min-w-0 truncate">{item.product.name} × {item.quantity}</span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">{formatPrice(getEffectiveProductPrice(item.product) * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              <DeliveryTotals subtotal={totalPrice} choice={delivery} className="mt-3 border-t border-line pt-3" />
            </div>

            <div>
              <label htmlFor="sidebar-checkout-name" className={fieldLabel}>Nom complet *</label>
              <input id="sidebar-checkout-name" autoComplete="name" required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ex. : Aminata Traoré" className={field} />
            </div>
            <div>
              <label htmlFor="sidebar-checkout-phone" className={fieldLabel}>Téléphone (WhatsApp) *</label>
              <PhoneInput id="sidebar-checkout-phone" value={phone} onChange={setPhone} required />
              <div className="mt-2"><PhoneVerificationBox verification={phoneVerification} phoneReady={phoneReady} inputId="sidebar-phone-code" /></div>
            </div>
            <DeliveryAddressPicker
                idPrefix="sidebar-checkout"
                addresses={user?.addresses ?? []}
                address={address}
                city={city}
                showCity={delivery.needsCity}
                districtField={<DistrictField idPrefix="sidebar-checkout" choice={delivery} />}
                onChange={p => applyPickedAddress(p, { address: setAddress, city: setCity, gps: setGps, district: delivery.setDistrictId })}
                save={saveNewAddress}
                onSaveChange={setSaveNewAddress}
                label={addressLabel}
                onLabelChange={setAddressLabel}
                initialSelected={draft?.picked ?? null}
                onSelectedChange={setPicked}
              />

            <DeliveryChoiceSection idPrefix="sidebar-checkout" choice={delivery} savedAddress={!!savedAddress} districtInAddress={!savedAddress} />

            <div className="pt-1">
              <p className={fieldLabel}>Localisation exacte (GPS)</p>
              <LocationPicker
                currentLat={gps.lat}
                currentLng={gps.lng}
                onLocationSelect={(lat, lng) => setGps({ lat, lng })}
              />
            </div>

            {payError ? <p role="alert" className="rounded-[12px] bg-red-50 p-3 text-sm font-semibold text-error">{payError}</p> : null}
            <button type="button" onClick={() => { setPayError(''); setStep('payment'); }} disabled={!canProceedToPayment} className={primaryBtn}>
              Continuer vers le paiement
            </button>
            {!canProceedToPayment && (
              <p className="text-center text-sm text-ink-soft">
                {name && phone && address && (city || !delivery.needsCity) && phoneVerification.canOrder && delivery.missing
                  ? delivery.missing
                  : 'Renseignez les champs marqués * pour continuer.'}
              </p>
            )}
          </div>
        )}

        {step === 'payment' && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[16px] bg-cream p-4">
              <Info aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
              <p className="text-[0.9375rem] text-ink">
                Total à payer : <strong className="tabular-nums">{formatPrice(delivery.amountDue)}</strong>
                {delivery.quote.fee > 0 ? <span className="text-ink-soft"> (dont livraison {formatPrice(delivery.quote.fee)})</span> : null}
              </p>
            </div>
            <fieldset>
              <legend className="mb-2 text-base font-bold text-ink">Choisissez votre mode de paiement</legend>
              <div className="space-y-2.5">
                {paymentMethods.map(method => {
                  const selected = paymentMethod === method.id;
                  return (
                    <button
                      key={method.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPaymentMethod(method.id as PaymentMethod)}
                      className={`flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-[14px] border-2 p-3.5 text-left transition-colors duration-200 ${selected ? 'border-primary bg-primary-soft' : 'border-line bg-white hover:border-primary/40'}`}
                    >
                      {method.icon}
                      <div className="flex-1">
                        <p className="text-[0.9375rem] font-bold text-ink">{method.name}</p>
                        {method.id === 'livraison' && <p className="text-sm text-ink-soft">Payez en espèces à la réception</p>}
                      </div>
                      {selected && <Check aria-hidden="true" className="h-5 w-5 text-primary" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {needsPaymentPhone && (
              <div>
                <label htmlFor="sidebar-payment-phone" className={fieldLabel}>Numéro de paiement *</label>
                <PhoneInput international={false} id="sidebar-payment-phone" value={paymentPhone} onChange={setPaymentPhone} required />
              </div>
            )}

            {payError ? <p role="alert" className="rounded-[12px] bg-red-50 p-3 text-sm font-semibold text-error">{payError}</p> : null}
            <button type="button" onClick={handlePayment} disabled={!canPay || isSubmitting} className={primaryBtn}>
              {isSubmitting
                ? <><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Traitement…</>
                : selectedType === 'cash' ? 'Confirmer la commande' : `Payer ${formatPrice(delivery.amountDue)}`}
            </button>
          </div>
        )}

        {step === 'success' && (
          <div className="flex flex-col items-center justify-center space-y-4 py-6 text-center">
            <div className="flex h-20 w-20 animate-bounce-in items-center justify-center rounded-full bg-primary-soft text-primary">
              <Check aria-hidden="true" className="h-10 w-10" strokeWidth={3} />
            </div>
            <h3 className="text-xl font-extrabold text-ink">Commande confirmée !</h3>
            <p className="max-w-xs text-[0.9375rem] text-ink-soft">Votre commande a été enregistrée.</p>
            <div className="w-full max-w-xs rounded-[16px] border border-line bg-cream p-3">
              <p className="text-sm font-semibold text-ink-soft">Numéro de commande et code de suivi</p>
              <div className="flex items-center justify-center gap-1">
                <p className="break-all font-mono text-sm font-extrabold tracking-wider text-ink">{createdOrderId}</p>
                <CopyButton value={createdOrderId} label="numéro de commande" size={16} className="text-primary hover:bg-white" />
              </div>
            </div>
            <div className="w-full max-w-xs rounded-[16px] bg-primary p-4 text-white">
              <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-white/85">
                <ShieldCheck aria-hidden="true" className="h-4 w-4" /> Code de livraison
              </p>
              <div className="flex items-center justify-center gap-1">
                <p className="font-mono text-2xl font-black tracking-[0.3em]">{createdDeliveryCode}</p>
                <CopyButton value={createdDeliveryCode} label="code de livraison" className="text-white hover:bg-white/20" />
              </div>
              <p className="mt-1 text-sm text-white/90">À donner au livreur à la réception.</p>
            </div>
            {createdOrder?.payOnline ? (
              <div className="w-full max-w-xs"><OnlinePaymentBox order={createdOrder} started /></div>
            ) : null}
            <p role="note" className="w-full max-w-xs rounded-[16px] border border-line bg-white p-3 text-left text-sm text-ink-soft">
              <strong className="text-ink">Retrouvez vos commandes à tout moment avec votre numéro.</strong>{' '}
              Connectez-vous avec « Code WhatsApp », sans mot de passe.
            </p>
            <button type="button" onClick={() => { setIsCartOpen(false); }} className={`${primaryBtn} max-w-xs`}>Continuer mes achats</button>
          </div>
        )}
      </div>
    </div>
  );
}
