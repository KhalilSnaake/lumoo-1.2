import type { Product } from '@lumoo/core';
import { cn } from '../utils/cn';
import { formatPrice, productPricing } from '../utils/product';

interface ProductPriceProps {
  product: Pick<Product, 'price' | 'promo_price'>;
  size?: 'card' | 'detail';
  className?: string;
}

/** Prix d'un produit : prix payé en vert forêt, ancien prix barré seulement si la promo est valide. */
export default function ProductPrice({ product, size = 'card', className }: ProductPriceProps) {
  const { current, original } = productPricing(product);
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span
        className={cn(
          'font-extrabold tabular-nums text-primary',
          size === 'card' ? 'text-[1rem] sm:text-[1.25rem]' : 'text-[1.5rem] sm:text-[1.75rem]',
        )}
      >
        {original !== null && <span className="sr-only">Prix promotionnel : </span>}
        {formatPrice(current)}
      </span>
      {original !== null && (
        <span className={cn('font-semibold tabular-nums text-ink-soft line-through', size === 'card' ? 'text-xs sm:text-sm' : 'text-base')}>
          <span className="sr-only">au lieu de </span>
          {formatPrice(original)}
        </span>
      )}
    </p>
  );
}
