# Vidéo promo Lumoo : « Ton marché arrive chez toi » (appli, version du 2026-12-08)

*Format vertical 9:16 (1080 × 1920), TikTok, Reels et statut WhatsApp. Montage dans CapCut.
Deux versions : **longue (40 s)** et **courte (15 s)**. Rien n'est publié : relecture d'abord.*

## Ce qui a été vérifié dans le projet (2026-12-08)

| Élément | Source | Ce qu'on peut montrer |
|---|---|---|
| WhatsApp Lumoo | `packages/core/src/utils/format.ts` (`LUMOO_WHATSAPP = '22384007200'`) | **+223 84 00 72 00**, lien `wa.me/22384007200` |
| Connexion | `apps/mobile/src/components/phone-verification.tsx` | « Recevoir le code sur WhatsApp », code à **6 chiffres**, pas de mot de passe |
| Nouveau compte | `client-name-modal.tsx` | « Ton compte est créé. Indique ton prénom et ton nom… » |
| Adresses | ETAT_PROJET (2026-12-07), écran Compte et commande | Maison, Bureau, Famille, avec position GPS |
| Paiement | `PaymentMethodSeeder.php` | Orange Money, Moov Money, Wave, Paiement à la livraison |
| Confirmation | `apps/mobile/src/app/checkout.tsx` | « Commande réussie ! », « Numéro de commande et code de suivi » (LUM-…), « Code de livraison » (4 chiffres), « Garde ce code : tu le donnes au livreur à la réception. », bouton « Confirmer par WhatsApp » |
| Suivi | `apps/mobile/src/app/suivi.tsx` | Étapes En attente → Confirmée → En préparation → En livraison → Livrée ; « Livreur assigné » avec son numéro |

**À ne pas montrer ni dire :**
- le paiement en ligne (« Payer en ligne », NG Pay) : pas encore actif ;
- aucun prix, aucun délai de livraison, aucuns frais de livraison : rien de tout ça n'est fixé dans le projet ;
- aucun nombre de clients ou de produits ;
- « Disponible sur le Play Store » : l'appli **n'y est pas encore** (Sprint 5). Voir le choix d'appel à l'action plus bas.

**Attention au suivi :** avec le seul numéro LUM-…, l'écran Suivi affiche les étapes et le détail
de la commande. Le nom et le numéro du livreur ne s'affichent que si on est **connecté** (onglet
Commandes, détail de la commande). Pour le plan du livreur, filmer donc avec un compte connecté.

---

## Accroche choisie (0 à 3 s)

> **« Le marché, sans bouger de chez toi. »**

À l'image : un panier de légumes frais (tomates, oignons, gombo) posé devant une porte, puis cut
immédiat sur le téléphone. Texte à l'écran en gros dès la première image : **« Ton marché… chez toi ? »**

Accroches de rechange à tester (à choisir par la personne) :
- B. « Tabaski, rentrée, fin du mois : et si le marché venait à toi ? »
- C. « Ta maman à Bamako, toi à Paris : tu fais ses courses d'ici. » (angle diaspora, numéros étrangers acceptés)

---

## 1. Version longue : 40 secondes

