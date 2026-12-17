import { useCart, useProducts, type Product } from '@lumoo/core';
import { KeyRound, MapPin, PackageSearch, ShoppingBag, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useModalDialog } from '../hooks/useModalDialog';
import ProductImage from './ProductImage';
import ProductPrice from './ProductPrice';
import QuantitySelector from './QuantitySelector';
import {
  categoryName,
  formatPrice,
  formatUnit,
  isAvailable,
  MAX_CART_QUANTITY,
  productLabels,
  productIdFromPath,
  productPath,
  productPricing,
  sanitizeDescription,
} from '../utils/product';
import { cn } from '../utils/cn';

interface ProductModalProps {
  product: Product;
  onClose: () => void;
}

/** Bloque le défilement de la page derrière la fenêtre, sans perdre la position. */
function useScrollLock() {
  useEffect(() => {
    const { body, documentElement } = document;
    const prevOverflow = body.style.overflow;
    const prevPadding = body.style.paddingRight;
    const scrollbar = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPadding;
    };
  }, []);
}

/** Marque l'entrée d'historique ajoutée par la fiche (le bouton « retour » la referme). */
const HISTORY_MARK = 'lumooProduct';

/**
 * Adresse de la fiche dans la barre du navigateur (/produit/…) : partageable sur WhatsApp, et le
 * bouton « retour » du téléphone ferme la fiche au lieu de quitter le site. Renvoie la fonction de
 * fermeture à utiliser partout dans la fiche.
 */
