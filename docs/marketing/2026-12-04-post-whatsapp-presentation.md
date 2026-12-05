# Post WhatsApp : présentation de Lumoo

*Rédigé le 2026-12-04 par Zeynab (marketing). Rien n'est publié : la personne relit, choisit une
variante et publie elle-même.*

## 0. Ce qui a été vérifié avant d'écrire

| Point | Source | Ce qu'on peut dire |
|---|---|---|
| Catégories | API locale `/api/v1/categories` | Alimentaire, Légumes, Épicerie, Produits laitiers, Produits bébé (5 catégories) |
| Produits | API locale `/api/v1/products` | 18 produits : riz (Royal Umbrella, Libidor, Big Mama, Riz Parfumé Poisson 5 kg), huile Dinor 5 L et 20 L, lait NIDO, Nescafé, thé Lipton, pâtes, couscous, lait infantile Nursie, Cerelac, oignon rouge, gombo |
| Paiement | API locale `/api/v1/payment-methods` | **Orange Money, Wave, paiement à la livraison : activés**. **Moov Money : désactivé** dans les données locales. On ne cite donc pas Moov Money (voir « à confirmer ») |
| WhatsApp | `apps/web/src/components/CartBuilder.tsx`, `WhatsAppButton.tsx`, `ContactForm.tsx` | **+223 84 00 72 00**, lien `https://wa.me/22384007200` |
| Site | `README.md`, `ETAT_PROJET.md`, code | **lumoo.ml** |
| Parcours | `CartBuilder.tsx` | On compose son panier sur le site, on reçoit un numéro de commande et un **code de livraison à 4 chiffres**, puis on confirme par WhatsApp |
| Zone | `packages/core/src/legal/documents.ts`, `Footer.tsx` | « Bamako et environs » (encore entre crochets dans les CGV, donc à confirmer). La liste des villes du formulaire (Sikasso, Kayes, Ségou…) ne prouve pas qu'on y livre |
| Délais, frais | Aucune source fiable | Le site affiche « moins de 24h », mais aucun délai n'est confirmé. **Rien de chiffré dans les textes ci-dessous** |
| Appli mobile | `docs/ETAT_PROJET.md` (Sprint 5) | **Pas encore sur le Play Store**, on n'en parle pas |
| Paiement automatique, SMS | `docs/ETAT_PROJET.md` | Pas livrés, on n'en parle pas |

Attention : le site en ligne (lumoo.ml) tourne encore sur l'ancienne version. Le catalogue et les
moyens de paiement en ligne peuvent légèrement différer de l'API locale. **Ouvrir lumoo.ml sur un
téléphone juste avant de publier** pour vérifier que les produits cités y sont bien.

---

## 1. Les 3 variantes

Toutes les variantes utilisent les mêmes appels à l'action :
- site : **lumoo.ml**
- WhatsApp : **+223 84 00 72 00**, lien **wa.me/22384007200**

### Variante A : courte, pour le statut (environ 300 caractères)

```
🛒 Vos courses livrées chez vous avec Lumoo !

🍚 Riz, huile, lait, thé, produits bébé, oignons…
📲 Faites votre panier sur lumoo.ml
💬 Confirmez sur WhatsApp
💰 Orange Money, Wave ou à la livraison

👉 lumoo.ml
📞 WhatsApp : +223 84 00 72 00
```

### Variante B : moyenne, pour une liste de diffusion ou un message privé

```
Aw ni ce ! 👋

Je vous présente *Lumoo*, le marché en ligne près de chez vous. 🛒

Plus besoin de porter les sacs de riz ou les bidons d'huile sous le soleil : vous faites vos courses depuis votre téléphone, et on vous livre à domicile.

✅ *Au choix* : riz, huile, lait en poudre, café, thé, pâtes, couscous, oignons, gombo, lait et céréales pour bébé…
✅ *Simple* : vous faites votre panier sur lumoo.ml, puis vous confirmez sur WhatsApp
✅ *Sûr* : un code de livraison à 4 chiffres, à donner seulement au livreur quand vous recevez votre commande
✅ *Paiement* : Orange Money, Wave ou en espèces à la livraison

👉 Commandez ici : lumoo.ml
💬 Une question ? Écrivez-nous : wa.me/22384007200

Partagez à la famille et aux voisins 🙏
```

