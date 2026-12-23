import { getEffectiveProductPrice, hasPromoPrice, type Product } from '@lumoo/core';

/**
 * Prix en francs CFA, format malien : « 25 000 F CFA ». Un seul formateur pour tout le site.
 * Intl (devise XOF) donne le bon montant ; ses espaces fines (U+202F), presque invisibles dans
 * certaines polices (« FCFA »), sont remplacées par des espaces insécables normales.
 */
const xof = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'XOF', maximumFractionDigits: 0 });

export function formatPrice(amount: number): string {
  return xof.format(Number.isFinite(amount) ? amount : 0).replace(/[  ]/g, ' ');
}

export interface ProductPricing {
  /** Prix payé (promo comprise). */
  current: number;
  /** Prix barré, seulement si la promo est valide (inférieure au prix normal). */
  original: number | null;
  /** Réduction en %, arrondie, seulement en promo. */
  discountPercent: number | null;
}

export function productPricing(product: Pick<Product, 'price' | 'promo_price'>): ProductPricing {
  const promo = hasPromoPrice(product);
  const current = getEffectiveProductPrice(product);
  return {
    current,
    original: promo ? product.price : null,
    discountPercent: promo && product.price > 0 ? Math.round((1 - current / product.price) * 100) : null,
  };
}

/**
 * Conditionnement tel que saisi par l'admin (« Sac », « boite », « Boîte  »…) : espaces superflus
 * retirés, première lettre en majuscule (« Sachet »), « boite » toujours écrit « Boîte ».
 * Rien d'inventé : vide si absent.
 */
export function formatUnit(unit: string | null | undefined): string {
  const u = (unit ?? '').replace(/\s+/g, ' ').trim().replace(/(^|[^a-zà-ÿ])bo[iî]te(s?)(?![a-zà-ÿ])/gi, '$1boîte$2');
  if (!u) return '';
  return u.charAt(0).toLocaleUpperCase('fr-FR') + u.slice(1);
}

const ALLOWED_TAGS = new Set(['P', 'BR', 'UL', 'OL', 'LI', 'STRONG', 'B', 'EM', 'I', 'U']);

/** Caractères invisibles (zéro-largeur, BOM) et ponctuation isolée en tête, saisis par erreur. */
function tidy(text: string): string {
  return text.replace(/[​-‍﻿]/g, '').replace(/^[\s.·•,;:-]+/, '');
}

/**
 * Description produit en HTML sûr : seules quelques balises de mise en forme sont gardées, sans
 * aucun attribut (pas de lien, d'image, de script ni de style). Le texte est recopié en nœuds
 * texte, donc jamais interprété comme du HTML.
 */
export function sanitizeDescription(raw: string | null | undefined): string {
  const source = tidy(raw ?? '');
  if (!source.trim() || typeof DOMParser === 'undefined') return '';
  const parsed = new DOMParser().parseFromString(`<div>${source}</div>`, 'text/html');
  const out = document.createElement('div');

  const copy = (from: Node, to: Node) => {
    from.childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        to.appendChild(document.createTextNode(node.textContent ?? ''));
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const el = node as Element;
        if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE'].includes(el.tagName)) return;
        if (ALLOWED_TAGS.has(el.tagName)) {
          const clean = document.createElement(el.tagName.toLowerCase());
          copy(el, clean);
          to.appendChild(clean);
        } else {
          copy(el, to); // balise non autorisée : on garde seulement son texte
        }
      }
    });
  };
  copy(parsed.body.firstChild ?? parsed.body, out);
  return out.innerHTML.trim();
}

/** Description en texte brut (cartes, attributs alt, recherche). */
export function plainDescription(raw: string | null | undefined): string {
  const source = tidy(raw ?? '');
  if (!source) return '';
  if (typeof DOMParser === 'undefined') return source.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const text = new DOMParser().parseFromString(source.replace(/<(br|\/p|\/li)\b[^>]*>/gi, ' $&'), 'text/html').body.textContent ?? '';
  return tidy(text.replace(/\s+/g, ' ').trim());
}

/** Recherche insensible aux accents et à la casse. */
export function normalizeSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr-FR').trim();
}

