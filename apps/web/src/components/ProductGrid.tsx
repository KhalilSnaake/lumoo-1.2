import { useProducts, useCategories, useSearch, type Product } from '@lumoo/core';
import { ChevronDown, SearchX, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import ProductCard from './ProductCard';
import CategoryFilter, { type CategoryChip } from './CategoryFilter';
import { SkeletonGroup, ProductCardSkeleton, repeat } from './Skeleton';
import { hasPromoPrice } from '@lumoo/core';
import { productPricing, searchProducts } from '../utils/product';

type SortKey = 'pertinence' | 'prix-asc' | 'prix-desc' | 'nom' | 'promo' | 'nouveautes';

const PAGE = 24;

/**
 * Catalogue : titre, nombre de produits, catégories de l'API, tri et grille.
 * La recherche vient de l'en-tête (SearchContext) : un seul champ de recherche sur la page.
 * Le catalogue complet est chargé par ProductProvider (toutes les pages de l'API), le tri
 * côté navigateur porte donc bien sur tous les produits.
 */
export default function ProductGrid() {
  const { products, loading } = useProducts();
  const { categories } = useCategories();
  const { search, setSearch, selectedCategory, setSelectedCategory } = useSearch();
  const [sort, setSort] = useState<SortKey>('pertinence');
  const [visible, setVisible] = useState(PAGE);

  const published = useMemo(() => products.filter((p) => p.published !== false), [products]);
  const hasPromos = published.some((p) => hasPromoPrice(p));
  const hasDates = published.some((p) => !!p.createdAt);

  const counts = useMemo(
    () =>
      published.reduce<Record<number, number>>((acc, p) => {
        if (p.category_id != null) acc[p.category_id] = (acc[p.category_id] ?? 0) + 1;
        return acc;
      }, {}),
    [published],
  );

  const chips: CategoryChip[] = [
    { key: 'all', label: 'Tous', count: published.length },
    ...categories
      .filter((c) => (counts[c.id] ?? 0) > 0)
      .map((c) => ({ key: c.id, label: c.name || c.slug || `Catégorie ${c.id}`, count: counts[c.id] ?? 0 })),
  ];

  const results = useMemo(() => {
    // Recherche sur tout le catalogue (comme les suggestions), puis filtre de catégorie.
    const list = searchProducts(published, search).filter(
      (p) => selectedCategory === 'all' || p.category_id === selectedCategory,
    );
    const price = (p: Product) => productPricing(p).current;
    const byOrder = new Map(published.map((p, i) => [p.id, i]));
    const sorted = [...list];
    switch (sort) {
      case 'prix-asc':
        sorted.sort((a, b) => price(a) - price(b));
        break;
      case 'prix-desc':
        sorted.sort((a, b) => price(b) - price(a));
        break;
      case 'nom':
        sorted.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
        break;
      case 'promo':
        sorted.sort((a, b) => Number(hasPromoPrice(b)) - Number(hasPromoPrice(a)) || byOrder.get(a.id)! - byOrder.get(b.id)!);
        break;
      case 'nouveautes':
        sorted.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
        break;
      default:
        // Pertinence : produits mis en avant par l'admin d'abord, puis l'ordre de l'API.
        sorted.sort((a, b) => Number(!!b.is_popular) - Number(!!a.is_popular) || byOrder.get(a.id)! - byOrder.get(b.id)!);
    }
    return sorted;
  }, [published, selectedCategory, search, sort]);

  // Nouveau filtre ou nouvelle recherche : on repart des premiers produits.
  useEffect(() => setVisible(PAGE), [selectedCategory, search, sort]);

  const initialLoading = loading && products.length === 0;
  const query = search.trim();
  const shown = results.slice(0, visible);

  return (
    <section id="produits" aria-labelledby="produits-title" className="lumoo-container lumoo-container--wide overflow-x-clip py-8 sm:py-12">
      <div className="flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-center lg:gap-6">
        <div className="flex shrink-0 items-baseline gap-3">
          <h2 id="produits-title" className="text-h2 font-extrabold tracking-tight text-ink">
            Nos produits
          </h2>
          {/* Nombre de résultats annoncé aux lecteurs d'écran seulement. */}
          <p className="sr-only" aria-live="polite">
            {initialLoading ? '' : `${results.length} produit${results.length > 1 ? 's' : ''}`}
          </p>
        </div>

        <div className="min-w-0 flex-1">
          <CategoryFilter chips={chips} value={selectedCategory} onChange={setSelectedCategory} loading={initialLoading} />
        </div>

        <div className="relative shrink-0 self-start lg:self-auto">
          <label htmlFor="product-sort" className="sr-only">
            Trier les produits
          </label>
          <select
            id="product-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="min-h-11 cursor-pointer appearance-none rounded-[12px] border border-line bg-white py-2 pl-4 pr-10 text-[0.9375rem] font-semibold text-ink transition-colors duration-200 hover:border-primary/40"
          >
            <option value="pertinence">Trier par : Pertinence</option>
            <option value="prix-asc">Prix croissant</option>
            <option value="prix-desc">Prix décroissant</option>
            <option value="nom">Nom de A à Z</option>
            {hasPromos && <option value="promo">Promotions d'abord</option>}
            {hasDates && <option value="nouveautes">Nouveautés</option>}
          </select>
          <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft" />
        </div>
      </div>

      {query && !initialLoading && (
        <div className="mt-5 flex flex-wrap items-center gap-3 rounded-[12px] bg-primary-soft px-4 py-3">
          <p className="text-[0.9375rem] text-ink">
            Résultats pour <strong className="font-bold">« {query} »</strong>
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-primary transition-colors duration-200 hover:bg-white"
          >
            <X aria-hidden="true" className="h-4 w-4" /> Effacer la recherche
          </button>
        </div>
      )}

      {import.meta.env.DEV && products.length === 0 && !loading && (
        <div className="mt-4 rounded-[12px] border border-yellow-200 bg-yellow-50 p-3 text-xs text-yellow-800">
          <strong>Diagnostic (dev) :</strong> 0 produit reçu de l'API.
          <ul className="ml-5 mt-1 list-disc">
            <li>
              Vérifiez que l'API tourne : <code>docker compose ps</code> dans <code>apps/api</code>.
            </li>
            <li>
              Vérifiez <code>VITE_API_URL</code> dans le fichier <code>.env</code> à la racine.
            </li>
          </ul>
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-2.5 min-[600px]:grid-cols-3 min-[600px]:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5 xl:gap-6">
        {initialLoading ? (
          <SkeletonGroup label="Chargement des produits…" className="contents">
            {repeat(8, (i) => <ProductCardSkeleton key={i} />)}
          </SkeletonGroup>
        ) : (
          shown.map((product, i) => <ProductCard key={product.id} product={product} priority={i < 4} />)
        )}
      </div>

      {!initialLoading && results.length > shown.length && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE)}
            className="min-h-12 cursor-pointer rounded-[14px] border border-primary px-6 text-base font-bold text-primary transition-colors duration-200 hover:bg-primary-soft"
          >
            Afficher plus de produits ({results.length - shown.length})
          </button>
        </div>
      )}

      {!initialLoading && results.length === 0 && (
        <div className="flex flex-col items-center py-16 text-center">
          <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-cream text-primary">
            <SearchX aria-hidden="true" className="h-8 w-8" />
          </span>
          <p className="text-lg font-bold text-ink">Aucun produit trouvé</p>
          <p className="mt-1 max-w-sm text-[0.9375rem] text-ink-soft">
            Essayez un autre mot ou une autre catégorie.
          </p>
          {(query || selectedCategory !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
              }}
              className="mt-5 min-h-12 cursor-pointer rounded-[14px] bg-primary px-6 text-base font-bold text-white transition-colors duration-200 hover:bg-primary-hover"
            >
              Voir tous les produits
            </button>
          )}
        </div>
      )}
    </section>
  );
}