| n° | Durée | Ce qu'on voit | Texte à l'écran | Voix off (français) |
|---|---|---|---|---|
| 1 | 0–3 s | **Scène à filmer** : panier de légumes frais posé sur un pas de porte, lumière du matin. Une main ouvre la porte et le ramasse. | **Ton marché… chez toi ?** | « Le marché, sans bouger de chez toi. » |
| 2 | 3–7 s | **Capture C1** : accueil de l'appli, défilement lent des catégories et des produits (légumes, épicerie). Logo Lumoo en haut. | **Lumoo : le marché en ligne** | « Voici Lumoo, ton marché en ligne au Mali. » |
| 3 | 7–12 s | **Capture C2** : écran de connexion, on tape un numéro (numéro de test, jamais un vrai client) puis « Recevoir le code sur WhatsApp ». **Capture C3** : saisie du code à 6 chiffres. | **Pas de mot de passe. Ton numéro + un code WhatsApp** | « Pas de mot de passe : ton numéro, un code sur WhatsApp, et c'est parti. » |
| 4 | 12–14 s | **Capture C4** : fenêtre « Ton compte est créé », prénom et nom remplis. | **Compte créé tout seul** | « Nouveau ? Ton compte se crée tout seul. » |
| 5 | 14–19 s | **Capture C5** : ajout de 3 produits au panier (bouton Ajouter), le compteur du panier monte. **Capture C6** : le panier ouvert. | **Tu remplis ton panier** | « Tu choisis tes produits… » |
| 6 | 19–23 s | **Capture C7** : choix de l'adresse enregistrée (Maison, Bureau, Famille), on touche « Famille ». Position GPS visible. | **Maison, Bureau, Famille : tes adresses sont enregistrées** | « …tu choisis l'adresse : la maison, le bureau, ou chez la famille. » |
| 7 | 23–27 s | **Capture C8** : écran « Mode de paiement » avec Orange Money, Moov Money, Wave, Paiement à la livraison. Le doigt touche un moyen. | **Orange Money · Moov Money · Wave · ou à la livraison** | « Tu paies par Orange Money, Moov Money, Wave, ou à la livraison. » |
| 8 | 27–31 s | **Capture C9** : « Commande réussie ! » : numéro LUM-… avec l'icône copier (on la touche), et le bloc « Code de livraison » à 4 chiffres. Zoom sur le code. | **Ton numéro LUM-… + ton code secret à 4 chiffres** | « Tu reçois ton numéro de commande et ton code de livraison. Ce code, tu le donnes au livreur seulement quand tu reçois tes courses. » |
| 9 | 31–35 s | **Capture C10** : écran Suivi, la barre d'étapes (En attente → Confirmée → En préparation → En livraison). **Capture C11** (compte connecté) : « Livreur assigné » avec son nom et son numéro. | **Tu suis ta commande, étape par étape** | « Tu suis ta commande, et tu vois qui te livre. » |
| 10 | 35–37 s | **Scène à filmer** : à la porte, la personne montre son code au livreur (code fictif), le livreur remet le sac. Étape « Livrée » en incrustation. | **Livrée ✅** | « Livré chez toi. » |
| 11 | 37–40 s | **Écran de fin** : fond vert émeraude `#16a34a`, logo Lumoo, bouton vert WhatsApp `#25D366` avec **+223 84 00 72 00**, fine bande vert-jaune-rouge en bas. | **Commande sur Lumoo** / **WhatsApp : +223 84 00 72 00** / ligne « appli » à choisir (voir plus bas) | « Lumoo : ton marché, chez toi. Écris-nous sur WhatsApp au 84 00 72 00. » |

Durée de parole : environ 95 mots, soit un débit calme et clair pour 40 s.

### Voix off complète (à lire d'une traite, puis à couper dans CapCut)

```
Le marché, sans bouger de chez toi.
Voici Lumoo, ton marché en ligne au Mali.
Pas de mot de passe : ton numéro, un code sur WhatsApp, et c'est parti.
Nouveau ? Ton compte se crée tout seul.
Tu choisis tes produits… tu choisis l'adresse : la maison, le bureau, ou chez la famille.
Tu paies par Orange Money, Moov Money, Wave, ou à la livraison.
Tu reçois ton numéro de commande et ton code de livraison.
Ce code, tu le donnes au livreur seulement quand tu reçois tes courses.
Tu suis ta commande, et tu vois qui te livre.
Livré chez toi.
Lumoo : ton marché, chez toi. Écris-nous sur WhatsApp au 84 00 72 00.
```

### Variante bambara (suggestion, **à faire valider par un locuteur**)

