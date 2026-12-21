# Contrat d'API Lumoo — v1

Référence commune entre le back-end Laravel (`apps/api/laravel`) et les clients
(`packages/core`, utilisé par `apps/web` et `apps/mobile`).
**Toute route ajoutée ou modifiée doit être reportée ici dans le même commit.**

Légende : ✅ implémentée et testée · 🔲 à faire (le front l'appelle déjà)

---

## 1. Règles générales

| Sujet | Règle |
|---|---|
| Base | `{API_URL}/api/v1` — en local `http://localhost:8091/api/v1` |
| Format | JSON, clés en `snake_case`. Le core convertit en camelCase (`packages/core/src/services/mappers.ts`). |
| En-têtes envoyés | `Accept: application/json`, `X-Requested-With: XMLHttpRequest` |
| Réponse simple | `{ "data": { … } }` |
| Liste paginée | `{ "data": [ … ], "meta": { "current_page", "last_page", "per_page", "total" }, "links": { … } }` |
| Identifiants | Entiers pour utilisateurs, produits, catégories, publicités. Texte pour les commandes (`LUM-XXXXXX`) et les moyens de paiement (`wave`, `orange_money`…). |
| Montants | Entiers en FCFA. **Toujours calculés par le serveur.** |
| Dates | ISO 8601 (`2026-12-03T10:15:00.000000Z`) |

### Connexion (Laravel Sanctum)

- **Web** : session par cookie. Le front appelle d'abord `GET /sanctum/csrf-cookie`
  (hors préfixe `/api/v1`), puis renvoie le cookie `XSRF-TOKEN` dans l'en-tête `X-XSRF-TOKEN`.
  Requêtes avec `credentials: 'include'`. Le domaine du site doit figurer dans `SANCTUM_STATEFUL_DOMAINS`
  et dans `CORS_ALLOWED_ORIGINS`.
- **Mobile** : le client envoie `device_name` à la connexion ou à l'inscription et reçoit un `token`.
  Ensuite : `Authorization: Bearer {token}`.

### Codes d'erreur

| Code | Signification | Réaction du front |
|---|---|---|
| 401 | Non connecté / jeton expiré | Le core vide l'utilisateur (`onUnauthorized`) |
| 403 | Rôle insuffisant (vérifié avant la recherche de l'élément : un non-admin reçoit 403, jamais 404, sur `/admin/…/{id}`) | Message `message` |
| 404 | Introuvable — `{"message":"Élément introuvable."}` | Selon l'écran |
| 419 | Jeton CSRF expiré (web) | Le core recharge le cookie et rejoue la requête une fois |
| 422 | Validation — `{"message", "errors": {"champ": ["…"]}}` | Message affiché sous le champ (`ApiError.field()`) |
| 423 | Compte bloqué | Session fermée, message « compte bloqué » |
| 429 | Trop de requêtes | `{message, retry_after}` en français : « Trop de demandes. Réessayez dans N min. » (en-tête `Retry-After` en secondes). Certaines routes ont leur propre message (codes WhatsApp, suivi). |
| 5xx | Erreur serveur | Message générique ; les GET sont réessayés 2 fois |

### Limites de fréquence

| Nom | Limite | Routes |
|---|---|---|
| `api` | 120 / min par utilisateur ou IP | toutes |
| `auth` | 5 / min par identifiant normalisé (e-mail en minuscules, ou numéro `+223XXXXXXXX`) + IP ; 20 / min par IP. En plus, dans `/auth/login` : **10 échecs / 15 min par identifiant toutes IP confondues** (seuls les échecs comptent ; 429 « Trop de tentatives de connexion pour cet identifiant… »). Ces échecs (e-mail ET numéro vérifié du compte) sont remis à zéro par une connexion réussie, une **réinitialisation du mot de passe** et une **connexion par code WhatsApp** ; les deux dernières vident aussi la limite 5 / min (identifiant + IP) de l'IP qui les fait. Identifiant bloqué : seul un **appareil connu** du compte (`device_trust` / cookie `lumoo_device`, voir `POST /auth/login`) peut encore essayer, 5 échecs / 15 min par appareil | connexion, inscription, changement de mot de passe |
| `password-forgot` | 3 / min par (e-mail, IP) ; 10 / min par IP. Compteurs propres : la connexion n'y touche pas (et inversement) | mot de passe oublié |
| `password-reset` | 5 / min par (e-mail, IP) ; 20 / min par IP | nouveau mot de passe avec le jeton du mail |
| `email-confirm` | 10 / min par (compte du lien, IP) | page et bouton du lien de confirmation d'e-mail |
| `uploads` | 30 / min | envoi d'images |
| `addresses` | 30 / min par compte | carnet d'adresses (`/auth/me/addresses`) |
| `orders` | 10 / min et 60 / h par compte ou IP | passage de commande |
| `track` | 10 / min par IP ; essais **avec code** : 30 / h par numéro de commande (toutes IP) — les consultations sans code n'y comptent pas | suivi par numéro (en plus : 5 codes faux par commande, voir `/orders/track`) |
| `deliveries` | 20 / min par livreur | validation de livraison |
| `contact` | 3 / min et 10 / h par IP | formulaire de contact |
| `contact-reply` | 10 / min par admin | réponse par e-mail |
| `devices` | 10 / min par IP | jeton push |
| `phone-send` | 10 / min et 30 / h par IP (large : NAT des opérateurs mobiles) ; dans la route : code récent non remplacé (60 s), 5 / h par couple (numéro, IP), 10 / jour par numéro | envoi d'un code WhatsApp |
| `phone-verify` | 10 / min par IP (+ 5 essais par code) | connexion par code, vérification du numéro du profil |

### Rôles

`client` (par défaut), `livreur`, `admin`. Le rôle et le blocage ne sont **jamais** modifiables
par l'utilisateur lui-même ; seul un admin les change (`PATCH /admin/users/{id}`).

---

### Console d'administration

Les routes `/admin/*` n'acceptent que la console (`ADMIN_ORIGINS`, à défaut les adresses `office.` de
`CORS_ALLOWED_ORIGINS`), avec une session à elle : cookies `<session>-console` et `XSRF-TOKEN-CONSOLE`.
- Admin qui se connecte par cookie hors de la console : 403. Client ou livreur dans la console : 403.
- Session admin utilisée hors de la console : 401, la session est fermée.
- Jeton mobile sur `/admin/*` : 403, même pour un admin.

## 2. Objets

### User
```json
{ "id": 1, "name": "Awa Traoré", "email": "awa@example.com", "phone": "+22370112233",
  "phone_verified": true, "has_password": true, "role": "client", "avatar": "http://localhost:8091/storage/images/avatar/….webp",
  "blocked": false, "address": "", "city": "", "gps_lat": null, "gps_lng": null,
  "addresses": [{ "id": 3, "label": "Maison", "address": "Badalabougou, rue 12", "city": "Bamako",
                  "gps_lat": null, "gps_lng": null, "is_default": true }],
  "created_at": "…" }
```

- `addresses` : **carnet d'adresses de livraison**, présent seulement quand le compte se lit lui-même
  (`/auth/me`, connexion, routes `/auth/me/addresses`) ; jamais dans les listes admin. Adresse par défaut
  en premier, puis ordre d'ajout. 10 adresses au plus. Dès qu'il y a une adresse, **exactement une** est
  `is_default` ; elle est recopiée dans `address`, `city`, `gps_lat`, `gps_lng` du compte (et inversement :
  `PATCH /auth/me` qui change l'adresse ou la ville met à jour l'adresse par défaut, ou la crée si le carnet
  est vide ; une adresse vidée depuis le profil retire l'adresse par défaut du carnet).

- `email` : `null` pour un compte créé par code WhatsApp (il peut en ajouter un par `PATCH /auth/me`, après confirmation par lien).
- `pending_email` : adresse ajoutée depuis le profil, **en attente** du clic sur le lien de confirmation (sinon `null`). Elle n'ouvre rien (ni connexion, ni mot de passe oublié) tant qu'elle n'est pas confirmée.
- `phone` : tout numéro valide est **enregistré au format international sans espace** (`+22370000301`, `+33612345678`). Le Mali est le pays par défaut : 8 chiffres sans indicatif sont maliens (« 70000301 », « +223 70 00 03 01 »). Un numéro d'un autre pays s'écrit avec son indicatif (« +33 6 12 34 56 78 » ou « 0033… », 8 à 15 chiffres indicatif compris) ; un numéro +223 a toujours 8 chiffres après l'indicatif. Un texte non valide est gardé tel quel. Règles : `App\Support\PhoneNumber::normalize` ; affichage : `formatPhone` côté clients (`packages/core/src/utils/phone.ts`, liste des pays proposés). Les numéros déjà en base ont été normalisés par la migration `2026_12_07_000001_normalize_phone_numbers` (réversible).
- `name` — **format** (inscription, profil, admin, livreurs, contact) : 2 à 120 caractères. Le nom est d'abord **normalisé** (NFKC : lettres pleine chasse ou mathématiques → lettres ordinaires ; tout blanc — retour à la ligne, U+2028/2029, espace insécable ou idéographique — → une espace) et **enregistré normalisé**. Puis : mots de lettres (au plus 2 diacritiques par lettre), séparés par une espace ou par `-`, `'`, `’` (éventuellement entourés d'une espace), un point en fin de mot (« M. Traoré ») ; **une seule écriture par mot**, latine, arabe ou N'Ko (« Moussa محمد » accepté ; « Аwa » avec un A cyrillique, du grec, ou un mot mêlant deux écritures refusés). Chiffres, crochets, `/`, `:`, ou un point collé à une lettre (« site.com ») → 422 « Le nom ne peut contenir que des lettres, des espaces et les signes - ' . ». Un nom déjà enregistré hors format (anciens comptes, import) reste lisible et peut être renvoyé **inchangé** par le profil ou l'admin sans erreur. `POST /auth/phone/login` : un `name` hors format est ignoré (compte créé avec « Client Lumoo »), il ne bloque pas la connexion. Dans les e-mails, toute donnée saisie (nom, objet) est neutralisée (`App\Support\MailText` : ni Markdown, ni lien — tout `.` entre deux lettres/chiffres devient `[.]`, `:` collé à un mot devient `[:]`, sans « \ » dans la partie texte). Aucun nom dans un mail envoyé à une adresse **non vérifiée** (confirmation d'e-mail : « Bonjour, »). Réponse au formulaire de contact : objet neutralisé (80 caractères), le message du visiteur n'est **plus cité**.
- `phone_verified` : le numéro a été prouvé par un code WhatsApp ; il est alors au format `+223XXXXXXXX`.
  **Un numéro n'appartient à un compte qu'une fois vérifié** : un même numéro peut être saisi sur
  plusieurs comptes, mais vérifié sur un seul (index unique partiel `users_verified_phone_unique`).
  Tout changement du numéro (profil, admin) retire la vérification.
- `has_password` : `false` pour un compte créé par code (mot de passe aléatoire, inutilisable).

### Product
```json
{ "id": 3, "name": "Riz 25kg", "slug": "riz-25kg-3", "price": 15000, "promo_price": 14000, "unit": "sac",
  "category_id": 1, "category": { "id": 1, "name": "Alimentaire", "slug": "alimentaire" },
  "image_url": "…", "image_thumb_url": "…-400.webp", "labels": ["Top"], "stock_quantity": 40,
  "bg_color": "#F0FDF4", "in_stock": true, "published": true, "is_popular": true, "description": "…",
  "created_at": "…" }
```

> **`image_thumb_url`** (lecture seule) : copie WebP de 400 px de la photo, pour les vignettes
> (cartes, panier). `null` si la photo est externe (Unsplash…) ou si la copie n'existe pas encore.
> Créée à chaque envoi de photo ; pour les photos déjà en place :
> `php artisan images:thumbnails`. Le client garde `image_url` pour la grande image.
>
> **`slug`** (lecture seule) : adresse de la page produit sur la boutique, `/produit/{slug}`
> (nom + identifiant). Seul l'identifiant final compte : une adresse au nom périmé est redirigée (301).
>
> **Référencement** (hors `/api/v1`, sans session) : `GET /seo/produit/{slug}` renvoie la page de la
> boutique avec titre, description, aperçu WhatsApp/Facebook et données structurées du produit
> (404 `noindex` si absent ou non publié) ; `GET /seo/sitemap.xml` le plan du site (accueil +
> produits publiés). Caddy y envoie `lumoo.ml/produit/…` et `lumoo.ml/sitemap.xml`.

### Category · Ad · PaymentMethod
```json
{ "id": 1, "name": "Alimentaire", "slug": "alimentaire", "created_at": "…" }
{ "id": 2, "title": "…", "image_url": "…", "link_url": "…", "position": "top", "active": true }
{ "id": "wave", "label": "Wave", "description": "…", "enabled": true, "sort_order": 1,
  "type": "link", "pay_url": "https://…" }
```

### Order
```json
{ "id": "LUM-MX7O3UQE-EMQQVW6Y", "user_id": 4, "status": "en_attente",
  "items": [ { "product_id": 3, "name": "Riz 25kg", "emoji": "", "price": 14000, "quantity": 2, "unit": "sac" } ],
  "customer_name": "…", "customer_phone": "…", "address": "…", "city": "Bamako",
  "gps_lat": 12.64, "gps_lng": -8.0, "payment_method": "wave", "payment_phone": "…",
  "total_price": 28000, "delivery_fee": 1000, "amount_due": 29000,
  "delivery_district": "Badalabougou", "delivery_zone": "Zone 1",
  "delivery_slot": { "id": 3, "start": "2026-12-22T14:00:00+00:00", "end": "2026-12-22T16:00:00+00:00", "label": "Demain 14 h – 16 h" },
  "livreur_id": 7, "livreur": { "id": 7, "name": "…", "phone": "…" },
  "delivery_code": "4821", "received_by": "", "delivered_at": null,
  "has_payment_proof": false, "payment_proof_file_name": null, "payment_proof_uploaded_at": null,
  "created_at": "…", "updated_at": "…" }
```
- `price` de chaque article = prix **au moment de la commande** (copie figée), promo comprise.
- `total_price` = articles seuls. `delivery_fee` = frais de livraison calculés **par le serveur** et figés
  à la commande (0 si offerte). `amount_due` = `total_price + delivery_fee` : c'est le montant à payer
  (paiement en ligne NG Pay, encaissement du livreur, messages). `delivery_district`, `delivery_zone` :
  noms figés (vides si les zones sont éteintes). `delivery_slot` : `null` sans créneau.
- Numéro : `LUM-{horodatage base36}-{8 caractères aléatoires}`, généré par le serveur (imprévisible).
- `delivery_code` : 4 chiffres aléatoires. Renvoyé au client propriétaire, à l'admin, et une fois
  dans la réponse de création ; `null` pour tout autre lecteur, **jamais au livreur**.
- `has_payment_proof` : le fichier est privé ; son lien temporaire s'obtient par `GET /admin/orders/{id}/payment-proof`.
- `emoji` : vide pour l'instant (les produits n'ont pas d'emoji) ; le front affiche 📦.
- Statuts : `en_attente`, `confirmee`, `en_preparation`, `en_livraison`, `livree`, `annulee`
  (type `OrderStatus` dans `packages/core/src/types/app.ts`).

### Notification
```json
{ "id": "9b2e…(uuid)", "user_id": 4, "title": "…", "message": "…", "type": "status_change",
  "order_id": "LUM-8F3K2A", "read": false, "created_at": "…" }
```

---

## 3. Routes

### Catalogue public

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | GET | `/products` | Paginé. `page`, `per_page` (≤ 100), `category_id`, `search`, `popular_first=1`. Produits publiés seulement. |
| ✅ | GET | `/products/{id}` | 404 si non publié |
| ✅ | GET | `/categories` | |
| ✅ | GET | `/ads` | Publicités actives. `image_thumb_url` (lecture seule) : copie WebP de 800 px pour les petits écrans, `null` si absente |
| ✅ | GET | `/payment-methods` | |
| ✅ | POST | `/payments/ngpay/callback` | Appelé par NG Pay (sans compte) après un paiement réussi : `{orderId, modePayment}`. **Non signé** : il ne fait que déclencher une vérification auprès de NG Pay (`check/status`) ; seule cette réponse marque la commande payée (`paid_at`, `paid_via`) et prévient les admins (« Paiement reçu »). Réponse toujours `200 {"status":"OK"}`, référence connue ou non. Limite : 60/min par adresse IP. |

### Authentification

| | Méthode | Route | Corps → Réponse |
|---|---|---|---|
| ✅ | POST | `/auth/register` | `name, email, phone, password, password_confirmation, address?, device_name?` → 201 `{user, token?}`. Rôle toujours `client`. `name` : format décrit au § 2 (objet User). Adresse déjà prise : 422 sur `email` (l'inscription révèle donc qu'une adresse a un compte ; limitée par `auth`). |
| ✅ | POST | `/auth/login` | `login` (e-mail **ou** numéro de téléphone), `password, device_name?` → `{user, token?}`. L'ancien champ `email` reste accepté à la place de `login` (compatibilité, à retirer quand les clients seront à jour). Un numéro (8 chiffres au Mali, ou `+indicatif…` ; espaces permis) ne connecte qu'au compte dont c'est le numéro **vérifié** ; sinon même échec qu'un mauvais mot de passe. 422 sur le champ envoyé (`login` ou `email`) si identifiants faux (même message « Identifiant ou mot de passe incorrect. » dans tous les cas, et même temps de réponse : un hachage factice est vérifié quand l'identifiant est inconnu ; un compte dont le hash a un coût inférieur au coût configuré — comptes importés de Supabase, coût 10 — voit sa réponse complétée jusqu'au temps d'une vérification au coût configuré), 423 si bloqué, 429 après 10 échecs en 15 min pour cet identifiant (voir limite `auth`). **Appareil connu** (2026-12-07) : toute connexion réussie (mot de passe, code WhatsApp, inscription) renvoie une preuve chiffrée liée au compte, valable 180 jours — application : champ `device_trust` de la réponse, à renvoyer tel quel dans `device_trust` au login suivant (gardé après la déconnexion) ; site : cookie HttpOnly `lumoo_device` (SameSite=Lax, chemin `/api/v1/auth`). Identifiant bloqué : sans preuve valable de **ce** compte, 429 immédiat sans vérifier le mot de passe (même réponse compte existant ou non) ; avec la preuve, le bon mot de passe connecte, un mauvais → 422 (5 par 15 min et par appareil, puis 429). Le mot de passe reste toujours exigé. Connexion réussie avec un hash d'un autre coût : il est réenregistré au coût configuré (migration progressive, transparente pour le client). |
| ✅ | POST | `/auth/phone/login` | `phone, code` (6 chiffres, demandé par `POST /phone/send-code`), `name?` (utilisé seulement à la création ; ignoré s'il est hors format), `device_name?` → `{user, token?}` (session pour le site, jeton pour le mobile). Le code est consommé (usage unique, 10 min, 5 essais). Ouvre le compte dont ce numéro est **vérifié** ; sinon crée un compte `client` lié au numéro (sans e-mail, `has_password: false`). Un compte dont le numéro est seulement saisi n'est **jamais** ouvert par code. Code faux → 422 sur `code` + `attempts_left` ; code expiré / trop d'essais → 422 sur `code`. **403** si le numéro vérifié est celui d'un admin ou d'un livreur (connexion par code réservée aux clients). 423 si le compte est bloqué. Réussie : lève le blocage de connexion par mot de passe du compte (voir limite `auth`) et renvoie la preuve `device_trust` (comme `/auth/login`). Limite `phone-verify`. |
| ✅ | POST | `/auth/logout` | 204. Supprime le jeton courant ou ferme la session. |
| ✅ | GET | `/auth/me` | `{data: User}` |
| ✅ | PATCH | `/auth/me` | `name?, email?, phone?, avatar?, address?, city?, gps_lat?, gps_lng?`. `avatar` doit être une image de notre stockage. `email` : seulement pour un compte qui n'en a pas. Il est stocké dans `pending_email` (pas dans `email`) et un **lien signé de confirmation** (60 min) part à cette adresse ; `email` reste `null` jusqu'au clic. Adresse déjà utilisée par un autre compte : **même réponse 200** (elle apparaît dans `pending_email`), mais au lieu du lien c'est un avertissement « cette adresse a déjà un compte Lumoo » qui part à l'adresse (le profil ne permet pas de tester quelles adresses ont un compte ; elle ne sera jamais ajoutée). La limite de 5 envois/h s'applique **avant** toute recherche de l'adresse. `email: null` ou `""` annule la demande. Même adresse redemandée : aucun nouvel e-mail. 5 e-mails de confirmation par heure et par compte (422 sur `email` ensuite). Un e-mail existant ne change pas ici (422). `phone` : si le numéro du compte est vérifié, le même numéro (écrit autrement) est ignoré et un autre est refusé (422 : passer par `POST /auth/me/phone`) ; sinon le numéro est enregistré tel quel, non vérifié. |
| ✅ | GET | `/auth/email/confirm/{id}` | **Lien du mail** (signé : `hash, expires, signature`, toujours sur `APP_URL`, jamais sur l'en-tête Host), ouvert dans le navigateur, sans session. Répond par une **page HTML** en français, **sans rien enregistrer** (les robots des messageries ouvrent les liens) : 200 avec un bouton « Confirmer mon adresse » (formulaire POST vers la même adresse signée), ou directement « déjà confirmée » / 403 signature fausse ou lien expiré / 410 lien d'une ancienne adresse / 409 adresse prise entre-temps. Seule donnée du compte sur la page avec bouton : un indice du compte demandeur (« Demande faite depuis le compte Lumoo du numéro +223 •• •• 12 33 », sinon son initiale) et « Ce n'est pas vous ? Fermez cette page… » ; `Cache-Control: no-store`, `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`. Limite `email-confirm`. |
| ✅ | POST | `/auth/email/confirm/{id}` | Même adresse signée (envoyée par le bouton de la page) : **confirme** — 200 « Adresse confirmée » (`pending_email` devient `email`, `email_verified_at` posé) ; mêmes 403 / 410 / 409 que le GET. Pas de jeton CSRF : la signature en tient lieu. Limite `email-confirm`. |
| ✅ | POST | `/auth/me/phone` | `phone, code` → `{data: User}`. Le compte connecté prouve ce numéro : il devient son numéro vérifié. Si un **compte créé par code** (sans e-mail, client, non bloqué) possède déjà ce numéro vérifié, la même personne prouve les deux : ses commandes, appareils push et notifications passent sur le compte connecté, puis le compte téléphone est supprimé (une transaction). Tout autre compte qui possède ce numéro (avec e-mail, admin, livreur, bloqué) → 422 sur `phone`. Code faux → 422 sur `code`. Limite `phone-verify`. |
| ✅ | POST | `/auth/me/addresses` | `label? (≤ 40), address (3 à 500), city (2 à 100), gps_lat?, gps_lng?, is_default?` → `{data: User}` (avec `addresses`). La première adresse devient l'adresse par défaut. 11e adresse → 422 sur `address`. Limite `addresses`. |
| ✅ | PATCH | `/auth/me/addresses/{id}` | Mêmes champs, tous facultatifs → `{data: User}`. Modifier l'adresse par défaut met à jour le profil. Adresse d'un autre compte → 404. |
| ✅ | DELETE | `/auth/me/addresses/{id}` | → `{data: User}`. Si c'était l'adresse par défaut, la plus ancienne restante la remplace ; plus aucune adresse : `address`, `city`, GPS du profil vidés. |
| ✅ | POST | `/auth/me/addresses/{id}/default` | → `{data: User}`. Devient l'adresse par défaut (recopiée dans le profil). |
| ✅ | DELETE | `/auth/me` | 204. Refusé (403) aux admins et aux **livreurs** (« Pour supprimer un compte livreur, contactez Lumoo. ») : leur dossier (pièces d'identité, garant) ne se supprime que par un admin. |
| ✅ | PUT | `/auth/password` | `current_password, password, password_confirmation` → 204. Révoque les autres appareils. `current_password` n'est pas demandé à un compte créé par code (`has_password: false`) : il définit son premier mot de passe. |
| ✅ | POST | `/auth/forgot-password` | `email, platform: web\|mobile` → 200, même réponse que le compte existe ou non. Lien web : `{FRONTEND_URL}/?reset_token=…&email=…` ; mobile : `lumoo://reset-password?token=…&email=…`. Tout le traitement (recherche du compte, création du jeton, mail) se fait dans la file d'attente (job `SendPasswordResetLink`, payload chiffré) : la réponse est immédiate et identique que le compte existe ou non. Demandes rapprochées absorbées, jeton à usage unique, mail envoyé par la file (jeton chiffré). Limite `password-forgot` (indépendante de la connexion). |
| ✅ | POST | `/auth/reset-password` | `token, email, password, password_confirmation` → 200. Révoque tous les jetons. Lève le blocage de connexion du compte (échecs par identifiant, e-mail et numéro vérifié) et vide la limite 5 / min de cette IP : la connexion avec le nouveau mot de passe passe tout de suite. Limite `password-reset`. |

Mot de passe : 8 caractères minimum, au moins une lettre et un chiffre.

### Fichiers

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | POST | `/uploads/images` | multipart `kind: product\|ad\|avatar`, `file` (JPEG/PNG/WebP, 5 Mo) → 201 `{url}`. Réencodée en WebP et redimensionnée. `product`/`ad` réservés aux admins. |
| ✅ | GET | `/files/{fichier}?expires=…&signature=…` | Lecture d'un document privé (pièce d'identité, preuve de paiement). Uniquement par lien signé généré par une route admin, valable 5 minutes ; 403 si le lien est modifié ou expiré. |

> **Adresse des images de l'API** (`image_url` des produits et publicités, `avatar`, `url` de l'envoi) :
> l'API la renvoie avec l'adresse par laquelle l'appareil l'a jointe (`localhost:8091` pour le site,
> `192.168.x.x:8091` pour le téléphone de test, le domaine en production). Le client peut renvoyer
> cette adresse telle quelle : l'API l'enregistre sous sa forme canonique (`APP_URL`). Les images
> externes (Unsplash…) ne sont pas modifiées.

