# Prompts images IA — Visuels Lumoo

*Repris en main par l'orchestrateur après l'échec du sous-agent Zeynab.
Contexte vérifié d'après `docs/marketing/teasing-avant-lancement.md` et
`docs/marketing/video-promo-30s-punchy.md`. Ne rien publier.*

Règles de marque (à rappeler dans chaque prompt) :
- Couleur dominante : **vert émeraude #16a34a / #059669** (dégradé green-500 → emerald-600)
- Accents Mali : vert #14B53A, jaune #FCD116, rouge #CE1126 (usage ponctuel, fin liseré)
- Style : flat illustration chaleureuse, formes très arrondies (rounded), ombres colorées,
  typographie grasse — « Vibrant & Block-based »
- Pas de visage de client réel (visages flous ou pas de visages)
- Pas de mention Moov Money
- Produits du catalogue : riz (Royal Umbrella, Libidor, Big Mama), huile Dinor 5 L/20 L,
  lait NIDO, oignons, gombo, pâtes, couscous, thé Lipton, Nescafé
- Le texte est ajouté en post-traitement (Canva/CapCut) dans 90 % des cas → générer **sans
  texte** ou avec un texte minimal

---

## 1. Visuel teasing « La surprise »

**Format & ratio** : 9:16 (1080×1920) pour statut/Reels ; variante 4:5 (1080×1350) pour
feed Instagram/Facebook.

**Style** : flat illustration chaleureuse, fond dégradé vert émeraude, silhouette de panier
de courses, tons doux, formes arrondies.

**Prompt Midjourney (anglais)** :
```
flat illustration of a cozy grocery basket with a subtle question mark hovering above it,
set on a smooth emerald green gradient background (#16a34a to #059669), soft colored
shadows, rounded modern shapes, warm inviting tone, minimalist, no text, no people,
clean composition, mobile-friendly, --ar 9:16 --style raw --v 6
```

**Variante DALL-E / Firefly (phrase naturelle)** :
```
A warm flat illustration of a grocery basket with a small question mark above it, on a
smooth emerald green gradient background (#16a34a to #059669). Rounded modern shapes,
soft colored shadows, minimalist, no text, no people. 9:16 vertical, mobile-friendly,
clean composition.
```

**Post-traitement** : ajouter le texte « Il manque quelque chose à vos courses… on y
travaille. Suivez-nous 💚 » en Canva (police grasse Spline Sans / Inter, blanc sur le vert,
taille ≥ 44 px, centré). Logo Lumoo en haut à droite.

**Couleur dominante** : vert émeraude #16a34a.

---

## 2. Visuel teasing « Les coulisses »

**Format & ratio** : 9:16 (1080×1920) et 4:5 (1080×1350).

**Style** : photo réaliste chaleureuse, ambiance « behind the scenes », préparation de
commandes, tons chaleureux, pas de visages nets.

**Prompt Midjourney** :
```
cozy behind-the-scenes photograph of a grocery packing station, hands carefully placing
rice bags, Dinor oil bottles, onions and tomato paste into a cardboard box with soft
natural morning light, warm emerald green accent in the background, shallow depth of
field, no visible faces, authentic Mali home-kitchen vibe, realistic, --ar 9:16 --v 6
```

**Variante DALL-E / Firefly** :
```
A warm behind-the-scenes photograph of a grocery packing area. Hands carefully placing
rice bags, oil bottles, onions into a cardboard box. Soft natural morning light, warm
emerald green (#16a34a) accent in the background, no visible faces, authentic home
kitchen vibe, realistic photography. 9:16 vertical.
```

**Post-traitement** : texte « Les coulisses de Lumoo s'agitent déjà 🍲 Bientôt à Bamako. »
en Canva, bande basse verte émeraude avec le texte blanc grasse.

**Couleur dominante** : vert émeraude + tons chaleureux bois/nature.

---

## 3. Visuel « Compte à rebours doux »

**Format & ratio** : 9:16 (1080×1920) pour statut ; 1:1 (1080×1080) pour post carré.

**Style** : graphique minimaliste, gros mot « BIENTÔT » sur fond vert émeraude, réutilisable
chaque semaine.