Je ne propose que des formules courtes ; tout le reste reste en français. Ne rien publier en bambara
sans relecture par un locuteur natif (orthographe officielle avec ɛ, ɔ, ɲ, ŋ).

| Où | Proposition | Sens voulu |
|---|---|---|
| Plan 1, avant l'accroche | « I ni ce ! » | Salutation (« bonjour / merci ») |
| Plan 1, accroche | « Sugu bɛ na i fɛ so ! » | « Le marché vient chez toi ! » |
| Plan 11, fin | « Lumoo : a ka nɔgɔn ! » | « Lumoo : c'est facile ! » |
| Plan 11, fin | « Aw ni ce ! » ou « K'an bɛn ! » | « Merci à vous ! » / « À bientôt ! » |

Option : une 2ᵉ piste voix off entièrement en bambara, écrite et dite **par un locuteur**, à partir
du texte français ci-dessus. Je ne la rédige pas moi-même.

### Sous-titres prêts à coller (version longue)

Format SRT : à importer dans CapCut (Texte > Sous-titres automatiques, ou Importer des sous-titres),
puis ajuster au calage réel de la voix.

```
1
00:00:00,000 --> 00:00:03,000
Le marché, sans bouger de chez toi.

2
00:00:03,000 --> 00:00:07,000
Voici Lumoo, ton marché en ligne au Mali.

3
00:00:07,000 --> 00:00:12,000
Pas de mot de passe : ton numéro,
un code sur WhatsApp, et c'est parti.

4
00:00:12,000 --> 00:00:14,000
Nouveau ? Ton compte se crée tout seul.

5
00:00:14,000 --> 00:00:19,000
Tu choisis tes produits…

6
00:00:19,000 --> 00:00:23,000
…et l'adresse : maison, bureau,
ou chez la famille.

7
00:00:23,000 --> 00:00:27,000
Orange Money, Moov Money, Wave,
ou paiement à la livraison.

8
00:00:27,000 --> 00:00:31,000
Ton numéro de commande + ton code de livraison.
Le code, seulement au livreur, à la réception.

9
00:00:31,000 --> 00:00:35,000
Tu suis ta commande
et tu vois qui te livre.

10
00:00:35,000 --> 00:00:37,000
Livré chez toi.

11
00:00:37,000 --> 00:00:40,000
Lumoo : ton marché, chez toi.
WhatsApp : +223 84 00 72 00
```

---

## 2. Version courte : 15 secondes

Pour le statut WhatsApp (limite 30 s par statut, donc tient en un seul) et un TikTok rapide.
Pas de plan de connexion : on va droit au but.

| n° | Durée | Ce qu'on voit | Texte à l'écran | Voix off |
|---|---|---|---|---|
| 1 | 0–2 s | Scène : panier de légumes devant la porte (même plan que la version longue). | **Ton marché… chez toi ?** | « Le marché, sans bouger de chez toi. » |
| 2 | 2–5 s | **C5** accéléré : 3 produits ajoutés au panier. | **Tu choisis** | « Tu choisis… » |
| 3 | 5–8 s | **C8** : écran « Mode de paiement ». | **Orange Money · Moov Money · Wave · à la livraison** | « …tu paies comme tu veux… » |
| 4 | 8–11 s | **C9** : « Commande réussie ! », zoom sur le code de livraison. | **Ton code à 4 chiffres, seulement au livreur** | « …et tu donnes ton code au livreur, chez toi. » |
| 5 | 11–15 s | Écran de fin vert émeraude, bouton WhatsApp `#25D366`. | **Lumoo** / **WhatsApp : +223 84 00 72 00** | « Lumoo. Écris-nous au 84 00 72 00. » |

### Sous-titres prêts à coller (version courte)

