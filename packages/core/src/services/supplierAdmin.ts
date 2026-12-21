import type {
  OrderSourcing, SourcingSettings, Supplier, SupplierConfig, SupplierInput, SupplierOffer,
} from '../types/supplier';
import { http, type Wrapped } from '../lib/http';

// Fichier à part (console seulement), comme deliveryAdmin.ts : jamais importé par la boutique ni l'appli.

const base = '/admin/suppliers';

export async function apiGetSupplierConfig(): Promise<SupplierConfig> {
  const { data } = await http.get<Wrapped<SupplierConfig>>(base);
  return data;
}

export async function apiUpdateSourcingSettings(values: Partial<SourcingSettings>): Promise<SourcingSettings> {
  const { data } = await http.put<Wrapped<SourcingSettings>>(`${base}/settings`, values);
  return data;
}

export async function apiSaveSupplier(values: SupplierInput, id?: number): Promise<Supplier> {
  const { data } = id
    ? await http.patch<Wrapped<Supplier>>(`${base}/${id}`, values)
    : await http.post<Wrapped<Supplier>>(base, values);
  return data;
}

export async function apiDeleteSupplier(id: number): Promise<void> {
  await http.delete(`${base}/${id}`);
}

export async function apiGetSupplierOffers(supplierId: number): Promise<SupplierOffer[]> {
  const { data } = await http.get<Wrapped<SupplierOffer[]>>(`${base}/${supplierId}/products`);
  return data;
}

export async function apiGetProductOffers(productId: string | number): Promise<SupplierOffer[]> {
  const { data } = await http.get<Wrapped<SupplierOffer[]>>(`/admin/products/${productId}/suppliers`);
  return data;
}

/** Crée ou remplace le prix d'achat d'un produit chez un fournisseur. */
export async function apiSaveSupplierOffer(
  supplierId: number, productId: string | number, values: { purchase_price: number; is_available?: boolean },
): Promise<SupplierOffer> {
  const { data } = await http.put<Wrapped<SupplierOffer>>(`${base}/${supplierId}/products/${productId}`, values);
  return data;
}

export async function apiUpdateSupplierOffer(
  supplierId: number, productId: string | number, values: { purchase_price?: number; is_available?: boolean },
): Promise<SupplierOffer> {
  const { data } = await http.patch<Wrapped<SupplierOffer>>(`${base}/${supplierId}/products/${productId}`, values);
  return data;
}

export async function apiDeleteSupplierOffer(supplierId: number, productId: string | number): Promise<void> {
  await http.delete(`${base}/${supplierId}/products/${productId}`);
}

export async function apiGetOrderSourcing(orderId: string): Promise<OrderSourcing> {
  const { data } = await http.get<Wrapped<OrderSourcing>>(`/admin/orders/${encodeURIComponent(orderId)}/sourcing`);
  return data;
}

/** Retient un fournisseur par ligne (null : aucun). Le prix d'achat du moment est figé. */
export async function apiSaveOrderSourcing(
  orderId: string, lines: { item_id: number; supplier_id: number | null }[],
): Promise<OrderSourcing> {
  const { data } = await http.put<Wrapped<OrderSourcing>>(`/admin/orders/${encodeURIComponent(orderId)}/sourcing`, { lines });
  return data;
}
