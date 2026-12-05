import { useCallback, useEffect, useRef, useState } from "react";
import { apiGetProductsPage, type Product } from "@lumoo/core";
import { readCatalogCache, writeCatalogCache } from "@/lib/catalog-cache";

const PAGE_SIZE = 20;

type Opts = {
  search: string;
  categoryId?: number | null;
  popularFirst?: boolean;
};

// Liste de produits paginée (scroll infini + tirer pour actualiser). Hors connexion, la première
// page enregistrée la dernière fois est affichée avec un bandeau « Pas de connexion ».
// Seules les listes sans recherche sont gardées en cache.
export function useProductList({ search, categoryId = null, popularFirst = false }: Opts) {
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offline, setOffline] = useState(false);
  const [stale, setStale] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const manualRefresh = useRef(false);

  const cacheKey = search ? null : categoryId == null ? (popularFirst ? "home" : "all") : `cat-${categoryId}`;

  useEffect(() => {
    let cancelled = false;
    const isManual = manualRefresh.current;
    manualRefresh.current = false;
    if (isManual) setRefreshing(true);
    else {
      // Nouvelle liste (recherche, catégorie) : on repart d'un écran de chargement, sans résultats d'une autre liste.
      setLoading(true);
      setItems([]);
    }

    (async () => {
      if (cacheKey && !isManual) {
        const cached = await readCatalogCache(cacheKey);
        if (cancelled) return;
        if (cached) {
          setItems(cached.products);
          setHasMore(cached.hasMore);
          setPage(0);
          setStale(true);
          setLoading(false);
        }
      }
      try {
        const res = await apiGetProductsPage({ page: 0, pageSize: PAGE_SIZE, categoryId, popularFirst, search });
        if (cancelled) return;
        setItems(res.products);
        setHasMore(res.hasMore);
        setPage(0);
        setOffline(false);
        setStale(false);
        if (cacheKey) writeCatalogCache(cacheKey, { products: res.products, hasMore: res.hasMore });
      } catch {
        if (cancelled) return;
        setOffline(true);
      } finally {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [cacheKey, categoryId, popularFirst, search, reloadTick]);

  const loadMore = useCallback(() => {
    if (loadingMore || loading || refreshing || offline || !hasMore) return;
    const next = page + 1;
    setLoadingMore(true);
    apiGetProductsPage({ page: next, pageSize: PAGE_SIZE, categoryId, popularFirst, search })
      .then((res) => {
        setItems((prev) => [...prev, ...res.products]);
        setHasMore(res.hasMore);
        setPage(next);
      })
      .catch(() => setOffline(true))
      .finally(() => setLoadingMore(false));
  }, [loadingMore, loading, refreshing, offline, hasMore, page, categoryId, popularFirst, search]);

  const refresh = useCallback(() => {
    manualRefresh.current = true;
    setReloadTick((t) => t + 1);
  }, []);

  return { items, loading, refreshing, loadingMore, offline, stale, loadMore, refresh };
}
