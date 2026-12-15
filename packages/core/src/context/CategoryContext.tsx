import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiGetCategories } from '../services/catalog';
import { requireAdminApi } from '../lib/adminRegistry';
import type { Category as CoreCategory } from '../types/category';

// Forme historique utilisée par les écrans (created_at en snake_case).
export interface Category {
  id: number;
  name: string;
  slug?: string | null;
  created_at?: string;
}

export type CategoryContextType = {
  categories: Category[];
  loading: boolean;
  fetchCategories: () => Promise<void>;
  addCategory: (input: { name: string }) => Promise<Category | null>;
  updateCategory: (id: number, updates: { name?: string }) => Promise<Category | null>;
  deleteCategory: (id: number) => Promise<boolean>;
};

const CategoryContext = createContext<CategoryContextType | undefined>(undefined);

const toLegacy = (c: CoreCategory): Category => ({ id: c.id, name: c.name, slug: c.slug, created_at: c.createdAt });

// Le slug est calculé par l'API à partir du nom.
export function CategoryProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchCategories = useCallback(async () => {
    setLoading(true);
    try {
      setCategories((await apiGetCategories()).map(toLegacy));
    } catch {
      // hors ligne : on garde la liste affichée
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchCategories(); }, [fetchCategories]);

  const addCategory = useCallback(async (input: { name: string }) => {
    try {
      const c = toLegacy(await requireAdminApi().createCategory(input.name));
      setCategories((prev) => [c, ...prev]);
      return c;
    } catch {
      return null;
    }
  }, []);

  const updateCategory = useCallback(async (id: number, updates: { name?: string }) => {
    if (updates.name === undefined) return categories.find((c) => c.id === id) ?? null;
    try {
      const c = toLegacy(await requireAdminApi().updateCategory(id, updates.name));
      setCategories((prev) => prev.map((x) => (x.id === id ? c : x)));
      return c;
    } catch {
      return null;
    }
  }, [categories]);

  const deleteCategory = useCallback(async (id: number) => {
    try {
      await requireAdminApi().deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      return true;
    } catch {
      return false;
    }
  }, []);

  return (
    <CategoryContext.Provider value={{ categories, loading, fetchCategories, addCategory, updateCategory, deleteCategory }}>
      {children}
    </CategoryContext.Provider>
  );
}

export function useCategories() {
  const ctx = useContext(CategoryContext);
  if (!ctx) throw new Error('useCategories must be used within CategoryProvider');
  return ctx;
}