**Prompt Midjourney** :
```
minimalist graphic poster, large soft rounded lettering, solid emerald green background
(#16a34a), subtle gradient to darker green (#059669), small flat icons of a shopping bag
and a leaf scattered softly, clean, no other text, no people, modern, --ar 9:16 --style raw --v 6
```

**Variante DALL-E / Firefly** :
```
A minimalist graphic poster with a solid emerald green (#16a34a) background with a subtle
gradient to darker green (#059669). Small flat icons of a shopping bag and a leaf. No text,
no people, clean, modern. 9:16 vertical.
```

**Post-traitement (essentiel)** : ajouter le mot « BIENTÔT » en très grand (police grasse
Spline Sans, blanc, centré) + date de chaque semaine en plus petit sous le mot. Changer la
date chaque semaine → visuel réutilisable.

**Couleur dominante** : vert émeraude #16a34a.

---

## 4. Visuel lancement officiel

**Format & ratio** : 4:5 (1080×1350) pour feed ; 9:16 pour story.

**Style** : photo réaliste joyeuse, célébration, panier plein, livreur avec carton, tons
célébration.

**Prompt Midjourney** :
```
joyful celebratory photograph of a full grocery basket with rice, oil, dairy, fresh
vegetables and a small parcel with a green delivery bag, bright natural daylight, warm
Mali home entrance in the background, emerald green (#16a34a) accent ribbons, no
visible faces, festive mood, realistic photography, --ar 4:5 --v 6
```

**Variante DALL-E / Firefly** :
```
A joyful celebratory photograph of a full grocery basket with rice, oil, dairy, fresh
vegetables and a small parcel with an emerald green (#16a34a) delivery bag. Bright
natural daylight, warm home entrance background, festive mood, no visible faces,
realistic photography. 4:5 vertical.
```

**Post-traitement** : texte « Lumoo est ouvert ! 🚀💚 » en Canva + « lumoo.ml » + n°
WhatsApp. Bande basse vert émeraude.

**Couleur dominante** : vert émeraude + tons chaleureux.

---

## 5. Visuel « Bande-annonce produits frais »

**Format & ratio** : 4:5 (1080×1350) pour feed ; 1:1 pour post carré.

**Style** : photo réaliste appétissante, flatlay de produits frais du catalogue.

**Prompt Midjourney** :
```
appetizing overhead flatlay photograph of fresh groceries: bags of premium rice, a
golden Dinor oil bottle, fresh red onions, okra, a carton of powdered milk, and a small
jar of honey, arranged neatly on a warm wooden table with soft natural light, emerald
green (#16a34a) napkin as accent, no text, no people, vibrant and inviting,
photorealistic, --ar 4:5 --v 6
```

**Variante DALL-E / Firefly** :
```
An appetizing overhead flatlay photograph of fresh groceries: premium rice bags, a
golden oil bottle, fresh red onions, okra, a carton of powdered milk, and a jar of
honey, on a warm wooden table with soft natural light. An emerald green (#16a34a)
napkin as accent. No text, no people, vibrant and inviting, photorealistic. 4:5.
```

**Post-traitement** : ajouter le logo Lumoo + tagline « Vos courses fraîches, livrées chez
vous 💚 » en Canva. Pas de mention Moov Money.

**Couleur dominante** : tons naturels + accent vert émeraude.

---

## 6. Visuel Reels 30 s « Punchy »

**Format & ratio** : 9:16 (1080×1920).

**Style** : photo réaliste contrastée, « avant/après » soleil vs maison.

**Prompt Midjourney** :
```
dramatic before-and-after split composition: left side shows a heavy rice bag under
harsh hot sun, warm orange tones; right side shows the same grocery basket neatly
packed and delivered inside a cozy home, soft emerald green (#16a34a) accent, clean
modern graphic style, no text, no people, high contrast, photorealistic, --ar 9:16 --v 6
```

**Variante DALL-E / Firefly** :
```
A dramatic before-and-after split image. Left: a heavy rice bag under harsh hot sun,
warm orange tones. Right: the same grocery basket neatly packed and delivered inside a
cozy home, with an emerald green (#16a34a) accent. No text, no people, high contrast,
photorealistic. 9:16 vertical.
```