function useProductUrl(current: Product, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Ouverture (ou produit similaire affiché) : adresse du produit. Une seule entrée d'historique.
  useEffect(() => {
    const path = productPath(current);
    if (window.history.state?.[HISTORY_MARK]) {
      if (window.location.pathname !== path) window.history.replaceState({ [HISTORY_MARK]: true }, '', path);
    } else if (window.location.pathname !== path) {
      window.history.pushState({ [HISTORY_MARK]: true }, '', path);
    }
  }, [current]);

  // Titre de l'onglet le temps de la fiche.
  useEffect(() => {
    const previous = document.title;
    document.title = `${current.name} – Lumoo`;
    return () => {
      document.title = previous;
    };
  }, [current.name]);

  // « Retour » du navigateur ou du téléphone : la fiche se ferme.
  useEffect(() => {
    const onPop = () => {
      if (productIdFromPath(window.location.pathname) === null) onCloseRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  return useCallback(() => {
    if (window.history.state?.[HISTORY_MARK]) {
      // On revient à l'adresse d'avant ; « popstate » ferme la fiche.
      window.history.back();
    } else {
      // Fiche ouverte directement par un lien /produit/… : retour à l'accueil sans quitter le site.
      if (productIdFromPath(window.location.pathname) !== null) window.history.replaceState(null, '', '/');
      onCloseRef.current();
    }
  }, []);
}

/**
 * Fiche produit en fenêtre : photo (zoom au clic) à gauche, informations à droite sur ordinateur ;
 * l'une sous l'autre sur mobile. Échap ferme, le focus revient sur la carte d'origine.
 */
export default function ProductModal({ product, onClose: closeModal }: ProductModalProps) {
  const { addToCart, updateQuantity, items } = useCart();
  const { products } = useProducts();
  const { showToast } = useToast();
  const [current, setCurrent] = useState(product);
  const onClose = useProductUrl(current, closeModal);
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dialogRef = useModalDialog<HTMLDivElement>(true, onClose, closeRef);
  useScrollLock();

  const inCart = items.find((i) => i.product.id === current.id)?.quantity ?? 0;
  const available = isAvailable(current);
  const { current: unitPrice, discountPercent } = productPricing(current);
  const unit = formatUnit(current.unit);
  const labels = productLabels(current).filter((l) => l.toLowerCase() !== 'promo');
  const description = useMemo(() => sanitizeDescription(current.description), [current.description]);
  const room = Math.max(0, MAX_CART_QUANTITY - inCart);

  const similar = useMemo(
    () =>
      products
        .filter((p) => p.id !== current.id && p.published !== false && p.category_id != null && p.category_id === current.category_id)
        .slice(0, 4),
    [products, current],
  );

  const show = (next: Product) => {
    setCurrent(next);
    setQty(1);
    setZoom(null);
    scrollRef.current?.scrollTo({ top: 0 });
  };

  const handleAdd = () => {
    const amount = Math.min(qty, room);
    if (amount <= 0 || !available) return;
    if (inCart === 0) addToCart(current);
    updateQuantity(current.id, inCart + amount);
    showToast(`${amount} × ${current.name} ajouté${amount > 1 ? 's' : ''} au panier`);
    onClose();
  };

  const toggleZoom = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (zoom) return setZoom(null);
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX ? ((e.clientX - r.left) / r.width) * 100 : 50;
    const y = e.clientY ? ((e.clientY - r.top) / r.height) * 100 : 50;
    setZoom({ x, y });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade-in bg-ink/55" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-[1040px] animate-slide-up flex-col overflow-hidden rounded-t-[24px] bg-surface shadow-lift sm:rounded-[24px]"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fermer la fiche produit"
          className="absolute right-3 top-3 z-20 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:bg-cream"
        >
          <X aria-hidden="true" className="h-5 w-5" />
        </button>

        <div ref={scrollRef} className="overflow-y-auto overscroll-contain">
          <div className="grid md:grid-cols-2">
            {/* Galerie */}
            <div className="relative self-start border-b border-line bg-white md:sticky md:top-0 md:border-b-0 md:border-r">
              <button
                type="button"
                onClick={toggleZoom}
                onMouseMove={(e) => {
                  if (!zoom) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
                }}
                aria-label={zoom ? 'Réduire la photo' : `Agrandir la photo de ${current.name}`}
                className={cn(
                  'relative block aspect-square max-h-[42dvh] w-full overflow-hidden md:max-h-none',
                  zoom ? 'cursor-zoom-out' : 'cursor-zoom-in',
                )}
              >
                <ProductImage
                  key={current.id}
                  src={current.image_url}
                  alt={current.name}
                  loading="eager"
                  width={1200}
                  height={1200}
                  fallbackSize="text-7xl"
                  className="h-full w-full object-contain p-6 transition-transform duration-200 ease-out sm:p-10"
                  style={zoom ? { transform: 'scale(2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
                />
                <span className="pointer-events-none absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/95 text-primary">
                  {zoom ? <ZoomOut aria-hidden="true" className="h-5 w-5" /> : <ZoomIn aria-hidden="true" className="h-5 w-5" />}
                </span>
              </button>
              {discountPercent !== null && (
                <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-brand-raspberry px-3 py-1 text-sm font-bold text-white">
                  Promo −{discountPercent} %
                </span>
              )}
            </div>

            {/* Informations */}
            <div className="flex flex-col gap-5 p-5 sm:p-8">
              <div className="pr-12">
                {categoryName(current) && (
                  <p className="mb-1 text-sm font-semibold uppercase tracking-wide text-ink-soft">{categoryName(current)}</p>
                )}
                <h2 id="product-modal-title" className="text-h3 font-extrabold text-ink">
                  {current.name}
                </h2>
                {unit && <p className="mt-1 text-base text-ink-soft">Conditionnement : {unit}</p>}
              </div>

              <ProductPrice product={current} size="detail" />

              {labels.length > 0 && (
                <ul className="flex flex-wrap gap-2" aria-label="Caractéristiques">
                  {labels.map((l) => (
                    <li key={l} className="rounded-full bg-cream px-3 py-1 text-sm font-semibold text-primary">
                      {l}
                    </li>
                  ))}
                </ul>
              )}

              {description && (
                <div
                  className="product-rich-text text-base leading-relaxed text-ink-soft"
                  // HTML nettoyé par sanitizeDescription : balises de mise en forme seulement, sans attribut.
                  dangerouslySetInnerHTML={{ __html: description }}
                />
              )}

              <div className="space-y-3 rounded-[16px] bg-cream p-4">
                {inCart > 0 && (
                  <p className="flex items-center gap-2 text-sm font-semibold text-primary">
                    <ShoppingBag aria-hidden="true" className="h-4 w-4" />
                    Déjà {inCart} dans votre panier
                  </p>
                )}
                {available ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <QuantitySelector value={qty} onChange={setQty} productName={current.name} min={1} max={Math.max(1, room)} />
                      <p className="text-right">
                        <span className="block text-sm text-ink-soft">Total</span>
                        <span className="text-xl font-extrabold tabular-nums text-ink" aria-live="polite">
                          {formatPrice(unitPrice * qty)}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAdd}
                      disabled={room === 0}
                      className="flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-primary px-5 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-disabled disabled:text-ink-soft"
                    >
                      <ShoppingBag aria-hidden="true" className="h-5 w-5" />
                      {room === 0 ? 'Quantité maximale atteinte' : 'Ajouter au panier'}
                    </button>
                  </>
                ) : (
                  <p className="text-base font-semibold text-ink-soft">Ce produit est momentanément indisponible.</p>
                )}
              </div>

              <ul className="space-y-2.5 text-sm text-ink-soft">
                <li className="flex gap-3">
                  <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                  Livraison à l'adresse de votre choix, indiquée lors de la commande.
                </li>
                <li className="flex gap-3">
                  <KeyRound aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                  Un code de livraison vous est remis : vous le donnez au livreur à la réception.
                </li>
                <li className="flex gap-3">
                  <PackageSearch aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
                  Suivi de la commande avec son numéro, depuis « Suivre ma commande ».
                </li>
              </ul>
            </div>
          </div>

          {similar.length > 0 && (
            <section aria-labelledby="similar-title" className="border-t border-line bg-cream/60 p-5 sm:p-8">
              <h3 id="similar-title" className="mb-4 text-lg font-extrabold text-ink">
                Dans la même catégorie
              </h3>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {similar.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => show(p)}
                      className="flex h-full w-full cursor-pointer flex-col gap-2 rounded-[16px] border border-line bg-white p-3 text-left transition-shadow duration-200 hover:shadow-soft"
                    >
                      <ProductImage
                        src={p.image_url}
                        thumbSrc={p.image_thumb_url}
                        alt=""
                        sizes="160px"
                        width={160}
                        height={160}
                        className="aspect-square w-full object-contain"
                      />
                      <span className="line-clamp-2 text-sm font-bold text-ink">{p.name}</span>
                      <span className="mt-auto text-sm font-extrabold text-primary">{formatPrice(productPricing(p).current)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
