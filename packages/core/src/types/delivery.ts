// Créneaux et frais de livraison (onglet Livraison de la console).
// Le serveur recalcule tout à la commande : ces données ne servent qu'à l'affichage.

/** Quartier livrable proposé au client. */
export interface DeliveryDistrictOption {
  id: number;
  name: string;
  commune: string;
  zone: string;
  /** Prix de la zone (avant offre de lancement et livraison offerte). */
  fee: number;
  /** Seuil de livraison offerte propre à la zone (null : seuil général). */
  freeFrom: number | null;
}

/** Créneau proposé (un modèle de créneau à une date précise). */
export interface DeliverySlotOption {
  slotId: number;
  /** AAAA-MM-JJ, à renvoyer avec slotId à la commande. */
  date: string;
  start: string;
  end: string;
  /** « Aujourd'hui 14 h – 16 h », « Demain 8 h – 10 h »… */
  label: string;
  /** Places restantes (null : sans limite). */
  remaining: number | null;
  /** false : complet. */
  open: boolean;
}

export interface DeliveryOptions {
  zonesEnabled: boolean;
  slotsEnabled: boolean;
  /** Propose « Dès que possible » (sans créneau). */
  asapEnabled: boolean;
  /** Frais quand les zones sont éteintes. */
  defaultFee: number;
  freeDeliveryThreshold: number | null;
  minOrderAmount: number | null;
  /** Offre de lancement en cours (livraison offerte partout jusqu'à cette date incluse). */
  launchOffer: { endsOn: string } | null;
  districts: DeliveryDistrictOption[];
  slots: DeliverySlotOption[];
}

/** Créneau d'une commande. */
export interface OrderDeliverySlot {
  id: number | null;
  start: string;
  end: string;
  label: string;
}

/** Aperçu des frais pour l'écran de commande. */
export interface DeliveryQuote {
  fee: number;
  /** Prix avant gratuité. */
  baseFee: number;
  /** Raison de la gratuité, si gratuite alors qu'elle aurait été payante. */
  freeReason: 'launch_offer' | 'threshold' | null;
  /** Seuil de livraison offerte applicable (null : aucun). */
  threshold: number | null;
  /** Montant à ajouter pour obtenir la livraison offerte (null : sans objet). */
  missingForFree: number | null;
  /** Montant manquant pour atteindre le minimum de commande (0 : atteint). */
  missingForMinimum: number;
}

// ─── Console ───

export interface DeliverySettings {
  zones_enabled: boolean;
  default_fee: number;
  free_delivery_threshold: number | null;
  min_order_amount: number | null;
  launch_offer_ends_on: string | null;
  slots_enabled: boolean;
  asap_enabled: boolean;
  slot_lead_minutes: number;
  slot_horizon_days: number;
}

export interface DeliveryZone {
  id: number;
  name: string;
  fee: number;
  free_from: number | null;
  is_active: boolean;
  sort_order: number;
  districts_count: number;
}

export interface DeliveryDistrict {
  id: number;
  name: string;
  commune: string;
  delivery_zone_id: number | null;
  is_active: boolean;
}

/** Modèle de créneau : weekday 1 = lundi … 7 = dimanche, heures « HH:MM ». */
export interface DeliverySlotTemplate {
  id: number;
  weekday: number;
  starts_at: string;
  ends_at: string;
  capacity: number | null;
  lead_minutes: number | null;
  is_active: boolean;
}

export interface DeliveryClosure {
  id: number;
  date: string;
  reason: string;
}

export interface DeliveryConfig {
  settings: DeliverySettings;
  zones: DeliveryZone[];
  districts: DeliveryDistrict[];
  slots: DeliverySlotTemplate[];
  closures: DeliveryClosure[];
}

export interface DeliveryPlanningSlot {
  slot_id: number;
  date: string;
  start: string;
  end: string;
  label: string;
  capacity: number | null;
  taken: number;
  remaining: number | null;
  is_active: boolean;
}

export interface DeliveryPlanning {
  date: string;
  /** Raison de la fermeture si ce jour est fermé, sinon null. */
  closed: string | null;
  slots: DeliveryPlanningSlot[];
}
