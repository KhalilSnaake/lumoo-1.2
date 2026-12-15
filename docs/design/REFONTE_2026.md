# Refonte de la vitrine Lumoo (décembre 2026)

Direction artistique : « Marché africain contemporain premium ». Périmètre : partie publique de `apps/web`.
L'API, la base de données, l'administration et les règles métier ne changent pas.

## Système de design

Les jetons sont dans `apps/web/src/index.css` (bloc `@theme` de Tailwind 4).

| Jeton | Valeur | Classe Tailwind | Usage |
|---|---|---|---|
| primary | `#174D27` | `bg-primary`, `text-primary` | boutons, prix, puce active (~20 %) |
| primary-hover | `#103B1D` | `bg-primary-hover` | survol, pied de page |
| primary-soft | `#EDF5EC` | `bg-primary-soft` | fonds légers, sélecteur de quantité |
| brand-lime | `#A6BD19` | `bg-brand-lime` | compteurs, soulignés (~10 %) ; jamais pour du petit texte sur blanc |
| brand-raspberry | `#C80046` | `bg-brand-raspberry` | promotions, 2ᵉ ligne du titre (~5 %) |
| cream | `#FBF7ED` | `bg-cream` | bannière, réassurance, puces |
| ink / ink-soft | `#102A18` / `#667168` | `text-ink`, `text-ink-soft` | textes |
| line | `#E5EAE4` | `border-line` | bordures |
| error / success | `#B42318` / `#18794E` | `text-error` | messages |

Les variables de la charte (`--color-text-primary`, `--color-border`…) existent aussi en CSS brut.
Côté Tailwind, elles s'appellent `ink`, `ink-soft` et `line`, pour éviter les classes ambiguës
`text-text-primary` et `border-border`.

### Polices

Les deux polices sont auto-hébergées via `@fontsource` et utilisent `font-display: swap` :

- Manrope (variable) : toute l'interface ;
- Playfair Display Bold et Bold Italic : uniquement le titre de la bannière (`font-display`).

### Échelle typographique

Elle est fluide, avec `clamp()` :

| Classe | Taille |
|---|---|
| `.text-hero` | 34 → 72 px |
| `.text-h1` | 30 → 48 px |
| `.text-h2` | 24 → 36 px |
| `.text-h3` | 20 → 24 px |

### Mise en page, formes et mouvement

- **Conteneur** : `.lumoo-container`, 1440 px maximum, marges de 16, 24 puis 48 px.
- **Arrondis** : champs 12 px, boutons 14 px, cartes 16 px, bannières et fenêtres 24 px, puces en pilule.
- **Ombres** : `shadow-soft` (`0 4px 16px rgba(16,42,24,.05)`) et `shadow-lift`.
- **Mouvement** :
  - transitions de 200 ms ;
  - au survol d'une carte : déplacement de 3 px au plus, zoom de l'image de 1,04 au plus ;
  - avec `prefers-reduced-motion`, toutes les animations sont coupées.

## Composants (`apps/web/src/components/`)

| Composant | Rôle |
|---|---|
| `Header` | En-tête collant : logo, recherche, suivi, compte, panier (compteur animé). Mobile : menu, logo centré, panier ; recherche dessous. |
| `SearchBar` | Recherche unique du site (état `SearchContext`) : suggestions, clavier ↑ ↓ Entrée, Échap, effacer. |
| `MobileMenu` | Menu latéral mobile : accueil, produits, catégories, suivi, compte, contact, WhatsApp, à propos, mentions légales. |
| `HeroBanner` | Bannière photo, titre en HTML (jamais sur la photo). |
| `CategoryFilter` | Puces de catégories venues de l'API. |
| `ProductGrid` | Catalogue : nombre de produits, catégories, tri, grille 2 / 3 / 4 colonnes, « Afficher plus ». |
| `ProductCard` | Carte produit ; le bouton « + » devient `[−][n][+]` une fois le produit au panier. |
| `ProductPrice` | Prix formaté, ancien prix barré seulement si la promo est valide. |
| `QuantitySelector` | Sélecteur de quantité accessible (44 px). |
| `ProductModal` | Fiche produit : photo avec zoom, description nettoyée, quantité, total, produits de la même catégorie. |
| `CartSidebar` | Panier en tiroir (460 px), puis commande avec `CheckoutSteps`. |
| `CheckoutSteps` | Étapes Panier → Livraison → Paiement → Confirmation. |
| `MobileCartBar` | Barre fixe « Voir le panier · total » (mobile), compatible safe-area. |
| `TrustSection` | Réassurance : uniquement des engagements vérifiables. |
| `Footer` | Pied de page vert forêt, année dynamique. |

Utilitaires :

- `src/utils/product.ts` :
  - `formatPrice` (format « 25 000 F CFA ») ;
  - `sanitizeDescription`, qui ne garde qu'une liste blanche de balises, sans attributs ;
  - recherche sans accents ;
  - conditionnement.
- `src/hooks/usePaymentMethods.tsx` : les moyens de paiement réellement activés dans l'admin.

## Ce qui a été retiré, et pourquoi

| Élément retiré | Raison | Ce qui le remplace |
|---|---|---|
| Statistiques inventées (« 200+ », « 2h », « 100 % ») | Chiffres non vérifiables | — |
| « Livraison en moins de 24 h », « Meilleurs prix » | Engagements non vérifiables | — |
| Témoignages (`Testimonials.tsx`) | Codés en dur, non vérifiables | À remettre seulement avec de vrais avis clients |
| Carrousel « Produits populaires » à défilement automatique | Défilement automatique interdit par la charte | Badge « Populaire » sur les cartes et tri « Pertinence », qui les met en tête |
| Boutons flottants (panier, WhatsApp) | Ils masquaient les produits | Barre panier mobile ; WhatsApp dans le menu et le pied de page |
| « Livraison : Gratuite » dans le panier | Les CGV disent que les frais sont communiqués avant validation | « Frais éventuels confirmés par Lumoo » |
| Emojis utilisés comme icônes | Contraire à la charte | Icônes Lucide |

## Éléments à fournir

1. **Photo de la bannière** (`apps/web/public/images/hero-marche.webp`).
   - Le fichier actuel est **provisoire** : il est découpé dans la maquette fournie.
   - À remplacer par une photo sous licence :
     - femme malienne souriante avec un panier de produits frais, marché en arrière-plan, sujet sur la moitié droite ;
     - au moins 1 600 × 740 px, en WebP, moins de 200 Ko ;
     - garder le même nom de fichier.
   - La bannière a 3 slides qui défilent toutes seules (6 s), sans boutons. Les slides 2 (livraison,
     `hero-2.webp`) et 3 (étal du marché, `hero-3.webp`) ont leurs photos définitives, fournies par Lumoo.
     Seule la photo de la slide 1 reste provisoire.
2. **Réseaux sociaux** : aucun lien officiel dans le dépôt. Seul le lien WhatsApp Business est affiché.
3. **Frais de livraison** : à préciser (gratuits, fixes ou selon la zone) pour remplacer la mention
   neutre du panier.