### Livraison (public)

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | GET | `/delivery/options` | Pour l'écran de commande (affichage seulement, le serveur recalcule) → `{data: {zones_enabled, slots_enabled, asap_enabled, default_fee, free_delivery_threshold, min_order_amount, launch_offer: {ends_on}\|null, districts: [{id, name, commune, zone, fee, free_from}], slots: [{slot_id, date, start, end, label, capacity, taken, remaining, open, cutoff}], now}}`. Quartiers : seulement les livrables (actifs, dans une zone active) et seulement si les zones sont activées. Créneaux : les prochains jours (horizon réglable), complets compris (`open: false`). Règle des frais : offre de lancement en cours → 0 ; articles ≥ seuil (de la zone, sinon général) → 0 ; sinon prix de la zone (ou `default_fee` sans zones). Fuseau : Africa/Bamako. |

### Commandes (client connecté ; suivi ouvert à tous)

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | POST | `/orders` | **Connexion obligatoire** (`auth:sanctum` + `not_blocked`, décision du 2026-12-05) : 401 sans session ni jeton, 423 si le compte est bloqué. Un visiteur se connecte d'abord par `POST /phone/send-code` puis `POST /auth/phone/login` (le site et l'appli le font dans l'étape « Vérifiez votre numéro ») : la commande est rattachée à son compte. Si `PHONE_VERIFICATION_REQUIRED=true`, `customer_phone` doit être le numéro **vérifié** du compte (422 sur `customer_phone` sinon). `device_id?` (push de l'appareil), `items: [{product_id, quantity}] (1 à 50 lignes, quantité 1 à 999), customer_name, customer_phone, address, city, gps_lat?, gps_lng?, payment_method (moyen activé), payment_phone?, save_address?, address_label?, delivery_district_id?, delivery_slot_id?, delivery_date?` → 201 `{data: Order}` avec le code. **Livraison** (réglages de `GET /delivery/options`) : minimum de commande non atteint → 422 sur `items` ; zones activées : `delivery_district_id` obligatoire et livrable (422 sinon) ; créneaux activés sans « dès que possible » : `delivery_slot_id` + `delivery_date` (AAAA-MM-JJ) obligatoires, envoyés ensemble. Le créneau est vérifié et réservé dans la transaction (verrou) : mauvais jour, jour fermé, hors horizon, délai dépassé ou complet → 422 sur `delivery_slot_id`. Créneaux éteints : un créneau envoyé est ignoré. Les frais envoyés par le client sont ignorés. `customer_phone` malien enregistré au format `+223XXXXXXXX` (aussi par `PATCH /admin/orders/{id}`). Produits regroupés ; 422 sur `items` si un produit est masqué ou en rupture. `save_address: true` ajoute l'adresse au carnet du client (avec `address_label`, ≤ 40), sauf si la même adresse et la même ville y sont déjà ou si le carnet est plein (ignoré sans erreur) ; elle ne devient par défaut que si le carnet était vide. Tout autre champ (prix, total, statut, `user_id`…) est ignoré. Limite : 10/min et 60/h par compte. |
| ✅ | POST | `/orders/track` | `order_id` (casse indifférente), `delivery_code?` (4 chiffres) → numéro seul : `{data: {id, status, city, payment_method, total_price, created_at, items, limited: true}}` ; avec le bon code : `limited: false` + `customer_name, address, gps_*, livreur {name, phone}`. **`delivery_code` n'est jamais renvoyé.** La vue limitée ne contient ni nom, ni adresse, ni GPS, ni téléphone. Numéro inconnu **ou** code faux : même 404. Codes faux comptés **par commande** (compteur dédié, distinct de celui du livreur) : après 5 échecs, 429 « Trop de codes incorrects… » pendant 24 h, même avec le bon code (la vue par numéro seul reste ouverte) ; le compteur repart à zéro ensuite. Limites : 10/min par IP ; 30/h par numéro pour les essais avec code (le numéro seul n'est jamais bloqué par cette limite, pour qu'un tiers ne puisse pas couper le suivi du client). Un champ envoyé sous forme de tableau → 422. |
| ✅ | GET | `/orders` | Commandes de l'utilisateur connecté, plus récentes d'abord. `per_page` (≤ 200, défaut 50). |
| ✅ | GET | `/orders/{id}` | 404 si la commande n'est pas à lui. Champs de paiement en ligne : `pay_online` (booléen : la commande se paie par NG Pay, fixé à la création quand le moyen choisi est de type `online`), `paid_at` (date ISO ou null) et `paid_via` (`WAVE`, `ORANGE_MONEY`…), aussi dans toutes les réponses `Order`. |
| ✅ | POST | `/orders/{id}/payment/ngpay` | Paiement en ligne NG Pay d'une commande du client (`pay_online = true` : Orange Money, Moov Money ou Wave réglé sur `online`). Corps vide : le montant est **toujours** `total_price` de la commande. → 200 `{payment_url, paid, paid_at, paid_via}` (ouvrir `payment_url`) ; si un lien précédent a déjà été payé : `{paid: true, …}` sans `payment_url`. Un lien de moins de 30 min non payé est redonné (pas de nouveau lien). 404 si la commande n'est pas à lui, 422 si elle ne se paie pas en ligne ou est annulée, 503 si NG Pay n'est pas configuré ou ne répond pas (message en français). Limite : 30/min par compte. |
| ✅ | GET | `/orders/{id}/payment` | `{paid, paid_at, paid_via}`. Si la commande n'est pas encore payée, l'API vérifie auprès de NG Pay (au plus une fois toutes les 5 s par lien). Le site l'appelle toutes les 5 s pendant que le client paie. Limite : 30/min par compte. |