### Variante C : longue, pour les groupes (quartier, famille, travail)

```
Aw ni ce tout le monde ! 👋🏾

Petite présentation pour ceux qui ne connaissent pas encore *Lumoo* 🛒💚

*Lumoo, c'est quoi ?*
Un marché en ligne au Mali. Vous choisissez vos produits sur votre téléphone, et on vous les apporte à la maison. Fini les allers-retours au marché quand on manque de temps.

*Qu'est-ce qu'on trouve ?*
🍚 Riz en sac (Royal Umbrella, Libidor, Big Mama…)
🫗 Huile Dinor en 5 L et 20 L
🥛 Lait NIDO, café, thé Lipton
🍝 Pâtes, couscous
🧅 Oignons, gombo
👶 Lait infantile et Cerelac pour bébé
Tout ce qu'il faut pour le riz au gras du dimanche ou le sac du mois 😉

*Comment commander ?*
1️⃣ Allez sur *lumoo.ml*
2️⃣ Remplissez votre panier
3️⃣ Confirmez votre commande sur WhatsApp
4️⃣ Gardez votre *code de livraison* (4 chiffres) : vous le donnez au livreur à la réception, c'est votre garantie

*Comment payer ?*
💳 Orange Money ou Wave
💵 Ou en espèces à la livraison

📍 Livraison à Bamako *(zone à confirmer)*

👉 Site : lumoo.ml
💬 WhatsApp : +223 84 00 72 00 (wa.me/22384007200)

Merci de partager avec ceux qui pourraient en avoir besoin 🙏💚
```

Remarques sur les variantes :
- La ligne « 📍 Livraison à Bamako *(zone à confirmer)* » de la variante C doit être **corrigée ou
  retirée** avant publication : ne pas laisser la mention « à confirmer » dans le texte publié.
- Les mots entre `*astérisques*` passent en gras sur WhatsApp.
- Si Moov Money est réactivé, ajouter « Moov Money » dans la ligne paiement des trois variantes.

---

## 2. Visuel pour le statut (proposition, pas de création d'image)

**Format** : image verticale 1080 × 1920 px (9:16), en JPG léger (moins de 300 Ko) pour les
téléphones en 3G.

**Ce qu'il montre** :
- en haut, fond dégradé vert `#22c55e` vers émeraude `#16a34a` / `#059669`, logo Lumoo en blanc ;
- au centre, une **vraie photo** de panier de courses posé sur une natte ou une table : sac de riz,
  bidon d'huile Dinor, boîte de lait NIDO, oignons. Photo prise par l'équipe ou photos produits du
  catalogue en détouré. Pas de photo de vrai client sans son accord écrit ;
- en bas, une bande blanche avec les logos Orange Money et Wave (logos officiels, à utiliser selon
  leurs règles de marque), puis un gros bouton vert WhatsApp `#25D366` « Commander sur WhatsApp ».

**Texte sur l'image** (gros, lisible, 3 lignes maximum au centre) :
> **Vos courses livrées chez vous**
> Riz • Huile • Lait • Produits bébé
> **lumoo.ml**

Et dans le bouton du bas : « 💬 +223 84 00 72 00 ».

**Touche Mali** : un fin liseré vert `#14B53A`, jaune `#FCD116` et rouge `#CE1126` tout en bas de
l'image, rien de plus.

**Règles** :
- texte en blanc sur le vert, ou en vert foncé sur le blanc (contraste suffisant) ;
- le vert WhatsApp `#25D366` sert uniquement au bouton WhatsApp ;
- garder 250 px de marge vide en haut et en bas : WhatsApp y affiche le nom et la barre de réponse.

Outil gratuit possible : Canva (modèle « Story Instagram », 1080 × 1920) ou CapCut (photo + texte).

---

## 3. Quand publier et comment diffuser

Les horaires ci-dessous sont des **hypothèses de départ**, tirées des habitudes courantes (pause de
midi, soirée à la maison). Aucune statistique Lumoo ne les confirme encore : on les ajuste après deux
ou trois semaines d'essai.

