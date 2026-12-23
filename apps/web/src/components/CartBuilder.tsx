import { useState, useEffect, useRef } from 'react';
import {
  useCart,
  useOrders,
  useAuth,
  useProducts,
  useCategories,
  apiGetPaymentMethods,
  usePhoneVerification,
  orderWhatsAppUrl,
} from '@lumoo/core';
import type { Order, PaymentMethod, PaymentMethodConfig, Product } from '@lumoo/core';
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, Info, ListChecks, Loader2, MapPin, Plus, Search,
  ShieldCheck, ShoppingBasket, ShoppingCart, Smartphone, Trash2, Truck, X, type LucideIcon,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { OrangeMoneyLogo, MoovMoneyLogo, WaveLogo, CashLogo, OnlinePayLogo } from './PaymentLogos';
import OnlinePaymentBox, { goToPayment, openPaymentTab } from './OnlinePaymentBox';
import ProductModal from './ProductModal';
import { getEffectiveProductPrice, hasPromoPrice, isValidPhone, errorMessage } from '@lumoo/core';
import PhoneInput from './PhoneInput';
import PhoneVerificationBox from './PhoneVerificationBox';
import LocationPicker from './LocationPicker';
import DeliveryAddressPicker, { applyPickedAddress, DELIVERY_CITIES } from './DeliveryAddressPicker';
import ProductImage from './ProductImage';
import { SkeletonGroup, ProductRowSkeleton, repeat } from './Skeleton';
import CopyButton from './CopyButton';
import DeliveryChoiceSection, { DeliveryTotals, DistrictField } from './DeliveryChoiceSection';
import { isDeliveryError, useDeliveryChoice } from '@lumoo/core';
import QuantitySelector from './QuantitySelector';
import CheckoutSteps, { type CheckoutStep } from './CheckoutSteps';
import { useModalDialog } from '../hooks/useModalDialog';
import { formatPrice, formatUnit, searchProducts } from '../utils/product';

type CategoryFilter = 'all' | number;
type BuilderStep = 'compose' | 'livraison' | 'paiement' | 'confirmation';

const STEP_LABELS: Record<BuilderStep, CheckoutStep> = {
  compose: 'Panier', livraison: 'Livraison', paiement: 'Paiement', confirmation: 'Confirmation',
};
const STEP_TITLES: Record<BuilderStep, string> = {
  compose: 'Composer mon panier', livraison: 'Informations de livraison', paiement: 'Paiement', confirmation: 'Commande confirmée',
};
const STEP_ICONS: Record<BuilderStep, LucideIcon> = {
  compose: ListChecks, livraison: Truck, paiement: CreditCard, confirmation: CheckCircle2,
};

// Mêmes styles que le panier latéral (CartSidebar).
const closeBtn =
  'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:bg-cream';
const primaryBtn =
  'flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-disabled disabled:text-ink-soft';
const field = 'w-full rounded-[12px] border border-line bg-white px-4 py-3 text-base text-ink placeholder:text-ink-soft focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10';
const fieldLabel = 'mb-1.5 block text-sm font-semibold text-ink';