### Livreur (`role:livreur`)

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | GET | `/deliveries` | Commandes assignées au livreur connecté (tous statuts, plus récentes d'abord), au format **Delivery** : `{id, status, items, customer_name, customer_phone, address, city, gps_lat, gps_lng, payment_method, total_price, received_by, delivered_at, created_at}`. Ni code de livraison, ni `payment_phone`, ni preuve de paiement, ni `user_id`/`livreur_id`. Commande `livree` ou `annulee` : `customer_phone`, `address`, `gps_*` à `null`. `per_page` (≤ 200, défaut 100). Refusé (403) aux clients et aux admins. |
| ✅ | POST | `/deliveries/{id}/confirm` | `delivery_code` (4 chiffres), `received_by` → 204, la commande passe `livree` (`received_by`, `delivered_at`). Code faux → 422 sur `delivery_code` avec les essais restants. Après 5 codes faux → 429, seul l'admin peut clôturer. Commande pas en livraison ou déjà livrée → 409. Commande d'un autre livreur → 404. |

### Notifications (connecté)

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | POST | `/devices` | **Ouvert aux invités.** `token` (`ExponentPushToken[…]`), `device_id, platform: ios\|android` → 204. Si l'appel porte un jeton de connexion, l'appareil est rattaché au compte ; un jeton déjà connu est réattribué. Limite : 10/min par IP. `device_id` doit être aléatoire (cryptographique) : il sert à envoyer les push d'une commande à l'appareil qui l'a passée (anciennes commandes d'invité comprises). |
| ✅ | GET | `/notifications` | `per_page` (≤ 100, défaut 50) → `{data: [{id (uuid), user_id, type, title, message, order_id, read, created_at}], meta: {unread, …}}`, plus récentes d'abord |
| ✅ | PATCH | `/notifications/{id}/read` | 204. Notification d'un autre compte → 404. |
| ✅ | POST | `/notifications/read-all` | 204 |
| ✅ | DELETE | `/notifications/{id}` | 204. Notification d'un autre compte → 404. |
| ✅ | GET | `/notifications/preferences` | `{data: {order_updates, promotions, admin_ops}}` (tout à `true` par défaut) |
| ✅ | PUT | `/notifications/preferences` | mêmes champs, chacun facultatif → 204 |

