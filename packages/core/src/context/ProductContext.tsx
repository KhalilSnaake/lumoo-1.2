import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
import type { Product, ProductContextType } from '../types';
import { apiGetAllProducts } from '../services/catalog';
import { getAdminApi, requireAdminApi } from '../lib/adminRegistry';
import { useAuth } from './AuthContext';

const ProductContext = createContext<ProductContextType | undefined>(undefined);

// Catalogue complet (accueil web, console d'administration). Les écrans paginés du mobile utilisent
// directement apiGetProductsPage (services/catalog).
export function ProductProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [products, setProducts] = useState<Product[]>([]);
  // `true` dès le départ : le premier affichage montre le chargement, pas un catalogue vide.
  const [loading, setLoading] = useState(true);

  // Dans la console, l'admin voit aussi les produits non publiés ; les autres seulement le catalogue public.
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await (isAdmin && getAdminApi()?.getProducts || apiGetAllProducts)());
    } catch {
      // hors ligne : on garde le catalogue déjà affiché
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => { void fetchProducts(); }, [fetchProducts]);

  // Les erreurs remontent à l'écran (message de validation de l'API affiché dans un toast).
  const addProduct = useCallback(async (p: Omit<Product, 'id' | 'createdAt'>) => {
    const created = await requireAdminApi().createProduct(p);
    setProducts((prev) => [created, ...prev]);
    return created;
  }, []);

  const updateProduct = useCallback(async (id: number, updates: Partial<Product>) => {
    const updated = await requireAdminApi().updateProduct(id, updates);
    setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
    return updated;
  }, []);

  const deleteProduct = useCallback(async (id: number) => {
    try {
      await requireAdminApi().deleteProduct(id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      return true;
    } catch {
      return false;
    }
  }, []);

  return (
    <ProductContext.Provider value={{ products, loading, fetchProducts, addProduct, updateProduct, deleteProduct }}>
      {children}
    </ProductContext.Provider>
  );
}

export function useProducts() {
  const ctx = useContext(ProductContext);
  if (!ctx) throw new Error('useProducts must be used within ProductProvider');
  return ctx;
}
