import { Minus, Plus, Trash2 } from 'lucide-react';
import { cn } from '../utils/cn';
import { MAX_CART_QUANTITY } from '../utils/product';

interface QuantitySelectorProps {
  value: number;
  onChange: (next: number) => void;
  /** Nom du produit, pour les libellés lus par les lecteurs d'écran. */
  productName: string;
  /** Quantité minimale (1 dans la fiche produit ; 0 = retirer du panier depuis une carte). */
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
  /** Affiche une corbeille à la place du « − » quand on est à 1 (retrait du panier). */
  trashAtOne?: boolean;
  className?: string;
}

/**
 * Sélecteur [−] [n] [+]. Boutons de 44 px (cible tactile), libellés explicites, valeur annoncée
 * (aria-live) à chaque changement.
 */
export default function QuantitySelector({
  value,
  onChange,
  productName,
  min = 1,
  max = MAX_CART_QUANTITY,
  size = 'md',
  trashAtOne = false,
  className,
}: QuantitySelectorProps) {
  const atMin = value <= min;
  const atMax = value >= max;
  const showTrash = trashAtOne && value <= 1;
  const btn = cn(
    'flex shrink-0 items-center justify-center rounded-[12px] transition-colors duration-200 cursor-pointer',
    'disabled:cursor-not-allowed disabled:opacity-40 active:scale-95',
    size === 'sm' ? 'h-11 w-11' : 'h-12 w-12',
  );

  return (
    <div
      role="group"
      aria-label={`Quantité de ${productName}`}
      className={cn('inline-flex items-center rounded-[14px] bg-primary-soft p-0.5', className)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={atMin && !showTrash}
        aria-label={showTrash ? `Retirer ${productName} du panier` : `Diminuer la quantité de ${productName}`}
        className={cn(btn, showTrash ? 'text-error hover:bg-white' : 'text-primary hover:bg-white')}
      >
        {showTrash ? <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" /> : <Minus aria-hidden="true" className="h-5 w-5" />}
      </button>
      <span
        aria-live="polite"
        aria-atomic="true"
        className={cn('min-w-8 text-center font-extrabold tabular-nums text-ink', size === 'sm' ? 'text-base' : 'text-lg')}
      >
        <span className="sr-only">Quantité : </span>
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={atMax}
        aria-label={atMax ? `Quantité maximale atteinte pour ${productName}` : `Augmenter la quantité de ${productName}`}
        className={cn(btn, 'bg-primary text-white hover:bg-primary-hover')}
      >
        <Plus aria-hidden="true" className="h-5 w-5" />
      </button>
    </div>
  );
}
