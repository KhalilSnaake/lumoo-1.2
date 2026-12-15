import type { Ad, Product } from '../types/app';
import type { Category } from '../types/category';
import { http, type Paginated, type Wrapped } from '../lib/http';
import { fromProduct, toAd, toCategory, toProduct } from './mappers';

/* eslint-disable @typescript-eslint/no-explicit-any */

// ─── Produits ───

export type ProductsPageOpts = {
  page: number; // commence à 0 (convention des écrans)
  pageSize: number;
  categoryId?: number | null;
  search?: string;
  popularFirst?: boolean;
};

/**
 * Une page du catalogue public (produits publiés uniquement). Filtres et tri faits par l'API
 * pour rester cohérents d'une page à l'autre.
 */
export async function apiGetProductsPage(
  opts: ProductsPageOpts,
  signal?: AbortSignal,
): Promise<{ products: Product[]; hasMore: boolean }> {
  const res = await http.get<Paginated<any>>('/products', {
    signal,
    query: {
      page: opts.page + 1, // Laravel numérote à partir de 1
      per_page: opts.pageSize,
      category_id: opts.categoryId ?? undefined,
      search: opts.search?.trim() || undefined,
      popular_first: opts.popularFirst ? 1 : undefined,
    },
  });
  return {
    products: res.data.map(toProduct),
    hasMore: res.meta.current_page < res.meta.last_page,
  };
}

/** Catalogue complet : parcourt toutes les pages de l'API. */
async function getEveryProduct(path: string): Promise<Product[]> {
  const all: Product[] = [];
  for (let page = 1; ; page++) {
    const res = await http.get<Paginated<any>>(path, { query: { page, per_page: 100 } });
    all.push(...res.data.map(toProduct));
    if (res.meta.current_page >= res.meta.last_page) break;
  }
  return all;
}

/** Produits publiés. */
export const apiGetAllProducts = (): Promise<Product[]> => getEveryProduct('/products');

/** Console : tous les produits, non publiés compris. */
export const apiGetAdminProducts = (): Promise<Product[]> => getEveryProduct('/admin/products');

export async function apiGetProduct(id: number): Promise<Product> {
  const res = await http.get<Wrapped<any>>(`/products/${id}`);
  return toProduct(res.data);
}

export async function apiCreateProduct(p: Omit<Product, 'id' | 'createdAt'>): Promise<Product> {
  const res = await http.post<Wrapped<any>>('/admin/products', fromProduct(p));
  return toProduct(res.data);
}

export async function apiUpdateProduct(id: number, updates: Partial<Product>): Promise<Product> {
  const res = await http.patch<Wrapped<any>>(`/admin/products/${id}`, fromProduct(updates));
  return toProduct(res.data);
}

export async function apiDeleteProduct(id: number): Promise<void> {
  await http.delete(`/admin/products/${id}`);
}

// ─── Catégories ───

export async function apiGetCategories(): Promise<Category[]> {
  const res = await http.get<{ data: any[] }>('/categories');
  return res.data.map(toCategory);
}

export async function apiCreateCategory(name: string): Promise<Category> {
  const res = await http.post<Wrapped<any>>('/admin/categories', { name });
  return toCategory(res.data);
}

export async function apiUpdateCategory(id: number, name: string): Promise<Category> {
  const res = await http.patch<Wrapped<any>>(`/admin/categories/${id}`, { name });
  return toCategory(res.data);
}

export async function apiDeleteCategory(id: number): Promise<void> {
  await http.delete(`/admin/categories/${id}`);
}

// ─── Publicités ───

/** Publicités actives. */
export async function apiGetAds(): Promise<Ad[]> {
  const res = await http.get<{ data: any[] }>('/ads');
  return res.data.map(toAd);
}

/** Console : toutes les publicités, désactivées comprises. */
export async function apiGetAdminAds(): Promise<Ad[]> {
  const res = await http.get<{ data: any[] }>('/admin/ads');
  return res.data.map(toAd);
}

export async function apiCreateAd(ad: Omit<Ad, 'id' | 'created_at'>): Promise<Ad> {
  const res = await http.post<Wrapped<any>>('/admin/ads', ad);
  return toAd(res.data);
}

export async function apiUpdateAd(id: string, updates: Partial<Ad>): Promise<Ad> {
  const { title, image_url, link_url, position, active } = updates;
  const res = await http.patch<Wrapped<any>>(`/admin/ads/${id}`, { title, image_url, link_url, position, active });
  return toAd(res.data);
}

export async function apiDeleteAd(id: string): Promise<void> {
  await http.delete(`/admin/ads/${id}`);
}

// ─── Images (produits, publicités, avatar) ───

export type ImageKind = 'product' | 'ad' | 'avatar';

/**
 * Envoie une image à l'API, qui vérifie le vrai type du fichier (JPEG, PNG, WebP),
 * la redimensionne et renvoie son URL publique.
 */
export async function apiUploadImage(kind: ImageKind, file: Blob, fileName: string): Promise<string> {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file, fileName);
  const res = await http.post<{ url: string }>('/uploads/images', form);
  return res.url;
}