```
1
00:00:00,000 --> 00:00:02,000
Le marché, sans bouger de chez toi.

2
00:00:02,000 --> 00:00:05,000
Tu choisis…

3
00:00:05,000 --> 00:00:08,000
…tu paies comme tu veux…

4
00:00:08,000 --> 00:00:11,000
…ton code de livraison, seulement au livreur.

5
00:00:11,000 --> 00:00:15,000
Lumoo — WhatsApp : +223 84 00 72 00
```

---

## 3. Appel à l'action : à choisir selon la date de publication

| Situation au moment de publier | Texte de fin |
|---|---|
| Appli **pas encore** sur le Play Store (cas au 2026-12-08) | « Bientôt sur Android. Écris-nous sur WhatsApp : +223 84 00 72 00 » |
| Appli publiée sur le Play Store | « Télécharge Lumoo sur Google Play » + logo officiel Google Play + WhatsApp |
| Nouveau site en ligne (lumoo.ml branché sur la nouvelle API) | ajouter « lumoo.ml » sous le numéro |

À noter : au 2026-12-08, lumoo.ml affiche encore l'**ancienne version** du site (ETAT_PROJET).
Ne pas renvoyer vers le site dans une vidéo qui montre les nouveautés (connexion par code WhatsApp,
adresses, suivi LUM-) tant qu'il n'est pas mis à jour.

---

## 4. Liste des captures à filmer sur le téléphone, dans l'ordre

Filmer en **enregistrement d'écran** Android (vertical, 1080 × 1920 si possible), luminosité au
maximum, mode Ne pas déranger, batterie et heure propres. Utiliser un **compte de test** et des
données fictives : aucun vrai nom, numéro ou adresse de client. Paiement : choisir un moyen
**manuel** ou « Paiement à la livraison », ne jamais toucher « Payer en ligne ».

1. **C1 Accueil** : ouvrir l'appli, défiler doucement les catégories puis quelques produits avec photo (légumes, riz, huile). 5 s de rush.
2. **C2 Connexion** : écran de connexion, taper un numéro de test, toucher « Recevoir le code sur WhatsApp ».
3. **C3 Code** : saisir le code à 6 chiffres (en local, le code de développement suffit).
4. **C4 Nouveau compte** : avec un numéro jamais utilisé, la fenêtre « Ton compte est créé », taper un prénom et un nom fictifs.
5. **C5 Ajout au panier** : ajouter 3 produits, bien montrer le compteur du panier qui monte.
6. **C6 Panier** : ouvrir le panier avec les 3 produits (ne pas cadrer serré sur les prix si on veut une vidéo durable).
7. **C7 Adresse** : à la commande, la liste des adresses enregistrées Maison, Bureau, Famille (les créer avant dans Compte), choisir « Famille », montrer la position GPS.
8. **C8 Paiement** : l'écran « Mode de paiement » avec les 4 moyens, toucher l'un d'eux. Vérifier qu'aucun bouton « Payer en ligne » n'est à l'image.
9. **C9 Confirmation** : « Commande réussie ! », le numéro LUM-…, toucher l'icône copier (le message « copié » doit apparaître), puis le bloc « Code de livraison » et la phrase « Garde ce code… ».
10. **C10 Suivi** : ouvrir Suivi, coller le numéro LUM-…, montrer la barre d'étapes. Pour voir les étapes avancer, faire passer la commande à Confirmée, puis En préparation, puis En livraison depuis l'espace admin entre deux prises.
11. **C11 Livreur** : connecté avec le compte client, onglet Commandes, détail de la commande, bloc « Livreur assigné » avec nom et numéro (livreur de test).
12. **C12 Livrée** : l'étape « Livrée » cochée, après validation du code par le livreur de test.

**Scènes à filmer en vrai (téléphone, vertical) :**
- S1 : panier de légumes frais devant une porte, lumière du matin (accroche).
- S2 : remise du sac au livreur à la porte, la cliente montre son code sur l'écran (code fictif). Visages : uniquement des personnes qui ont donné leur accord.

