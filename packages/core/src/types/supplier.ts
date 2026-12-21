// Fournisseurs et achat des commandes (onglet Fournisseurs de la console, admin seulement).
// Champs en snake_case, tels que renvoyés par l'API (comme les types de la console Livraison).

export interface Supplier {
  id: number;
  name: string;
  contact_name: string;
  /** Numéro WhatsApp au format international (+223…). */
  phone: string;
  address: string;
  delivery_district_id: number | null;
  district: string | null;
  gps_lat: number | null;
  gps_lng: number | null;
  notes: string | null;
  is_active: boolean;
  offers_count: number | null;
}

export type SupplierInput = Partial<Omit<Supplier, 'id' | 'district' | 'offers_count'>>;

export interface SourcingSettings {
  /** Coût d'un arrêt de plus chez un fournisseur (FCFA). */
  stop_cost: number;
  /** Coût d'un kilomètre (FCFA). */
  km_cost: number;
}

export interface SupplierConfig {
  settings: SourcingSettings;
  suppliers: Supplier[];
  /** Par produit ayant au moins un prix : nombre de fournisseurs, meilleur prix disponible. */
  products: { product_id: number; offers_count: number; best_price: number | null }[];
}

/** Prix d'achat d'un produit chez un fournisseur. */
export interface SupplierOffer {
  supplier_id: number;
  product_id: number;
  product_name: string | null;
  product_unit: string | null;
  /** Prix de vente actuel (promo comprise), pour la marge. */
  sale_price: number | null;
  purchase_price: number;
  is_available: boolean;
  updated_at: string | null;
  /** Présents dans la liste des fournisseurs d'un produit. */
  supplier_name?: string;
  supplier_active?: boolean;
}

export interface SourcingSupplier {
  id: number;
  name: string;
  contact_name: string;
  phone: string;
  address: string;
  district: string | null;
  is_active: boolean;
  distance_km: number;
  /** Origine de la distance : GPS, même quartier, même commune, ou estimation. */
  distance_source: 'gps' | 'quartier' | 'commune' | 'estimation';
}

export interface SourcingLine {
  item_id: number;
  product_id: number | null;
  name: string;
  unit: string;
  quantity: number;
  /** Prix de vente unitaire figé dans la commande. */
  price: number;
  /** Fournisseur retenu et prix d'achat figé (null : pas encore choisi). */
  supplier_id: number | null;
  purchase_price: number | null;
  offers: { supplier_id: number; purchase_price: number; is_available: boolean }[];
}

export interface SourcingFigures {
  complete: boolean;
  purchase_total: number;
  covered_sale_total: number;
  stops: number;
  distance_km: number;
  route_cost: number;
  margin: number;
  margin_rate: number | null;
  /** Marge des articles + frais de livraison payés − course estimée. */
  net_margin: number;
}

export interface SourcingPlan extends SourcingFigures {
  key: 'balanced' | 'cheapest' | 'simplest';
  tags: ('balanced' | 'cheapest' | 'simplest')[];
  assignments: { item_id: number; supplier_id: number; purchase_price: number }[];
  groups: { supplier_id: number; item_ids: number[] }[];
}

export interface OrderSourcing {
  settings: SourcingSettings;
  suppliers: SourcingSupplier[];
  lines: SourcingLine[];
  /** Lignes sans aucun fournisseur disponible. */
  missing: number[];
  plans: SourcingPlan[];
  current: SourcingFigures & { assigned_count: number };
  sale_total: number;
  delivery_fee: number;
}
