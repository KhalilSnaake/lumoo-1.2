import { useCart, type Product } from '@lumoo/core';
import { Flame, Plus, Tag } from 'lucide-react';
import { useRef, useState } from 'react';
import { useToast } from '../context/ToastContext';
import ProductModal from './ProductModal';
import ProductImage from './ProductImage';
import ProductPrice from './ProductPrice';
import QuantitySelector from './QuantitySelector';
import { Skeleton } from './Skeleton';
import { formatUnit, isAvailable, productLabels, productPath, productPricing } from '../utils/product';
import { cn } from '../utils/cn';

interface ProductCardProps {
  product: Product;
  /** Image prioritaire (premières cartes visibles) : pas de chargement différé. */
  priority?: boolean;
  className?: string;
}

/**
 * Teinte du fond de la photo, choisie par catégorie : la grille alterne des couleurs douces de la
 * charte (vert, citron vert, sable, framboise) au lieu d'une suite de cases blanches.
 */
const TINTS = [
  { tile: 'bg-tint-green', dot: 'bg-primary' },
  { tile: 'bg-tint-sand', dot: 'bg-[#B7791F]' },
  { tile: 'bg-tint-lime', dot: 'bg-brand-lime' },
  { tile: 'bg-tint-raspberry', dot: 'bg-brand-raspberry' },
];

function tintFor(product: Product) {
  const key = product.category_id ?? product.id;
  return TINTS[Math.abs(key) % TINTS.length];
}

/**
 * Carte produit : photo posée sur une teinte douce, catégorie, nom sur deux lignes, conditionnement
 * réel, prix. Le bouton « + » devient un sélecteur [−][n][+] dès que le produit est dans le panier.
 * Toute la carte ouvre la fiche produit ; les boutons de quantité n'ouvrent rien.
 */