**À filmer en priorité** (suffisent pour la version 15 s) : **S1**, **C5**, **C8**, **C9**.

---

## 5. Musique et ambiance

- Ambiance : chaleureuse, rythmée sans agresser, 95 à 110 BPM ; guitare et percussions façon
  afro-pop ou mandingue (kora, balafon) pour la touche locale.
- Sources libres de droits :
  - bibliothèque audio de **CapCut** : prendre uniquement les sons marqués utilisables en usage
    **commercial** (Lumoo est une marque) ;
  - **YouTube Audio Library** (studio.youtube.com, onglet Bibliothèque audio), filtrer « Attribution non requise » ;
  - **Pixabay Music** (pixabay.com/music), recherche « afrobeat » ou « african acoustic ».
- Volume : musique à environ 20 % sous la voix, remontée à 60 % sur le plan 10 et l'écran de fin.
- Sons ponctuels : un petit « pop » à chaque ajout au panier (plan 5), un « ding » sur « Commande réussie ! ».

---

## 6. Identité visuelle

- Couleur dominante : vert émeraude `#16a34a` (fond de l'écran de fin, encadrés de texte).
- Vert WhatsApp `#25D366` : **uniquement** pour le bouton WhatsApp de l'écran de fin.
- Drapeau malien (vert `#14B53A`, jaune `#FCD116`, rouge `#CE1126`) : une fine bande en bas de l'écran de fin, rien de plus.
- Texte à l'écran : police grasse et arrondie (dans CapCut, une police proche d'Inter ou Montserrat en Bold/Black), blanc sur fond vert, ou vert foncé sur blanc. Jamais de texte clair sur fond clair.
- Garder les textes dans la zone centrale : TikTok et Reels cachent le bas (environ 20 %) et la droite (boutons). Les sous-titres se placent un peu au-dessus du tiers inférieur.
- Exporter léger pour la data : 1080p, 30 i/s ; si le fichier dépasse 15 Mo pour le statut WhatsApp, exporter en 720p.

---

## 7. Montage dans CapCut, pas à pas

1. **Nouveau projet** > importer les rushs dans l'ordre (S1, C1 à C12, S2). Format : **9:16**.
2. **Couper** chaque capture à la durée du tableau (outil Diviser, puis Supprimer). Les écrans un peu
   longs (C1, C5) : Vitesse > 1,5× à 2×.
3. **Zooms** sur les captures : Animation > Entrée « Zoom » léger, ou images clés pour un zoom lent
   sur le code LUM-… et le code de livraison (plan 8). Pas de zoom brusque.
4. **Voix off** : Audio > Enregistrer (téléphone près de la bouche, pièce calme), ou importer
   l'enregistrement. Puis Audio > **Réduction du bruit**.
5. **Sous-titres** : Texte > Sous-titres automatiques (langue français), puis corriger mot à mot avec le
   texte de ce fichier (vérifier « Lumoo », « LUM », « Moov », le numéro). Style : police grasse, blanc,
   contour noir ou fond vert `#16a34a`.
6. **Textes à l'écran** (titres du tableau) : Texte > Ajouter un texte, couleur `#16a34a` ou blanc sur
   bandeau vert, animation d'entrée simple (« Fondu » ou « Monter »), 0,3 s.
7. **Transitions** : coupes franches entre captures ; une seule transition douce (« Fondu ») vers l'écran de fin.
8. **Écran de fin** : Ajouter un fond > couleur `#16a34a`, logo Lumoo (fichier du projet), bouton
   arrondi `#25D366` avec le numéro, bande drapeau en bas (3 rectangles fins).
9. **Musique** : Audio > Sons (vérifier usage commercial) ou importer le fichier choisi ; volume 20 %,
   fondu en sortie de 1 s.
10. **Version 15 s** : Dupliquer le projet, garder S1, C5, C8, C9 et l'écran de fin, remplacer la voix
    et les sous-titres par ceux de la version courte.
