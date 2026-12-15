import { useAuth, useCart } from '@lumoo/core';
import { ShoppingCart } from 'lucide-react';
import { formatPrice } from '../utils/product';

/**
 * Barre fixe en bas de l'écran (mobile et tablette) dès que le panier contient un article :
 * « Voir le panier · total ». Un espace de même hauteur est réservé en bas de page pour ne
 * jamais masquer de contenu. Tient compte de la barre système (safe-area).
 */
export default function MobileCartBar() {
  const { totalItems, totalPrice, setIsCartOpen, isCartOpen } = useCart();
  const { user, isLoggedIn } = useAuth();
  const isSimpleUser = !isLoggedIn || user?.role === 'client';

  if (!isSimpleUser || totalItems === 0) return null;

  return (
    <>
      {/* Réserve la place de la barre en bas de page. */}
      <div aria-hidden="true" className="h-[calc(80px+env(safe-area-inset-bottom))] lg:hidden" />
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/98 px-4 pt-3 shadow-[0_-4px_16px_rgba(16,42,24,0.06)] lg:hidden"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        hidden={isCartOpen}
      >
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="mx-auto flex min-h-[52px] w-full max-w-xl animate-slide-up cursor-pointer items-center gap-3 rounded-[14px] bg-primary px-4 text-white transition-colors duration-200 hover:bg-primary-hover active:scale-[0.99]"
        >
          <span className="relative">
            <ShoppingCart aria-hidden="true" className="h-6 w-6" />
            <span
              key={totalItems}
              className="absolute -right-2.5 -top-2 flex h-5 min-w-5 animate-count-pop items-center justify-center rounded-full bg-brand-lime px-1 text-[11px] font-bold tabular-nums text-ink"
            >
              {totalItems > 99 ? '99+' : totalItems}
            </span>
          </span>
          <span className="ml-2 text-base font-bold">Voir le panier</span>
          <span className="ml-auto text-base font-extrabold tabular-nums">{formatPrice(totalPrice)}</span>
          <span className="sr-only">
            , {totalItems} article{totalItems > 1 ? 's' : ''}
          </span>
        </button>
      </div>
    </>
  );
}
