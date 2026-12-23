import { useProducts, useSearch, type Product } from '@lumoo/core';
import { ArrowRight, Loader2, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import ProductImage from './ProductImage';
import ProductModal from './ProductModal';
import { formatPrice, productPricing, searchProducts } from '../utils/product';
import { cn } from '../utils/cn';

const MAX_SUGGESTIONS = 6;

/** Fait défiler jusqu'au catalogue (l'ancre tient compte de l'en-tête collant). */
export function scrollToProducts() {
  document.getElementById('produits')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * Recherche unique du site (état partagé SearchContext : la grille se filtre en direct).
 * Suggestions au clavier (↑ ↓ Entrée), Échap ferme la liste, bouton pour effacer.
 * Le catalogue est déjà chargé dans le navigateur : pas d'appel réseau à chaque lettre.
 */
export default function SearchBar({ className, inputClassName }: { className?: string; inputClassName?: string }) {
  const { products, loading } = useProducts();
  const { search, setSearch, setSelectedCategory } = useSearch();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [picked, setPicked] = useState<Product | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const query = search.trim();
  const matches = useMemo(
    () => (query ? searchProducts(products.filter((p) => p.published !== false), query) : []),
    [products, query],
  );
  const suggestions = matches.slice(0, MAX_SUGGESTIONS);
  const showList = open && query.length > 0;
  // Options : les suggestions, puis « voir tous les résultats ».
  const optionCount = suggestions.length + (matches.length > 0 ? 1 : 0);

  useEffect(() => setActive(-1), [query]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const showAll = () => {
    setOpen(false);
    setSelectedCategory('all');
    inputRef.current?.blur();
    scrollToProducts();
  };

  const pick = (product: Product) => {
    setOpen(false);
    setPicked(product);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && optionCount > 0) {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % optionCount);
    } else if (e.key === 'ArrowUp' && optionCount > 0) {
      e.preventDefault();
      setActive((i) => (i <= 0 ? optionCount - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0 && active < suggestions.length) pick(suggestions[active]);
      else if (query) showAll();
    } else if (e.key === 'Escape') {
      // Liste ouverte : Échap la ferme sans effacer le texte (Chrome vide sinon le champ).
      if (showList) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    }
  };

  const optionId = (i: number) => `${listId}-opt-${i}`;

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      <form role="search" onSubmit={(e) => e.preventDefault()}>
        <label htmlFor={`${listId}-input`} className="sr-only">
          Rechercher un produit
        </label>
        <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
        <input
          ref={inputRef}
          id={`${listId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? optionId(active) : undefined}
          autoComplete="off"
          enterKeyHint="search"
          placeholder="Rechercher un produit"
          value={search}
          onChange={(e) => {
            const value = e.target.value;
            if (!search.trim() && value.trim()) setSelectedCategory('all');
            setSearch(value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className={cn(
            'h-12 w-full rounded-[12px] border border-line bg-white pl-12 pr-12 text-base text-ink placeholder:text-ink-soft',
            'transition-[border-color,box-shadow] duration-200 hover:border-primary/40',
            'focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/10',
            inputClassName,
          )}
        />
        {search && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              inputRef.current?.focus();
            }}
            aria-label="Effacer la recherche"
            className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[10px] text-ink-soft transition-colors duration-200 hover:bg-cream hover:text-ink"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
      </form>

      {showList && (
        <div
          id={listId}
          role="listbox"
          aria-label="Suggestions de produits"
          className="absolute inset-x-0 top-[calc(100%+8px)] z-50 max-h-[min(70vh,480px)] animate-fade-in overflow-y-auto rounded-[16px] border border-line bg-white p-2 shadow-lift"
        >
          {loading && products.length === 0 ? (
            <p className="flex items-center gap-2 px-3 py-4 text-[0.9375rem] text-ink-soft">
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> Chargement du catalogue…
            </p>
          ) : matches.length === 0 ? (
            <p className="px-3 py-4 text-[0.9375rem] text-ink-soft">
              Aucun produit pour <strong className="text-ink">« {query} »</strong>. Essayez un autre mot.
            </p>
          ) : (
            <>
              {suggestions.map((p, i) => (
                <div
                  key={p.id}
                  id={optionId(i)}
                  role="option"
                  aria-selected={active === i}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(p)}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    'flex min-h-14 cursor-pointer items-center gap-3 rounded-[12px] px-2 py-1.5',
                    active === i ? 'bg-primary-soft' : 'hover:bg-cream',
                  )}
                >
                  <ProductImage
                    src={p.image_url}
                    thumbSrc={p.image_thumb_url}
                    alt=""
                    sizes="48px"
                    width={48}
                    height={48}
                    fallbackSize="text-base"
                    className="h-12 w-12 shrink-0 rounded-[10px] border border-line bg-white object-contain p-1"
                  />
                  <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold text-ink">{p.name}</span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-primary">{formatPrice(productPricing(p).current)}</span>
                </div>
              ))}
              <div
                id={optionId(suggestions.length)}
                role="option"
                aria-selected={active === suggestions.length}
                onMouseDown={(e) => e.preventDefault()}
                onClick={showAll}
                onMouseEnter={() => setActive(suggestions.length)}
                className={cn(
                  'mt-1 flex min-h-12 cursor-pointer items-center justify-between rounded-[12px] border-t border-line px-3 text-[0.9375rem] font-bold text-primary',
                  active === suggestions.length ? 'bg-primary-soft' : 'hover:bg-cream',
                )}
              >
                {matches.length > 1 ? `Voir les ${matches.length} résultats` : 'Voir le résultat'}
                <ArrowRight aria-hidden="true" className="h-5 w-5" />
              </div>
            </>
          )}
        </div>
      )}

      {picked && <ProductModal product={picked} onClose={() => setPicked(null)} />}
    </div>
  );
}
