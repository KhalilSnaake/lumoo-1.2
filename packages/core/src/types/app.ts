import type { Category } from './category';
import type { OrderDeliverySlot } from './delivery';

export interface Product {
  id: number;
  name: string;
  /** Adresse de la page produit sur la boutique : /produit/{slug} (fourni par l'API). */
  slug?: string;
  description: string;
  price: number;
  promo_price?: number | null;
  unit: string;
  category_id?: number | null;
  // `category` peut être un objet Category (jointure Supabase) OU un slug
  // string utilisé par le seed local `data/products.ts` et par les filtres
  // `p.category === 'legumes'` dans les composants.
  category?: string | Category | null;
  image_url: string;
  /** Copie de 400 px pour les vignettes (null si l'API n'en a pas). */
  image_thumb_url?: string | null;
  labels?: string;
  stock_quantity: number;
  bgColor: string;
  inStock: boolean;
  published: boolean;
  is_popular?: boolean;
  createdAt?: string;
}


export interface CartItem {
  product: Product;
  quantity: number;
}

/** « ngpay » : ancien moyen « Payer en ligne », gardé pour l'affichage des anciennes commandes. NG Pay passe
 * maintenant par Orange Money, Moov Money ou Wave réglés sur « en ligne » (voir Order.payOnline). */
export type PaymentMethod = 'orange_money' | 'moov_money' | 'wave' | 'livraison' | 'ngpay';

export type OrderStatus = 'en_attente' | 'confirmee' | 'en_preparation' | 'en_livraison' | 'livree' | 'annulee';

export interface OrderItem {
  productId: number;
  name: string;
  emoji: string;
  price: number;
  quantity: number;
  unit: string;
}

export interface Order {
  id: string;
  userId?: string;
  deviceId?: string;
  items: OrderItem[];
  customerName: string;
  customerPhone: string;
  address: string;
  city: string;
  gps_lat?: number;
  gps_lng?: number;
  paymentMethod: PaymentMethod;
  paymentPhone: string;
  totalPrice: number;
  status: OrderStatus;
  livreurId?: string;
  deliveryCode: string;
  receivedBy?: string;
  createdAt: string;
  updatedAt: string;
  // Payment proof fields
  paymentProofUrl?: string | null;
  paymentProofFileName?: string | null;
  paymentProofUploadedAt?: string | null;
  /** Paiement en ligne confirmé par NG Pay (date), et moyen utilisé (« WAVE », « ORANGE_MONEY »…). */
  paidAt?: string | null;
  paidVia?: string | null;
  /** Se paie en ligne par NG Pay (moyen réglé sur « en ligne » au moment de la commande). */
  payOnline?: boolean;
  /** Frais de livraison figés à la commande (0 : offerte ou sans frais). */
  deliveryFee: number;
  /** Montant à payer : articles (totalPrice) + livraison. */
  amountDue: number;
  /** Quartier et zone de livraison (vides si les zones n'étaient pas activées). */
  deliveryDistrict: string;
  deliveryZone: string;
  /** Créneau de livraison choisi (null : sans créneau). */
  deliverySlot: OrderDeliverySlot | null;
}

export interface OrderContextType {
  orders: Order[];
  loading: boolean;
  createOrder: (data: CreateOrderInput) => Promise<Order>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  updateOrder: (orderId: string, updates: Partial<Omit<Order, 'id' | 'createdAt'>>) => Promise<Order | null>;
  deleteOrder: (orderId: string) => Promise<void>;
  getOrder: (orderId: string) => Order | undefined;
  refreshOrders: () => void;
}

export interface CreateOrderInput {
  userId?: string;
  deviceId?: string;
  items: CartItem[];
  customerName: string;
  customerPhone: string;
  address: string;
  city: string;
  gps_lat?: number;
  gps_lng?: number;
  paymentMethod: PaymentMethod;
  paymentPhone: string;
  /** Ajouter l'adresse au carnet du client (ignoré si elle y est déjà). */
  saveAddress?: boolean;
  addressLabel?: string;
  /** Quartier (obligatoire quand les zones de livraison sont activées). */
  deliveryDistrictId?: number | null;
  /** Créneau choisi : modèle + date (obligatoires ensemble). */
  deliverySlotId?: number | null;
  deliveryDate?: string | null;
}

export interface ProductContextType {
  products: Product[];
  loading: boolean;
  fetchProducts: () => Promise<void>;
  addProduct: (p: Omit<Product, 'id' | 'createdAt'>) => Promise<Product | null>;
  updateProduct: (id: number, p: Partial<Product>) => Promise<Product | null>;
  deleteProduct: (id: number) => Promise<boolean>;
}

export type AdPosition = 'top' | 'middle' | 'sidebar' | 'footer';

export interface Ad {
  id: string;
  title: string;
  image_url: string;
  /** Copie de 800 px pour les petits écrans (lecture seule, null si absente). */
  image_thumb_url?: string | null;
  link_url?: string;
  position: AdPosition;
  active: boolean;
  created_at?: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  created_at: string;
  is_read?: boolean;
  responded_at?: string;
  response?: string;
}

export interface AdContextType {
  ads: Ad[];
  loading: boolean;
  /** Dernier message d'erreur d'une action admin (création, modification, suppression). */
  error: string | null;
  fetchAds: () => Promise<void>;
  addAd: (ad: Omit<Ad, 'id' | 'created_at'>) => Promise<Ad | null>;
  updateAd: (id: string, updates: Partial<Ad>) => Promise<Ad | null>;
  deleteAd: (id: string) => Promise<boolean>;
}