Qui est prévenu (`App\Support\Notifier`, déclenché par les événements du modèle `Order`) :

| Événement | Destinataire | `type` | Préférence |
|---|---|---|---|
| Nouvelle commande | admins | `new_order` | `admin_ops` |
| Livreur assigné | le livreur | `assignment` | `order_updates` |
| Changement de statut | le client (s'il a un compte) | `status_change` | `order_updates` |
| Message de contact | admins | `new_message` | `admin_ops` |

**Push (Expo)** : chaque notification part aussi sur les téléphones du compte, avec `data: {type, orderId}` (l'app ouvre la commande au tap). Commande d'invité passée depuis l'app : les changements de statut partent en push au téléphone dont le `device_id` a été envoyé avec la commande (numéro et statut seulement). Envoi par la file d'attente Redis (conteneur `queue`), paquets de 100, 4 essais si Expo est en panne. Les jetons signalés `DeviceNotRegistered` (tout de suite ou dans les accusés relus 15 min plus tard) sont supprimés. `EXPO_ACCESS_TOKEN` (facultatif) si la sécurité renforcée est activée dans le projet Expo.

`promotions` est enregistré mais rien ne l'utilise encore. Le front interroge `/notifications` toutes les 30 s quand l'écran est visible. Remplaçable plus tard par Laravel Reverb.

### Contact et téléphone

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | POST | `/contact` | `name, email, phone?, subject?, message` (5 à 5000 caractères), `captcha_token?` (ignoré tant que le captcha n'est pas activé) → 201. Les admins reçoivent une notification. Limite : 3/min et 10/h par IP. |
| ✅ | GET | `/phone/requirements` | `{required: bool}` : un client **connecté** doit-il avoir vérifié son numéro pour commander (réglage `PHONE_VERIFICATION_REQUIRED`). |
| ✅ | POST | `/phone/send-code` | `phone` (8 chiffres au Mali, ou numéro avec son indicatif : `+221…`, `+33…`) → 204. Code à 6 chiffres envoyé par **WhatsApp**, valable 10 min, pour `POST /auth/phone/login` ou `POST /auth/me/phone`. Un code envoyé il y a **moins de 60 s n'est pas remplacé**, même s'il a déjà servi ou a été « brûlé » par 5 essais faux (seule l'heure d'envoi compte) : même 204, aucun nouvel envoi (on ne révèle pas qu'un code est en cours). Limites : 5 envois/h par couple (numéro, IP) — un tiers n'épuise que son propre quota — et 10/jour par numéro, toutes IP (429 « Trop de codes demandés pour ce numéro. Réessayez dans N min. ») ; route : 10/min et 30/h par IP. 503 si l'envoi échoue. |
| ❌ | POST | `/phone/verify` | **Retirée (2026-12-05)** : elle servait la commande sans compte (numéro « vérifié 90 jours »), supprimée. Un connecté vérifie son numéro par `POST /auth/me/phone`. Plus de colonne `phone_verifications.verified_at` : seul `users.phone_verified_at` compte. |
| ❌ | POST | `/phone/status` | **Retirée (2026-12-05)** : elle indiquait sans connexion si un numéro avait été vérifié (fuite d'information). Le client connecté s'appuie sur `phone_verified` de son compte. |

`POST /orders` exige une connexion. Avec `PHONE_VERIFICATION_REQUIRED=true`, il refuse (422 sur `customer_phone`) un numéro qui n'est pas le numéro vérifié du compte.

**En production, l'envoi WhatsApp (`PHONE_VERIFICATION_DRIVER=whatsapp`) est indispensable** : sans lui, un visiteur sans mot de passe ne peut ni se connecter par code ni donc commander.

Le code n'est jamais renvoyé dans une réponse ; seule son empreinte (HMAC) est gardée ; il n'est écrit dans les journaux qu'avec le pilote `log`, refusé en production.

### Administration (`role:admin`)

| | Méthode | Route | Notes |
|---|---|---|---|
| ✅ | GET | `/admin/products` | Paginé, publiés et non publiés |
| ✅ | POST · PATCH · DELETE | `/admin/products[/{id}]` | `promo_price` < `price` ; `image_url` en http(s) seulement |
| ✅ | POST · PATCH · DELETE | `/admin/categories[/{id}]` | `name` ; slug calculé |
| ✅ | GET · POST · PATCH · DELETE | `/admin/ads[/{id}]` | |
| ✅ | PATCH | `/admin/payment-methods/{id}` | `label?, description?, enabled?, sort_order?, type?, pay_url?` (https). `type` : `cash`, `manual`, `link` ou `online`. `online` = payé en ligne par NG Pay, seulement pour `orange_money`, `moov_money` et `wave` (422 sur `type` pour `livraison`). Il n'y a plus de moyen `ngpay` à part (retiré par la migration du 2026-12-08 ; les anciennes commandes `ngpay` gardent `pay_online = true`). Une commande avec un moyen `online` est refusée (422 sur `payment_method`) tant que NG Pay n'est pas configuré. |
| ✅ | GET | `/admin/users` | `per_page` (≤ 500), `role?`. `email` peut être `null` (compte créé par code). |
| ✅ | POST | `/admin/users` | `name, email, phone, password, role, address?`. `role` : `client` ou `admin` seulement (422 pour `livreur` : passer par `POST /admin/couriers`). |
| ✅ | PATCH | `/admin/users/{id}` | `name?, phone?, role?, blocked?, avatar?, address?, city?`. Changer le numéro retire sa vérification (l'admin ne peut pas marquer un numéro vérifié). Un admin ne peut pas se bloquer ni se retirer son rôle. Passer un compte en `livreur` est refusé (422) : un livreur se crée par `POST /admin/couriers` avec son dossier. Jetons révoqués si `role` ou `blocked` change. |
| ✅ | DELETE | `/admin/users/{id}` | Refusé (422) si l’admin vise son propre compte ; un autre admin peut être supprimé. Jetons révoqués. |
| ✅ | POST | `/admin/couriers` | multipart : `name, email, phone, password, address?, guarantor_name, guarantor_phone, guarantor_address, guarantor_consent (=1), identity_document, guarantor_identity_document, profile_photo?` → 201 `{data: User}`. Pièces : JPEG/PNG/WebP/PDF, 5 Mo, type vérifié sur le contenu, disque **privé**. La photo devient l'avatar (public). |
| ✅ | POST | `/admin/couriers/{id}` | Même corps + `_method=PATCH` (PHP ne lit pas les fichiers d'un vrai PATCH multipart). `password?` (si fourni : jetons du livreur révoqués). Pièces facultatives si déjà présentes ; une pièce remplacée est effacée. 404 si le compte n'est pas un livreur. |
| ✅ | GET | `/admin/couriers/{id}/verification` | `{data: {guarantor_name, guarantor_phone, guarantor_address, guarantor_consent, identity_document: {url, is_pdf}\|null, guarantor_identity_document: …}}` — liens signés valables 5 minutes (`GET /files/{…}?expires=…&signature=…`, sans connexion), toujours sur `APP_URL`. 404 si pas de dossier. |
| ✅ | GET | `/admin/orders` | Toutes les commandes. `per_page` (≤ 200), `status?`, `livreur_id?`, `without_livreur?`, `from?` et `to?` (AAAA-MM-JJ, inclus), `search?` (numéro, nom, téléphone), `slot_date?` (AAAA-MM-JJ : commandes à livrer ce jour-là), `district?` (nom exact du quartier) |
| ✅ | GET | `/admin/orders/{id}` | |
| ✅ | PATCH | `/admin/orders/{id}` | `customer_*, address, city, gps_*, payment_*, status, livreur_id (livreur actif ou null), items?, delivery_fee?, delivery_district_id?, delivery_slot_id? + delivery_date?` (créneau forcé, même complet ; `delivery_slot_id: null` retire le créneau) — si `items` est envoyé, prix et total sont recalculés au tarif actuel ; refusé (422) une fois la commande en livraison |
| ✅ | PATCH | `/admin/orders/{id}/status` | `status`. Règles : `en_livraison` exige un livreur ; une commande `livree` ne change plus (422) ; passer à `livree` remplit `delivered_at`. |
| ✅ | DELETE | `/admin/orders/{id}` | 204. Articles et preuve de paiement supprimés avec. |
| ✅ | POST | `/admin/orders/{id}/payment-proof` | multipart `file` (JPEG/PNG/WebP/PDF, 5 Mo, type vérifié sur le contenu) → `{data: Order}`. Disque **privé**, nom de fichier aléatoire ; le nom d'origine n'est gardé que pour l'affichage. Une nouvelle preuve remplace (et efface) l'ancienne. |
| ✅ | GET | `/admin/orders/{id}/payment-proof` | `{url, is_pdf}` — lien signé valable 5 minutes. 404 si pas de preuve. |
| ✅ | DELETE | `/admin/orders/{id}/payment-proof` | `{data: Order}`, fichier effacé |
| ✅ | GET | `/admin/stats` | `{data: {total_orders, total_revenue, pending_orders, delivered_orders, today_orders, today_revenue, by_status: {en_attente: n, …}}}` — sur **toutes** les commandes ; chiffre d'affaires hors commandes annulées. |
| ✅ | GET | `/admin/reports` | `from`, `to` (AAAA-MM-JJ, un an maximum) → `{data: {totals, previous, by_status, by_day: [{date, orders, revenue}], top_products, couriers, by_payment_method, waiting: {to_confirm, without_courier}}}` — bilan d'une période (lecture seule), hors commandes annulées pour l'argent ; `previous` = période précédente de même durée. |
| ✅ | GET | `/admin/messages` | `per_page` (≤ 200, défaut 50) → `{data: [{id, name, email, phone, subject, message, is_read, response, responded_at, created_at}]}` |
| ✅ | PATCH | `/admin/messages/{id}` | `is_read` → `{data: message}` |
| ✅ | POST | `/admin/messages/{id}/reply` | `response` → envoie l'e-mail à l'expéditeur, marque le message lu, `{data: message}`. Limite : 10/min. |
| ✅ | DELETE | `/admin/messages/{id}` | 204 |
| ✅ | GET | `/admin/delivery` | Tout l'onglet Livraison : `{data: {settings, zones (avec districts_count), districts, slots, closures (à venir)}}` |
| ✅ | PUT | `/admin/delivery/settings` | `zones_enabled?, default_fee?, free_delivery_threshold?, min_order_amount?, launch_offer_ends_on? (AAAA-MM-JJ ou null), slots_enabled?, asap_enabled?, slot_lead_minutes?, slot_horizon_days?` → réglages complets. Effet immédiat. Tout est éteint par défaut. |
| ✅ | POST · PATCH · DELETE | `/admin/delivery/zones[/{id}]` | `name, fee, free_from?, is_active?, sort_order?`. Suppression refusée (422) tant que la zone a des quartiers. |
| ✅ | POST · PATCH · DELETE | `/admin/delivery/districts[/{id}]` | `name` (unique), `commune?, delivery_zone_id?, is_active?`. Un quartier sans zone n'est pas livrable. |
| ✅ | POST | `/admin/delivery/districts/assign` | `ids: [..], delivery_zone_id` (ou null) : range plusieurs quartiers d'un coup. |
| ✅ | POST | `/admin/delivery/slots` | `weekdays: [1..7]` (1 = lundi), `starts_at, ends_at` (HH:MM, fin > début), `capacity?` (null = sans limite), `lead_minutes?` (null = réglage général), `is_active?` → un créneau par jour choisi. |
| ✅ | PATCH · DELETE | `/admin/delivery/slots/{id}` | Mêmes champs (un seul `weekday`). Les commandes déjà passées gardent leurs horaires. |
| ✅ | POST · DELETE | `/admin/delivery/closures[/{id}]` | `date` (unique), `reason?` : aucun créneau ce jour-là. |
| ✅ | GET | `/admin/delivery/planning` | `date` (AAAA-MM-JJ) → créneaux du jour avec places prises / capacité. |
| ✅ | GET | `/admin/suppliers` | `{data: {settings: {stop_cost, km_cost}, suppliers: [{id, name, contact_name, phone, address, delivery_district_id, district, gps_lat, gps_lng, notes, is_active, offers_count}], products: [{product_id, offers_count, best_price}]}}`. `best_price` : prix d'achat le plus bas chez un fournisseur actif, produit disponible (null sinon). **Prix d'achat et fournisseurs : console seulement, jamais renvoyés au client ni au livreur.** |
| ✅ | PUT | `/admin/suppliers/settings` | `stop_cost?, km_cost?` (FCFA, 0 à 100 000) : coût d'un arrêt de plus et d'un kilomètre, utilisés par les suggestions. |
| ✅ | POST · PATCH · DELETE | `/admin/suppliers[/{id}]` | `name, contact_name?, phone?` (enregistré +223…), `address?, delivery_district_id?, gps_lat? + gps_lng?, notes?, is_active?`. Suppression refusée (422) si le fournisseur a servi pour une commande : le désactiver. |
| ✅ | GET | `/admin/suppliers/{id}/products` | Prix d'achat du fournisseur : `[{supplier_id, product_id, product_name, product_unit, sale_price, purchase_price, is_available, updated_at}]` |
| ✅ | PUT · PATCH · DELETE | `/admin/suppliers/{id}/products/{product}` | PUT : `purchase_price, is_available?` (crée ou remplace) ; PATCH : `purchase_price?, is_available?` ; DELETE : 204. |
| ✅ | GET | `/admin/products/{id}/suppliers` | Fournisseurs d'un produit, du moins cher au plus cher (+ `supplier_name, supplier_active`). |
| ✅ | GET | `/admin/orders/{id}/sourcing` | Suggestions d'achat : `{settings, suppliers: [{id, name, …, distance_km, distance_source: gps\|quartier\|commune\|estimation}], lines: [{item_id, product_id, name, quantity, price, supplier_id, purchase_price, offers}], missing: [item_id], plans: [{key: balanced\|cheapest\|simplest, tags, assignments: [{item_id, supplier_id, purchase_price}], groups, purchase_total, stops, distance_km, route_cost, margin, margin_rate, net_margin, complete}], current: {…mêmes chiffres, assigned_count}, sale_total, delivery_fee}`. Coût d'un plan = achats + `stop_cost` × fournisseurs + `km_cost` × km (fournisseur → client, à vol d'oiseau × 1,3 par GPS ; sinon 1 km même quartier, 4 km même commune, 8 km ailleurs). Toutes les combinaisons sont essayées (12 fournisseurs au plus). Fournisseurs désactivés et produits en rupture exclus. `net_margin` = marge des articles + frais de livraison − course estimée. |
| ✅ | PUT | `/admin/orders/{id}/sourcing` | `lines: [{item_id, supplier_id \| null}]` → fournisseur retenu par ligne, prix d'achat du moment **figé** dans la ligne ; renvoie le même objet que GET. 422 si la ligne n'est pas de cette commande ou si le fournisseur n'a pas de prix pour ce produit. Modifier les articles d'une commande (`PATCH /admin/orders/{id}` avec `items`) efface ces choix. |

---

## 4. Ordre conseillé pour la suite

1. ~~Commandes~~ — fait.
2. ~~Livreurs~~ — fait.
3. ~~Notifications (dans l'application et push Expo), préférences, jetons d'appareil~~ — fait.
4. ~~Contact, preuves de paiement, statistiques~~ — fait.
5. ~~Vérification du téléphone~~ — fait (code par WhatsApp ; envoi réel à brancher, voir ETAT_PROJET).

Pour chaque lot : migration → modèle → Resource → contrôleur → tests Feature → mise à jour de ce fichier.