11. **Export** : 1080p, 30 i/s. Regarder une fois **sans le son** sur un petit téléphone : tout doit se
    comprendre avec les sous-titres seuls.

---

## Hashtags et moment de publication (proposition)

- Hashtags : `#Lumoo #Bamako #Mali #MarchéEnLigne #CoursesEnLigne #LivraisonBamako #OrangeMoney #Wave #MoovMoney #DiasporaMalienne`
- Moment : en semaine le soir, entre 19 h et 21 h (après le travail), ou le samedi matin, jour de
  courses. *Hypothèse à confirmer avec les statistiques de la page Lumoo après les premières publications.*

## 8. Plans d'ambiance générés par IA (Muapi Cinema : Kling, Veo, Seedance)

Option : remplacer les scènes à filmer (S1, S2) ou ajouter des plans d'ambiance par des clips
générés par IA. **Les écrans de l'appli restent de vraies captures** (C1 à C12) : l'IA ne doit pas
montrer une appli qui n'existe pas.

- Outil : [muapi.ai, Cinema](https://muapi.ai/open-generative-ai/cinema) (payant, crédits prépayés ;
  vérifier le prix et les conditions d'usage commercial avant de publier).
- Réglages pour tous les plans : **9:16**, **5 à 8 s**, **1080p**, sans texte ni logo (le texte et le
  logo s'ajoutent dans CapCut : l'IA écrit mal les mots).
- Prompts en anglais : les modèles les comprennent mieux.
- Générer 2 ou 3 essais par plan et garder le plus naturel ; vérifier les mains et les visages.

**Plan IA 1 : accroche, panier devant la porte** (remplace S1, plan 1)
```
Vertical 9:16 cinematic shot, early morning in a residential courtyard in Bamako, Mali. A woven basket full of fresh vegetables — tomatoes, onions, okra, green peppers, mangoes — sits on the doorstep of a painted metal door. Warm golden sunrise light, soft shadows, dust particles in the air. Slow dolly-in toward the basket. The door opens and a woman's hand in a colorful wax-print sleeve reaches down and picks up the basket. Natural, realistic, joyful mood, shallow depth of field, emerald green accents in the scene.
```

**Plan IA 2 : le livreur en route** (ambiance, avant le suivi)
```
Vertical 9:16 tracking shot of a delivery rider on a motorbike riding through a lively street in Bamako, Mali, late afternoon. He carries a sealed green delivery bag on the back. Red-earth road, small shops, street vendors, warm sunlight, slight motion blur, smooth gimbal movement following the bike. Realistic, energetic, no text, no logos.
```

**Plan IA 3 : la livraison à la porte** (remplace S2, plan 10)
```
Vertical 9:16 medium shot at the front door of a house in Bamako. A smiling young woman holds her smartphone and shows the screen to a delivery man; he hands her a green grocery bag full of fresh produce. Friendly exchange, natural daylight, warm tones, realistic West African setting, gentle handheld camera, shallow depth of field. Screen content not readable.
```

**Plan IA 4 : ambiance marché** (transition)
```
Vertical 9:16 close-up slow motion of fresh produce at a colorful market stall in Bamako: tomatoes, onions, rice sacks, mangoes, hands arranging them. Vibrant colors with emerald green highlights, warm light, cinematic, realistic, no people's faces in focus, no text.
```

**Negative prompt** (si l'outil a ce champ) :
```
text, letters, watermark, logo, brand names, distorted hands, extra fingers, deformed faces, blurry, low quality, cartoon, snow, European architecture
```

Variante diaspora (accroche C) : dans le plan IA 3, commencer par une personne en France qui
commande sur son téléphone, puis couper vers la livraison chez sa famille à Bamako.

Attention : des personnes et des rues générées par IA peuvent sembler fausses à un public malien.
Préférer les objets (panier, sac, téléphone) ou de vrais plans filmés quand c'est possible.