**Post-traitement** : texte « FINI le sac de riz sous le soleil ☀️ » (côté gauche) +
« Lumoo livre à la maison 💚 » (côté droit). Police grasse blanche, taille ≥ 44 px.

**Couleur dominante** : contraste orange (avant) vs vert émeraude (après).

---

## 7. Bannière / header web & Facebook (format 1200×630)

**Format & ratio** : 1200×630 px (bannière Facebook, header web).

**Style** : graphique moderne, fond vert émeraude, logo Lumoo + tagline.

**Prompt Midjourney** :
```
modern clean website header banner, smooth emerald green gradient background (#16a34a
to #059669), subtle flat icons of a shopping basket, a leaf and a delivery scooter
scattered softly, a thin Mali flag strip at the very bottom (green #14B53A, yellow
#FCD116, red #CE1126), no text, no people, minimalist, --ar 1200:630 --style raw --v 6
```

**Variante DALL-E / Firefly** :
```
A modern clean website header banner. Smooth emerald green gradient (#16a34a to
#059669), subtle flat icons of a shopping basket, a leaf and a delivery scooter. A thin
Mali flag strip at the very bottom. No text, no people, minimalist. 1200×630.
```

**Post-traitement** : ajouter le logo Lumoo (gauche) + tagline « Vos courses livrées chez
vous 💚 » (centre) + CTA « lumoo.ml » (droite) en Canva.

**Couleur dominante** : vert émeraude + liseré Mali.

---

## 8. Visuel de repli / fond vert émeraude pur

**Format & ratio** : 9:16 (1080×1920) et 1:1 (1080×1080).

**Style** : fond dégradé vert émeraude pur, pour servir de fond de repli ou de fond pour
ajouter du texte.

**Prompt Midjourney** :
```
smooth emerald green gradient background, from #16a34a to #059669, subtle soft light
bokeh spots, no objects, no text, no people, clean minimal, --ar 9:16 --style raw --v 6
```

**Variante DALL-E / Firefly** :
```
A smooth emerald green gradient background, from #16a34a to #059669, with subtle soft
light bokeh spots. No objects, no text, no people, clean minimal. 9:16 vertical.
```

**Post-traitement** : ce fond sert de base pour ajouter n'importe quel texte/logo Lumoo
en Canva. Utile pour les comptes à rebours hebdomadaires.

**Couleur dominante** : vert émeraude #16a34a.

---

## Conseils de post-traitement (généraux)

- **Outil recommandé** : Canva (modèles « Story Instagram » 1080×1920, « Post Instagram »
  1080×1350, « Couverture Facebook » 1200×630) ou CapCut (photos + texte).
- **Police** : Spline Sans ou Inter, grasse (font-weight 700-900).
- **Couleur du texte** : blanc sur le vert émeraude, ou vert foncé (#059669) sur fond
  clair. Contraste ≥ 4.5:1 (vérifier).
- **Taille texte** : ≥ 44 px (touch targets / lisibilité mobile).
- **Logo Lumoo** : toujours présent (haut à droite ou centré), taille min 80 px.
- **Liseré Mali** : fin liseré vert #14B53A / jaune #FCD116 / rouge #CE1126 en bas
  (usage ponctuel, culturel).
- **Ne jamais mettre Moov Money** dans le texte des visuels.
- **Ne jamais afficher de visage de client réel** sans accord écrit.
- **Test sur téléphone** : vérifier la lisibilité du texte sur un petit écran (375 px)
  avant diffusion.

## Points à valider par le propriétaire

- [ ] Choisir le style de base (flat illustration chaleureuse OU photo réaliste
      gourmande) → à appliquer de manière cohérente à tous les visuels.
- [ ] Vérifier que les produits cités dans les visuels (riz, huile Dinor, oignons,
      gombo, NIDO) sont bien ceux en stock et visibles sur lumoo.ml.
- [ ] Confirmer la zone de livraison (« Bamako » vs « Bamako et environs ») pour les
      visuels de lancement.
- [ ] Choisir l'outil de post-traitement (Canva / CapCut / autre).
- [ ] Valider le logo Lumoo à utiliser dans les visuels (fichier vectoriel PNG/SVG).