| Canal | Meilleur moment (hypothèse) | Pourquoi |
|---|---|---|
| Statut (variante A + visuel) | **7 h – 8 h 30** ou **19 h – 21 h** | Le statut reste 24 h : un statut le matin est vu toute la journée |
| Liste de diffusion (variante B) | **18 h – 20 h** en semaine | On prépare le repas et les courses du lendemain |
| Groupes (variante C) | **Vendredi après la prière ou samedi matin** | On prépare les courses du week-end et du mois |
| Fin de mois | Du 25 au 5 | Période des salaires : le moment du « sac du mois » (riz, huile, lait) |

**Conseils de diffusion** :

1. **Statut** : publier l'image d'abord, puis la variante A en statut texte ou en légende. Republier
   un statut différent 2 ou 3 fois par semaine (un produit, puis le mode de paiement, puis le code de
   livraison), pas tous les jours, pour ne pas lasser.
2. **Liste de diffusion** (WhatsApp Business) : le message n'arrive que chez les personnes qui ont
   enregistré le numéro +223 84 00 72 00. Commencer par les proches et les anciens clients qui ont
   déjà écrit. Ne jamais ajouter de numéros achetés ou récupérés sans accord.
3. **Groupes de quartier, de famille, de travail** :
   - demander d'abord à l'administrateur du groupe s'il accepte une présentation ;
   - publier **une seule fois** la variante C, puis répondre aux questions ;
   - ne pas relancer dans le même groupe avant deux semaines ;
   - jamais de transfert en chaîne (« partagez à 10 groupes »).
4. **Envoyer le lien en clair** (lumoo.ml) : il est court, facile à retenir et s'ouvre sans
   application. Le lien wa.me ouvre directement la discussion.
5. **Répondre vite** : un message reçu le soir doit avoir une réponse le soir même si possible.
6. **Image légère** : la vidéo coûte cher en data. Pour cette première présentation, l'image suffit.

Hashtags : sur WhatsApp ils ne servent à rien. Si le même texte est repris sur Facebook :
`#Lumoo #Bamako #Mali #CoursesEnLigne #LivraisonBamako #MadeInMali`

---

## 4. Points à confirmer par le propriétaire

**Avant toute publication** :
- [ ] **Zones de livraison** : Bamako seulement ? Quels quartiers, quelles communes ? Kati,
      Kalaban Coro, Senou… ? (Les CGV écrivent « [Bamako] et environs » entre crochets.)
- [ ] **Frais de livraison** : montant, gratuité à partir d'un montant ? Rien dans le code.
- [ ] **Délai de livraison** : le site annonce « en moins de 24h ». Est-ce vrai partout et tous les
      jours ? Si oui, on peut l'ajouter aux variantes ; sinon, à retirer du site.
- [ ] **Horaires** : jours et heures de livraison, heures de réponse sur WhatsApp.
- [ ] **Moov Money** : désactivé dans les données. Réellement indisponible, ou oubli ?
- [ ] **Catalogue en ligne** : les produits cités (riz, huile Dinor, NIDO, Cerelac, oignons, gombo)
      sont-ils bien visibles et en stock sur **lumoo.ml** ? Le gombo est noté « non publié » côté
      ancienne base dans `ETAT_PROJET.md`.
- [ ] **Légumes** : seulement oignon et gombo aujourd'hui. Les textes ne promettent pas plus ; si
      d'autres légumes arrivent, on pourra le dire.
- [ ] **Catalogue WhatsApp Business** : le bouton du site ouvre `wa.me/c/22384007200` (catalogue).
      Est-il rempli et à jour ? Sinon, n'utiliser que `wa.me/22384007200`.
- [ ] **Code de livraison sur le site en ligne** : il existe dans la nouvelle version. Vérifier que
      l'ancienne version en ligne l'affiche aussi, sinon retirer la ligne « code de livraison » des
      variantes B et C jusqu'à la mise en ligne.
- [ ] **Prix** : volontairement absents des textes. Si on veut citer un prix (ex. huile Dinor 5 L),
      vérifier d'abord le prix affiché sur lumoo.ml le jour même.

**Mots en bambara, à faire valider par un locuteur** :
- « **Aw ni ce** » (variantes B et C) : salutation à plusieurs personnes, sens « bonjour à vous /
  merci à vous ». *À faire valider par un locuteur* (orthographe et usage pour une salutation écrite
  dans un groupe).