export default function ProductCard({ product, priority = false, className }: ProductCardProps) {
  const { addToCart, updateQuantity, items } = useCart();
  const { showToast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const lastAdd = useRef(0);

  const quantity = items.find((item) => item.product.id === product.id)?.quantity ?? 0;
  const available = isAvailable(product);
  const { discountPercent } = productPricing(product);
  const unit = formatUnit(product.unit);
  const label = productLabels(product).find((l) => l.toLowerCase() !== 'promo');
  const tint = tintFor(product);

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Double clic : un seul ajout.
    const now = Date.now();
    if (now - lastAdd.current < 400) return;
    lastAdd.current = now;
    addToCart(product);
    showToast(`${product.name} ajouté au panier`);
  };

  return (
    <>
      <article
        className={cn(
          'group relative flex h-full flex-col overflow-hidden rounded-[20px] border bg-surface p-2 sm:p-2.5',
          // Survol (souris seulement) : la carte grandit et passe au-dessus de ses voisines, comme une fenêtre.
          'transition-[transform,box-shadow,border-color] duration-250 ease-out will-change-transform',
          'hover:z-20 hover:scale-[1.08] hover:border-primary/30 hover:shadow-[0_22px_48px_rgba(16,42,24,0.18)]',
          quantity > 0 ? 'border-primary/40 ring-1 ring-primary/15' : 'border-line',
          className,
        )}
      >
        {/* Photo sur une tuile teintée */}
        <div className={cn('relative aspect-[6/5] overflow-hidden rounded-[14px]', tint.tile)}>
          {!imgLoaded && <Skeleton className="absolute inset-0" />}
          <ProductImage
            src={product.image_url}
            thumbSrc={product.image_thumb_url}
            alt=""
            width={400}
            height={400}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            sizes="(max-width: 599px) 50vw, (max-width: 1023px) 33vw, (max-width: 1279px) 25vw, 20vw"
            fallbackSize="text-5xl"
            onLoad={() => setImgLoaded(true)}
            onFallback={() => setImgLoaded(true)}
            className={cn(
              // multiply : les fonds blancs des photos se fondent dans la teinte.
              'h-full w-full object-contain p-2.5 mix-blend-multiply sm:p-3.5',
              'transition-[transform,opacity] duration-300 ease-out group-hover:scale-[1.08]',
              imgLoaded ? 'opacity-100' : 'opacity-0',
            )}
          />

          <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1.5 sm:left-2.5 sm:top-2.5">
            {discountPercent !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-raspberry px-2.5 py-1 text-xs font-bold text-white">
                <Tag aria-hidden="true" className="h-3.5 w-3.5" /> −{discountPercent} %
              </span>
            )}
            {product.is_popular && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-lime px-2.5 py-1 text-xs font-bold text-ink">
                <Flame aria-hidden="true" className="h-3.5 w-3.5" /> Populaire
              </span>
            )}
            {!product.is_popular && label && (
              <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-primary">{label}</span>
            )}
          </div>

          {quantity > 0 && (
            <span
              key={quantity}
              aria-hidden="true"
              className="absolute right-2 top-2 flex h-7 min-w-7 animate-count-pop items-center justify-center rounded-full bg-primary px-2 text-sm font-bold tabular-nums text-white sm:right-2.5 sm:top-2.5"
            >
              {quantity}
            </span>
          )}

          {!available && (
            <div className="absolute inset-x-0 bottom-0 bg-white/90 py-1.5 text-center text-sm font-semibold text-ink-soft">
              Indisponible
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 px-1.5 pb-1 pt-2.5 sm:px-2 sm:pt-3">
          {unit && (
            <p className="flex items-center gap-1.5 truncate text-[0.6875rem] font-bold uppercase tracking-wider text-ink-soft sm:text-xs">
              <span aria-hidden="true" className={cn('h-1.5 w-1.5 shrink-0 rounded-full', tint.dot)} />
              {unit}
            </p>
          )}
          <h3 className="line-clamp-2 min-h-[2.5em] text-[0.9375rem] font-bold leading-[1.25] text-ink sm:text-[1.0625rem]">
            {/* Le titre porte le lien d'ouverture : toute la carte est cliquable, une seule fois au clavier.
                Vrai lien /produit/… : Google le suit, et Ctrl+clic ouvre la page dans un nouvel onglet. */}
            <a
              href={productPath(product)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                setShowModal(true);
              }}
              className="block cursor-pointer text-left transition-colors duration-200 after:absolute after:inset-0 after:content-[''] group-hover:text-primary focus-visible:outline-none focus-visible:after:rounded-[20px] focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {product.name}
            </a>
          </h3>

          <div className={cn('mt-auto flex gap-2 pt-1.5', quantity > 0 ? 'flex-col' : 'items-end justify-between')}>
            <ProductPrice product={product} />
            {/* z-10 : au-dessus du lien « carte entière ». */}
            {quantity > 0 ? (
              <QuantitySelector
                size="sm"
                value={quantity}
                min={0}
                trashAtOne
                productName={product.name}
                onChange={(next) => updateQuantity(product.id, next)}
                className="relative z-10 w-full justify-between"
              />
            ) : (
              <button
                type="button"
                onClick={handleAdd}
                disabled={!available}
                aria-label={available ? `Ajouter ${product.name} au panier` : `${product.name} indisponible`}
                className={cn(
                  'relative z-10 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full sm:h-12 sm:w-12',
                  'bg-primary text-white shadow-[0_6px_14px_rgba(23,77,39,0.25)] transition-[background-color,color,transform] duration-200',
                  'hover:rotate-90 hover:bg-brand-lime hover:text-ink active:scale-95',
                  'disabled:cursor-not-allowed disabled:bg-disabled disabled:text-ink-soft disabled:shadow-none disabled:hover:rotate-0',
                )}
              >
                <Plus aria-hidden="true" className="h-6 w-6" strokeWidth={2.5} />
              </button>
            )}
          </div>
        </div>
      </article>

      {showModal && <ProductModal product={product} onClose={() => setShowModal(false)} />}
    </>
  );
}