/** Nom de la catégorie d'un produit (l'API renvoie un objet, l'ancien format une chaîne). */
export function categoryName(product: Pick<Product, 'category'>): string {
  const c = product.category;
  if (!c) return '';
  return typeof c === 'string' ? c : c.name ?? '';
}

/** Étiquettes saisies par l'admin (« Frais, Local ») en liste. */
export function productLabels(product: Pick<Product, 'labels'>): string[] {
  return (product.labels ?? '')
    .split(',')
    .map((l) => l.trim())
    .filter(Boolean);
}

/** Texte de recherche d'un produit (nom, catégorie, unité, étiquettes, description), normalisé. */
const haystacks = new WeakMap<Product, string>();
function searchText(product: Product): string {
  let text = haystacks.get(product);
  if (text === undefined) {
    text = normalizeSearch(
      [product.name, categoryName(product), product.unit, product.labels ?? '', plainDescription(product.description)].join(' '),
    );
    haystacks.set(product, text);
  }
  return text;
}

/** Tous les mots de la recherche se trouvent dans le produit (sans accents ni majuscules). */
export function productMatches(product: Product, query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const haystack = searchText(product);
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

/**
 * Distance d'édition (insertion, suppression, remplacement, inversion de deux lettres voisines),
 * arrêtée dès qu'elle dépasse `max`.
 */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      row.push(d);
      rowMin = Math.min(rowMin, d);
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}

/** Tolérance aux fautes de frappe : seulement pour les mots de 5 lettres ou plus. */
const FUZZY_MIN_LENGTH = 5;
const fuzzyMax = (word: string) => (word.length >= 8 ? 2 : 1);

function wordMatchesFuzzy(word: string, haystack: string, tokens: string[]): boolean {
  if (haystack.includes(word)) return true;
  if (word.length < FUZZY_MIN_LENGTH) return false;
  const max = fuzzyMax(word);
  // Mot entier (« oignion » → « oignon ») ou début d'un mot plus long (« oignio » → « oignons »).
  return tokens.some((t) => editDistance(word, t, max) <= max || (t.length > word.length && editDistance(word, t.slice(0, word.length), max) <= max));
}

/**
 * Recherche de la boutique (suggestions et grille : mêmes résultats). Recherche exacte d'abord ;
 * si elle ne trouve rien, une tolérance légère aux fautes de frappe (« oignion » trouve « Oignon »).
 */
export function searchProducts<T extends Product>(products: T[], query: string): T[] {
  const q = normalizeSearch(query);
  if (!q) return products;
  const exact = products.filter((p) => productMatches(p, q));
  if (exact.length > 0) return exact;
  const words = q.split(/\s+/);
  return products.filter((p) => {
    const haystack = searchText(p);
    const tokens = haystack.split(/[^a-z0-9]+/).filter(Boolean);
    return words.every((w) => wordMatchesFuzzy(w, haystack, tokens));
  });
}

/**
 * Produit commandable : même règle qu'avant la refonte (indicateur « en stock » de l'admin).
 * La quantité en stock n'est pas contrôlée par l'API à la commande, on ne l'impose donc pas ici.
 */
export function isAvailable(product: Pick<Product, 'inStock'>): boolean {
  return product.inStock !== false;
}

/** Plafond par article, identique à celui du panier (CartContext). */
export const MAX_CART_QUANTITY = 999;

/**
 * Adresse de la page produit : /produit/riz-parfume-25-kg-12. L'API fournit le « slug » (même calcul
 * que App\Models\Product::slug) ; à défaut, on le recalcule. Seul le numéro final sert à retrouver le
 * produit : un nom légèrement différent est redirigé par le serveur vers la bonne adresse.
 */
export function productPath(product: Pick<Product, 'id' | 'name' | 'slug'>): string {
  if (product.slug) return `/produit/${product.slug}`;
  const base = product.name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `/produit/${base || 'produit'}-${product.id}`;
}

/** Numéro du produit dans une adresse /produit/…-12, sinon null. */
export function productIdFromPath(pathname: string): number | null {
  const m = /^\/produit\/(?:[a-z0-9-]*-)?(\d+)\/?$/i.exec(pathname);
  return m ? Number(m[1]) : null;
}