export default function CartBuilder() {
  const {
    items, isCartBuilderOpen, setIsCartBuilderOpen,
    addToCart, updateQuantity, removeFromCart,
    clearCart, totalPrice, totalItems
  } = useCart();
  const { createOrder } = useOrders();
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [step, setStep] = useState<BuilderStep>('compose');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Checkout fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [typedCity, setCity] = useState('');
  const [gps, setGps] = useState<{lat?: number, lng?: number}>({});
  // Nouvelle adresse : l'ajouter au carnet du client (coché par défaut), avec un nom facultatif.
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [addressLabel, setAddressLabel] = useState('');
  // Adresse choisie (enregistrée ou « nouvelle ») : gardée quand on ferme puis rouvre le composeur,
  // sinon l'adresse par défaut serait réappliquée et écraserait le quartier choisi.
  const [picked, setPicked] = useState<string | 'new' | null>(null);
  const pickedOwnerRef = useRef(user?.id ?? null);
  useEffect(() => {
    if (pickedOwnerRef.current === (user?.id ?? null)) return;
    pickedOwnerRef.current = user?.id ?? null;
    setPicked(null);
  }, [user?.id]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | ''>('');
  const [paymentStarted, setPaymentStarted] = useState(false);
  const [paymentPhone, setPaymentPhone] = useState('');
  const [createdOrderId, setCreatedOrderId] = useState('');
  // Commande renvoyée par l'API (articles et total du serveur) : le panier est vidé juste après,
  // le message WhatsApp de confirmation se construit donc à partir d'elle.
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [pmConfig, setPmConfig] = useState<PaymentMethodConfig[]>([]);
  const [createdDeliveryCode, setCreatedDeliveryCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  // Quartier, créneau et frais (réglés dans la console, onglet Livraison), chargés à l'ouverture.
  const savedAddress = user?.addresses?.find(a => a.id === picked);
  const delivery = useDeliveryChoice(totalPrice, isCartBuilderOpen, user?.id ?? null, savedAddress?.deliveryDistrictId ?? null);
  const city = delivery.districtCity ?? typedCity;

  // Pré-remplir nom + téléphone depuis le profil quand l'utilisateur est connecté
  useEffect(() => {
    if (user) {
      setName(prev => prev || user.name || '');
      setPhone(prev => prev || user.phone || '');
      setAddress(prev => prev || user.address || '');
      setCity(prev => prev || (DELIVERY_CITIES.includes(user.city ?? '') ? user.city! : ''));
    }
  }, [user]);

  const { products, loading: productsLoading } = useProducts();
  const { categories } = useCategories();

  // Comptes par catégorie (par ID, depuis la base) - comme dans ProductGrid
  const categoryCounts = products.reduce<Record<number, number>>((acc, p) => {
    if (p.published === false) return acc;
    if (p.category_id == null) return acc;
    acc[p.category_id] = (acc[p.category_id] ?? 0) + 1;
    return acc;
  }, {});

  // Même recherche que la boutique (sans accents, tolérance légère aux fautes), puis catégorie
  // comparée par ID (plus fiable que le slug), comme dans ProductGrid.
  const filteredProducts = searchProducts(products.filter((p: Product) => p.published !== false), search)
    .filter((product) => filter === 'all' || product.category_id === filter);

  const getQty = (id: number) => items.find(i => i.product.id === id)?.quantity || 0;

  // Boutons = catégories venant de l’API (CategoryContext) - comme dans ProductGrid
  // On exclut les catégories qui n'ont aucun produit publié.
  const getCategoryFilterButtons = () => {
    const totalCount = Object.values(categoryCounts).reduce((a, b) => a + b, 0);
    const dynamicCategories = categories.filter((c) => (categoryCounts[c.id] ?? 0) > 0);

    const buttons: Array<{ key: CategoryFilter; label: string; count: number }> = [
      { key: 'all', label: 'Tous', count: totalCount },
      ...dynamicCategories.map((c) => {
        const label = c.name || c.slug || `Catégorie ${c.id}`;
        return { key: c.id, label, count: categoryCounts[c.id] ?? 0 };
      }),
    ];

    return buttons;
  };

  const handleClose = () => {
    setIsCartBuilderOpen(false);
    setTimeout(() => {
      setStep('compose');
      setFilter('all');
      setSearch('');
    }, 300);
  };

  const handleValidate = () => {
    if (items.length === 0) return;
    setStep('livraison');
  };

  // Sans compte : code WhatsApp obligatoire ; il connecte le client (commande rattachée à son compte).
  const phoneVerification = usePhoneVerification(phone, { name });
  const phoneReady = isValidPhone(phone);
  const contactReady = name && phone && address && (city || !delivery.needsCity) && phoneVerification.canOrder;
  const canProceedToPayment = contactReady && !!city && delivery.ready;

  const handlePayment = async () => {
    if (!paymentMethod) return;
    setIsSubmitting(true);
    // Paiement en ligne : l'onglet s'ouvre pendant le clic (sinon le navigateur le bloque),
    // puis reçoit la page NG Pay une fois la commande créée.
    const payTab = selectedMethod?.type === 'online' ? openPaymentTab() : null;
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
      // Adresse peut-être ajoutée au carnet : le compte est rechargé (sans bloquer la suite).
      if (saveNewAddress || savedAddress) refreshUser().catch(() => undefined);

      // Paiement en ligne (type 'link') : redirige vers la page de paiement hébergée
      // (dormant tant qu'aucune pay_url n'est définie en base).
      if (selectedMethod?.type === 'link' && selectedMethod.payUrl) {
        const sep = selectedMethod.payUrl.includes('?') ? '&' : '?';
        window.location.href = `${selectedMethod.payUrl}${sep}order=${encodeURIComponent(order.id)}&amount=${order.amountDue}&return=${encodeURIComponent(window.location.origin)}`;
        return;
      }

      // Notif admin "nouvelle commande" : gérée côté serveur (trigger Postgres AFTER INSERT orders).

      if (selectedMethod?.type === 'online') {
        setPaymentStarted(true);
        // Échec (réseau, NG Pay indisponible) : la confirmation garde le bouton « Payer ».
        goToPayment(order.id, payTab).catch((e) => showToast(errorMessage(e), 'error'));
      }

      setCreatedOrderId(order.id);
      setCreatedOrder(order);
      setCreatedDeliveryCode(order.deliveryCode);
      clearCart();
      setStep('confirmation');
    } catch (err: any) {
      payTab?.close();
      // Refus lié à la livraison (créneau complet entre-temps…) : retour au choix de livraison,
      // avec les places rechargées et le message près des champs.
      delivery.reload();
      if (isDeliveryError(err)) { setOrderError(errorMessage(err)); setStep('livraison'); }
      else showToast('Erreur : ' + errorMessage(err), 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinish = () => {
    setIsCartBuilderOpen(false);
    setTimeout(() => {
      setStep('compose');
      setName(''); setPhone(''); setAddress(''); setCity(''); setGps({});
      setSaveNewAddress(true); setAddressLabel('');
      setPaymentMethod(''); setPaymentPhone('');
      setCreatedOrderId('');
      setCreatedOrder(null);
      setPaymentStarted(false);
    }, 300);
  };

  // Fenêtre modale : Échap ferme (après la commande, comme « Retour à la boutique ») ; la fiche
  // produit ouverte par-dessus se ferme d'abord (elle est la fenêtre du dessus). Focus gardé dedans.
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useModalDialog<HTMLDivElement>(isCartBuilderOpen, () => {
    if (step === 'confirmation') handleFinish();
    else handleClose();
  }, closeRef);

  // Méthodes de paiement : config admin (n'affiche que les `enabled`), avec repli
  // sur la liste par défaut si l'API ne répond pas.
  useEffect(() => { apiGetPaymentMethods().then(setPmConfig); }, []);

  const PM_LOGOS = {
    orange_money: <OrangeMoneyLogo />,
    moov_money: <MoovMoneyLogo />,
    wave: <WaveLogo />,
    livraison: <CashLogo />,
    ngpay: <OnlinePayLogo />,
  };
  const PM_DEFAULT = [
    { id: 'orange_money' as PaymentMethod, label: 'Orange Money', description: 'Payez avec votre compte Orange Money', type: 'manual', payUrl: null },
    { id: 'moov_money' as PaymentMethod, label: 'Moov Money', description: 'Payez avec votre compte Moov Money', type: 'manual', payUrl: null },
    { id: 'wave' as PaymentMethod, label: 'Wave', description: 'Payez avec votre compte Wave', type: 'manual', payUrl: null },
    { id: 'livraison' as PaymentMethod, label: 'Paiement à la livraison', description: 'Payez en espèces à la réception', type: 'cash', payUrl: null },
  ];
  const paymentMethods = (pmConfig.length ? pmConfig.filter(m => m.enabled) : PM_DEFAULT).map(m => ({
    id: m.id,
    name: m.label,
    icon: PM_LOGOS[m.id],
    desc: m.description,
    type: m.type,
    payUrl: m.payUrl,
  }));
  const selectedMethod = paymentMethods.find(m => m.id === paymentMethod);
  const canPay = !!paymentMethod && (selectedMethod?.type !== 'manual' || !!paymentPhone);

  if (!isCartBuilderOpen) return null;

  const StepIcon = STEP_ICONS[step];

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-builder-title"
      className="fixed inset-0 z-50 flex flex-col bg-white"
    >
      {/* ===== EN-TÊTE ===== */}
      <div className="shrink-0 border-b border-line bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          {step !== 'compose' && step !== 'confirmation' ? (
            <button
              type="button"
              onClick={() => setStep(step === 'paiement' ? 'livraison' : 'compose')}
              aria-label={step === 'paiement' ? 'Retour aux informations de livraison' : 'Retour au panier'}
              className={closeBtn}
            >
              <ArrowLeft aria-hidden="true" className="h-5 w-5" />
            </button>
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <StepIcon aria-hidden="true" className="h-5 w-5" />
            </span>
          )}
          <h2 id="cart-builder-title" className="flex-1 text-lg font-extrabold text-ink">{STEP_TITLES[step]}</h2>
          {/* Croix de fermeture, à toutes les étapes. Après la commande, elle fait comme
              « Retour à la boutique » (le formulaire de la commande passée est vidé). */}
          <button
            ref={closeRef}
            type="button"
            onClick={step === 'confirmation' ? handleFinish : handleClose}
            aria-label="Fermer le composeur de panier"
            className={closeBtn}
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
        <CheckoutSteps current={STEP_LABELS[step]} className="mx-auto max-w-xl px-4 pb-3" />
      </div>

      {/* ===== CONTENU ===== */}
      <div className="flex-1 overflow-hidden">
        {/* ──── ÉTAPE : PANIER ──── */}
        {step === 'compose' && (
          <div className="flex h-full flex-col lg:flex-row">
            <div className="flex-1 overflow-y-auto">
              <div className="mx-auto max-w-4xl px-4 py-5 sm:px-6">
                <div className="mb-5 flex flex-col gap-3">
                  <div className="relative">
                    <label htmlFor="cart-builder-search" className="sr-only">Rechercher un produit</label>
                    <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
                    <input
                      id="cart-builder-search"
                      type="search"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      placeholder="Rechercher un produit"
                      autoComplete="off"
                      className={`${field} min-h-12 pl-11`}
                    />
                  </div>
                  <div role="group" aria-label="Catégories" className="flex flex-wrap gap-2">
                    {getCategoryFilterButtons().map(f => {
                      const active = filter === f.key;
                      return (
                        <button
                          key={String(f.key)}
                          type="button"
                          onClick={() => setFilter(f.key)}
                          aria-pressed={active}
                          className={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-[0.9375rem] font-semibold transition-colors duration-200 active:scale-95 ${active ? 'border-primary bg-primary text-white' : 'border-line bg-cream text-ink hover:border-primary/40'}`}
                        >
                          {f.label}
                          <span className={`text-sm tabular-nums ${active ? 'text-white/85' : 'text-ink-soft'}`}>{f.count}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {productsLoading && products.length === 0 && (
                  <SkeletonGroup label="Chargement des produits…" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {repeat(9, (i) => <ProductRowSkeleton key={i} />)}
                  </SkeletonGroup>
                )}
                {!productsLoading && search.trim() && filteredProducts.length === 0 && (
                  <p role="status" className="rounded-[16px] bg-cream p-4 text-center text-[0.9375rem] text-ink">
                    Aucun produit ne correspond à « {search.trim()} ».
                  </p>
                )}
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredProducts.map(product => {
                    const qty = getQty(product.id);
                    const unit = formatUnit(product.unit);
                    return (
                      <li
                        key={product.id}
                        className={`flex flex-col gap-2 rounded-[16px] border-2 p-3 transition-colors duration-200 ${qty > 0 ? 'border-primary bg-primary-soft/40' : 'border-line bg-white hover:border-primary/30'}`}
                      >
                        {/* Photo et nom (sur 2 lignes, sans couper « Nursie 1 » / « Nursie 2 ») : ouvre la fiche. */}
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          aria-label={`Voir la fiche de ${product.name}`}
                          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[12px] text-left"
                        >
                          <span className="h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border border-line bg-white">
                            <ProductImage src={product.image_url} thumbSrc={product.image_thumb_url} alt="" sizes="64px" width={56} height={56} fallbackSize="text-lg" className="h-full w-full object-contain p-0.5" />
                          </span>
                          <span title={product.name} className="line-clamp-2 min-w-0 flex-1 text-[0.9375rem] font-bold leading-snug text-ink">{product.name}</span>
                        </button>
                        {/* Prix et quantité sur leur propre ligne : rien ne cache le nom ni le prix. */}
                        <div className="flex items-center justify-between gap-2">
                          <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 text-sm">
                            {hasPromoPrice(product) && <span className="text-ink-soft line-through">{formatPrice(product.price)}</span>}
                            <span className="font-extrabold tabular-nums text-primary">{formatPrice(getEffectiveProductPrice(product))}</span>
                            {unit && <span className="text-ink-soft">/ {unit}</span>}
                          </p>
                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => addToCart(product)}
                              aria-label={`Ajouter ${product.name} au panier`}
                              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[12px] bg-primary text-white transition-colors duration-200 hover:bg-primary-hover active:scale-95"
                            >
                              <Plus aria-hidden="true" className="h-5 w-5" />
                            </button>
                          ) : (
                            <QuantitySelector
                              size="sm"
                              value={qty}
                              min={1}
                              trashAtOne
                              productName={product.name}
                              onChange={(q) => updateQuantity(product.id, q)}
                              className="shrink-0"
                            />
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {selectedProduct && (
                  <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
                )}
                <div className="h-24 lg:h-6" />
              </div>
            </div>

            {/* Panier (ordinateur) */}
            <aside aria-labelledby="cart-builder-basket" className="hidden w-[380px] shrink-0 flex-col border-l border-line bg-cream/60 lg:flex">
              <div className="flex items-center gap-2 border-b border-line p-4">
                <ShoppingCart aria-hidden="true" className="h-5 w-5 text-primary" />
                <h3 id="cart-builder-basket" className="text-base font-extrabold text-ink">Mon panier</h3>
                {totalItems > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold tabular-nums text-white">{totalItems}</span>}
              </div>
              {items.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
                  <ShoppingBasket aria-hidden="true" className="h-10 w-10 text-primary" strokeWidth={1.5} />
                  <p className="text-[0.9375rem] text-ink-soft">Votre panier est vide. Ajoutez des produits avec le bouton +.</p>
                </div>
              ) : (
                <>
                  <ul className="flex-1 space-y-2 overflow-y-auto p-4">
                    {items.map(item => (
                      <li key={item.product.id} className="flex items-center gap-2 rounded-[12px] border border-line bg-white p-2">
                        <ProductImage src={item.product.image_url} thumbSrc={item.product.image_thumb_url} alt="" sizes="40px" width={40} height={40} fallbackSize="text-base" className="h-10 w-10 shrink-0 rounded-[10px] object-contain" />
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{item.product.name}</p>
                          <p className="text-sm tabular-nums text-ink-soft">{formatPrice(getEffectiveProductPrice(item.product))} × {item.quantity}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id)}
                          aria-label={`Retirer ${item.product.name} du panier`}
                          className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-soft transition-colors duration-200 hover:bg-red-50 hover:text-error"
                        >
                          <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="space-y-3 border-t border-line bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-ink">Total des articles</span>
                      <span className="text-xl font-extrabold tabular-nums text-primary">{formatPrice(totalPrice)}</span>
                    </div>
                    <button type="button" onClick={handleValidate} className={primaryBtn}>
                      Valider le panier <ArrowRight aria-hidden="true" className="h-5 w-5" />
                    </button>
                  </div>
                </>
              )}
            </aside>
          </div>
        )}

        {/* ──── ÉTAPE : LIVRAISON ──── */}
        {step === 'livraison' && (
          <div className="h-full overflow-y-auto">
            <div className="mx-auto max-w-xl space-y-4 px-4 py-5 sm:px-6">
              <div className="rounded-[16px] bg-cream p-4">
                <DeliveryTotals subtotal={totalPrice} choice={delivery} />
              </div>
              <h3 className="flex items-center gap-2 text-base font-extrabold text-ink">
                <MapPin aria-hidden="true" className="h-5 w-5 text-primary" /> Informations de livraison
              </h3>
              <div>
                <label htmlFor="checkout-name" className={fieldLabel}>Nom complet *</label>
                <input id="checkout-name" type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ex. : Awa Traoré" autoComplete="name" required className={field} />
              </div>
              <div>
                <label htmlFor="checkout-phone" className={fieldLabel}>Téléphone (WhatsApp) *</label>
                <PhoneInput id="checkout-phone" value={phone} onChange={setPhone} required />
                <div className="mt-2"><PhoneVerificationBox verification={phoneVerification} phoneReady={phoneReady} inputId="checkout-phone-code" /></div>
              </div>
              <DeliveryAddressPicker
                idPrefix="checkout"
                addresses={user?.addresses ?? []}
                address={address}
                city={city}
                showCity={delivery.needsCity}
                districtField={<DistrictField idPrefix="checkout" choice={delivery} />}
                onChange={p => applyPickedAddress(p, { address: setAddress, city: setCity, gps: setGps, district: delivery.setDistrictId })}
                save={saveNewAddress}
                onSaveChange={setSaveNewAddress}
                label={addressLabel}
                onLabelChange={setAddressLabel}
                initialSelected={picked}
                onSelectedChange={setPicked}
              />

              <DeliveryChoiceSection idPrefix="checkout" choice={delivery} savedAddress={!!savedAddress} districtInAddress={!savedAddress} />

              <div className="pt-1">
                <p className={fieldLabel}>Localisation exacte (GPS)</p>
                <LocationPicker
                  currentLat={gps.lat}
                  currentLng={gps.lng}
                  onLocationSelect={(lat, lng) => setGps({ lat, lng })}
                />
              </div>

              {orderError ? <p role="alert" className="rounded-[12px] bg-red-50 p-3 text-sm font-semibold text-error">{orderError}</p> : null}
              <button type="button" onClick={() => { setOrderError(''); setStep('paiement'); }} disabled={!canProceedToPayment} className={primaryBtn}>
                Continuer vers le paiement
              </button>
              {!canProceedToPayment && (
                <p className="text-center text-sm text-ink-soft">
                  {contactReady && delivery.missing ? delivery.missing : 'Renseignez les champs marqués * pour continuer.'}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ──── ÉTAPE : PAIEMENT ──── */}
        {step === 'paiement' && (
          <div className="h-full overflow-y-auto">
            <div className="mx-auto max-w-xl space-y-4 px-4 py-5 sm:px-6">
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
                          {method.desc ? <p className="text-sm text-ink-soft">{method.desc}</p> : null}
                        </div>
                        {selected && <Check aria-hidden="true" className="h-5 w-5 text-primary" strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {selectedMethod?.type === 'manual' && (
                <div>
                  <label htmlFor="checkout-payment-phone" className={fieldLabel}>Numéro de paiement *</label>
                  <PhoneInput international={false} id="checkout-payment-phone" value={paymentPhone} onChange={setPaymentPhone} required />
                </div>
              )}
              <button type="button" onClick={handlePayment} disabled={!canPay || isSubmitting} className={primaryBtn}>
                {isSubmitting
                  ? <><Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" /> Traitement…</>
                  : selectedMethod?.type === 'cash' ? 'Confirmer la commande' : `Payer ${formatPrice(delivery.amountDue)}`}
              </button>
            </div>
          </div>
        )}

        {/* ──── ÉTAPE : CONFIRMATION ──── */}
        {step === 'confirmation' && (
          <div className="h-full overflow-y-auto">
            <div className="mx-auto flex max-w-md flex-col items-center space-y-4 px-4 py-8 text-center">
              <div className="flex h-20 w-20 animate-bounce-in items-center justify-center rounded-full bg-primary-soft text-primary motion-reduce:animate-none">
                <Check aria-hidden="true" className="h-10 w-10" strokeWidth={3} />
              </div>
              <h3 className="text-xl font-extrabold text-ink">Commande confirmée !</h3>
              <p className="text-[0.9375rem] text-ink-soft">Votre commande a été enregistrée.</p>
              <div className="w-full rounded-[16px] border border-line bg-cream p-3">
                <p className="text-sm font-semibold text-ink-soft">Numéro de commande et code de suivi</p>
                <div className="flex items-center justify-center gap-1">
                  <p className="break-all font-mono text-base font-extrabold tracking-wider text-ink">{createdOrderId}</p>
                  <CopyButton value={createdOrderId} label="numéro de commande" className="text-primary hover:bg-white" />
                </div>
              </div>
              <div className="w-full rounded-[16px] bg-primary p-4 text-white">
                <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-white/85">
                  <ShieldCheck aria-hidden="true" className="h-4 w-4" /> Code de livraison
                </p>
                <div className="flex items-center justify-center gap-1">
                  <p className="font-mono text-2xl font-black tracking-[0.3em]">{createdDeliveryCode}</p>
                  <CopyButton value={createdDeliveryCode} label="code de livraison" size={20} className="text-white hover:bg-white/20" />
                </div>
                <p className="mt-1 text-sm text-white/90">Gardez ce code : vous le donnez au livreur à la réception.</p>
              </div>

              {createdOrder?.payOnline ? (
                <div className="w-full"><OnlinePaymentBox order={createdOrder} started={paymentStarted} /></div>
              ) : null}

              <p role="note" className="flex w-full items-start gap-2 rounded-[16px] border border-line bg-white p-3 text-left text-sm text-ink-soft">
                <Smartphone aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span>
                  <strong className="text-ink">Retrouvez vos commandes à tout moment avec votre numéro.</strong>{' '}
                  Connectez-vous avec « Code WhatsApp » : pas besoin de mot de passe.
                </span>
              </p>

              <div className="w-full space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    // Articles et total de la commande enregistrée (le panier est déjà vidé).
                    if (createdOrder) window.open(orderWhatsAppUrl(createdOrder), '_blank', 'noopener');
                  }}
                  disabled={!createdOrder}
                  className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[#25D366] px-5 text-base font-extrabold text-ink transition-[filter] duration-200 hover:brightness-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                  Confirmer par WhatsApp
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-[14px] border border-line bg-white px-5 text-base font-bold text-ink transition-colors duration-200 hover:bg-cream"
                >
                  Retour à la boutique
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Barre du bas (mobile) */}
      {step === 'compose' && items.length > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-line bg-white px-4 pt-3 shadow-soft lg:hidden" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <div>
            <p className="text-sm text-ink-soft">{totalItems} article{totalItems > 1 ? 's' : ''}</p>
            <p className="text-lg font-extrabold tabular-nums text-primary">{formatPrice(totalPrice)}</p>
          </div>
          <button
            type="button"
            onClick={handleValidate}
            className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-[14px] bg-primary px-6 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.98]"
          >
            Suivant <ArrowRight aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
