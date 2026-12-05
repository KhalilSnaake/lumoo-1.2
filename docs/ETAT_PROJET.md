# Lumoo — État du projet

> Fichier tenu à jour par l'agent `darlie` (`.claude/agents/darlie.md`).
> Demandez-lui « où en est-on ? », « comment je démarre le projet ? » ou « mets à jour l'état ».
> Jamais de secret ici (mots de passe, clés, contenu des `.env`).

**Dernière mise à jour : 2026-12-05**

---

## 1. Où on en est

On remplace **Supabase** par une **API Laravel** à nous. Le site et l'appli mobile ne parlent plus
qu'à cette API (via `packages/core`).

- **En ligne aujourd'hui (lumoo.ml)** : l'ancienne version, encore branchée sur Supabase.
- **En cours** : branche `feat/api-laravel`, **poussée sur GitHub le 2026-12-03** (commits `622de0d`
  API, `ae6d071` front, `940359f` docs). Pas encore fusionnée dans `main` : Pull Request à ouvrir.
  Les commits `42d7fd8` et `dbbd53b` ont été poussés le 2026-12-04. Les commits `f6b9341`
  (Sprint 2) et `1cb5cee` (livreurs réservés à l'admin), du 2026-12-04, ne sont **pas encore poussés**.
- **Installation chez Khalil (Windows 11)** : faite et fonctionnelle le 2026-12-04 (API, site, vrai
  catalogue). L'appli mobile y est configurée (`apps/mobile/.env`) ; la recette sur téléphone reste à
  faire (pare-feu Windows à régler, voir « Retours de test »).
- **Sprint 2 terminé** le 2026-12-04 : site léger et accessible (voir § 3).

### Livré sur `feat/api-laravel` (testé en local)

| Partie | Ce qui marche |
|---|---|
| API | Docker (PHP 8.4, Laravel 13, PostgreSQL 16, Redis, Mailpit, file d'attente). Comptes et connexion (Sanctum : cookie pour le site, jeton pour le mobile), réinitialisation du mot de passe par e-mail. |
| API | Catalogue, catégories, publicités, moyens de paiement ; commandes client et invité, suivi par numéro ; espace livreur (missions, code de livraison à 4 chiffres). |
| API | Admin : commandes, assignation des livreurs, produits, utilisateurs, livreurs (pièces d'identité en stockage privé), preuves de paiement, statistiques, messages de contact avec réponse par e-mail. |
| API | Notifications (en base + push Expo via la file Redis, y compris pour les invités grâce au `device_id`). |
| API | Images : envoi réencodé en WebP ; l'adresse renvoyée s'adapte à l'appareil (site ou téléphone). Commande `supabase:import-images` qui rapatrie les images de l'ancien Supabase. |
| API | Commande `supabase:import-users [--dry-run]` (commit `42d7fd8`) : importe les comptes Supabase (`auth.users` + `profiles`) en **lecture seule** via `SUPABASE_DB_URL` (chaîne « Session pooler »). Chacun garde son mot de passe (hash bcrypt `$2a$` → `$2y$`). Un compte local de même e-mail n'est jamais modifié ; relançable sans doublon. La correspondance id Supabase → id local est gardée dans `storage/app/private/supabase-import/users-map.json`, pour l'import futur des commandes. |
| API | 126 tests automatiques, tous verts (2026-12-04) : import des comptes, miniatures, rôle livreur, droits de stockage compris. |
| Sécurité | Un livreur ne peut être créé que par un admin, depuis l'onglet **Livreurs** du tableau de bord (`POST /admin/couriers`, avec pièce d'identité et garant). `/admin/users` refuse le rôle livreur (création et changement de rôle). L'inscription publique crée toujours un client. (commit `1cb5cee`) |
| Site web | Toutes les pages branchées sur l'API. Chargement « façon LinkedIn » (squelettes animés). Image de remplacement quand une photo manque. |
| Mobile | Écrans branchés sur l'API (catalogue, panier, commande, suivi, compte, livraisons, notifications). `device_id` généré par expo-crypto. |
| Données | Vrai catalogue importé depuis Supabase en local : 18 produits (17 publiés ; « Gombo Frais Local » est non publié côté Supabase), 5 catégories, 4 publicités, 22 photos en WebP. Les 15 produits de démo sont masqués. Les 3 preuves de paiement sont archivées en privé. |
| Données | Comptes Supabase importés en local (2026-12-04) : 8 comptes (3 admins, 2 livreurs, 3 clients). Les commandes Supabase ne sont pas encore importées. |

Contrat de toutes les routes : [`docs/api/CONTRAT_API.md`](api/CONTRAT_API.md).

### Points ouverts

- 🔴 **URGENT — mot de passe de la base Supabase** : il a circulé dans une conversation. Il faut le
  réinitialiser (Supabase → Project Settings → Database → Reset database password), puis mettre la
  nouvelle chaîne dans `SUPABASE_DB_URL` seulement le temps d'un import. Seul le propriétaire du
  compte Supabase peut le faire.
- 🔴 **Sécurité Supabase (production actuelle)** : la clé publique du site permet de lister et de
  télécharger les preuves de paiement du bucket `documents`. À corriger dans le tableau de bord
  Supabase (Storage → `documents` → Policies : retirer la lecture `anon`). Seul le propriétaire du
  compte Supabase peut le faire.
- 🟠 Vérification du téléphone par **WhatsApp** : code fait (Sprint 4), désactivé par défaut. Il reste à
  brancher l'envoi réel (compte WhatsApp Business de Meta, voir Sprint 4).
- 🟠 Le push sur un vrai téléphone n'a pas encore été testé avec l'API Laravel. Il faut un build
  EAS (development ou preview), pas Expo Go.
- 🟡 Squelettes, tirer pour actualiser et hors connexion faits sur le mobile (Sprint 3) ; à voir sur un vrai téléphone.
- 🟡 Le seeder recrée des produits de **démonstration**. En local, ils ont été masqués après l'import
  du vrai catalogue (voir § 2, étape 5).
- 🟠 **Import des commandes Supabase** : pas encore écrit. Il s'appuiera sur la correspondance des
  comptes gardée par `supabase:import-users`.
- 🟡 Appli mobile : `apps/mobile/.env` en place chez Khalil ; reste à tester sur un vrai téléphone.
- 🟡 `apps/web/src/components/UserManagement.tsx` est du **code mort** (jamais affiché), avec encore
  des boutons emoji. À supprimer.
- 🟡 La Pull Request `feat/api-laravel` → `main` n'est **toujours pas ouverte**.
- 🟡 Excel : réimporter un fichier exporté crée des **doublons** (l'import ne met pas à jour les
  produits existants).
- ⚪ **Paiement NG Pay** (NG System, xtransfert.net) : étudié, **rien intégré** (décision du
  2026-12-04 : ne rien intégrer pour l'instant). 2 adresses (`/ngpay/payLink`,
  `/ngpay/check/status`) ; Orange Money, Moov, Sama Money, Wave, carte. Limites : pas d'environnement
  de test, filtrage par adresse IP, le retour automatique (callback) n'a ni signature ni montant :
  il faudra toujours revérifier par `check/status`. Questions à poser à NG System : frais, adresse de
  retour du client, valeurs possibles de `etat`, montant dans `check/status`, signature du callback,
  remboursements.

---

## 2. Démarrer le projet chez un collègue

Prérequis : **Git**, **Node.js 20+**, **Docker Desktop** (démarré). Pas besoin de PHP ni de Composer.
Sous Windows, il peut falloir mettre WSL à jour (voir « Pièges connus »).
Pour le mobile : l'appli **Expo Go** sur le téléphone, ou un build EAS pour les notifications push.

### Étape 1 — Récupérer le code
```bash
git clone https://github.com/KhalilSnaake/lumoo-1.2.git
cd lumoo-1.2
git checkout feat/api-laravel
npm install
```

### Étape 2 — L'API (Docker)
```bash
cd apps/api
cp .env.example .env                    # choisir un mot de passe PostgreSQL
cp laravel/.env.example laravel/.env    # mettre le même mot de passe dans DB_PASSWORD
```
Dans `laravel/.env`, renseigner aussi `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères minimum).
C'est le compte administrateur local.
```bash
docker compose up -d --build
docker compose exec php composer install
docker compose exec php php artisan key:generate
docker compose exec php php artisan migrate --seed
docker compose exec php php artisan test          # doit afficher « passed », aucun « failed »
```

| Service | Adresse |
|---|---|
| API | http://localhost:8091/api/v1 |
| E-mails de test (Mailpit) | http://localhost:8026 |
| PostgreSQL | localhost:5434 |
| Redis | localhost:6381 |

Seule l'API (8091) est joignable depuis le réseau local (le téléphone de test en a besoin).
PostgreSQL, Redis et Mailpit n'écoutent que sur la machine elle-même (127.0.0.1) : voir
`apps/api/docker-compose.override.yml`.

### Étape 3 — Le site web
À la racine du dépôt :
```bash
cp .env.example .env        # VITE_API_URL=http://localhost:8091
npm run dev:web             # http://localhost:5173 (obligatoirement ce port : autorisé par l'API)
```

### Étape 4 — L'appli mobile
```bash
cp apps/mobile/.env.example apps/mobile/.env
```
Dans `apps/mobile/.env`, mettre `EXPO_PUBLIC_API_URL=http://<IP du PC>:8091`. L'IP se trouve avec
`ipconfig`, adresse IPv4 du Wi-Fi. Jamais `localhost` : sur le téléphone, ça désigne le téléphone
lui-même. Le téléphone et le PC doivent être sur le même Wi-Fi.
```bash
cd apps/mobile
npx expo start               # scanner le QR code avec Expo Go
```

### Étape 5 — Le vrai catalogue (facultatif)
Le seed ne crée que des produits de démonstration, sans photo. Pour avoir le vrai catalogue :
1. Dans `apps/api/laravel/.env`, remplir `SUPABASE_URL` et `SUPABASE_KEY`. La clé **publique**
   (publishable) suffit. Elle se trouve dans Supabase → Project Settings → API, ou auprès de l'équipe.
2. Lancer :
   ```bash
   docker compose exec php php artisan supabase:import-images --create-missing
   docker compose exec php php artisan tinker --execute="App\Models\Product::where('image_url','')->update(['published'=>false]);"
   ```
   La 2e commande masque les produits de démo, sans les supprimer.
3. Vider les deux lignes `SUPABASE_*`.

### Étape 6 — Les comptes Supabase (facultatif)
Pour retrouver les vrais comptes (chacun garde son mot de passe) :
1. Dans `apps/api/laravel/.env`, remplir `SUPABASE_DB_URL` avec la chaîne **« Session pooler »**
   (Supabase → Connect). Le projet est sur `aws-0-eu-west-1.pooler.supabase.com`. L'adresse directe
   `db.<ref>.supabase.co` ne marche pas depuis Docker (IPv6 seulement).
2. Lancer :
   ```bash
   docker compose exec php php artisan config:clear
   docker compose exec php php artisan supabase:import-users --dry-run   # aperçu, n'écrit rien
   docker compose exec php php artisan supabase:import-users
   ```
3. Vider `SUPABASE_DB_URL`, puis `config:clear`.

### Pièges connus
- **« WSL update required »** au lancement de Docker Desktop (Windows) : ouvrir un terminal en
  administrateur, taper `wsl --update`, puis relancer Docker Desktop.
- **Port 8090 interdit** sur certains PC Windows : un logiciel Wondershare l'occupe. Lumoo utilise
  donc **8091**.
- **Ports locaux** : seule l'API (8091) est ouverte au réseau local, pour le téléphone de test.
  PostgreSQL (5434), Redis (6381, sans mot de passe) et Mailpit (8026) ne répondent que sur
  `127.0.0.1` (2026-12-05). Si `docker compose up -d` échoue avec « ports are not available » juste
  après ce changement, relancer la commande, puis `docker compose restart nginx` si l'API ne répond plus.
- Après une modification du PHP : `docker compose restart queue`. Le conteneur de file d'attente
  garde l'ancien code en mémoire.
- `vendor/` est dans un volume Docker : Composer se lance toujours **dans** le conteneur.
- 401 sur `/auth/me` dans la console du navigateur quand on n'est pas connecté : c'est normal.
- `docker compose exec` lance les commandes en **root** (administrateur du serveur). Les dossiers
  qu'elles créent n'étaient alors plus modifiables par le site. Désormais, `storage/app` est rendu
  automatiquement à `www-data` à la fin d'une commande artisan. Si l'erreur
  **« mkdir(): Permission denied »** réapparaît :
  `docker compose exec php chown -R www-data:www-data storage`.

---

## 3. Sprints prévus (site web et appli mobile)

Proposition à valider ensemble. Durée indicative : 1 à 2 semaines par sprint. Chaque tâche a son
critère « fini quand ». Les sprints portent sur le **site** et le **mobile**. Le serveur (API) est
déjà prêt, sauf la mise en ligne (voir « Côté serveur » plus bas).

### Sprint 0 — Mise en commun (en cours)
- [x] Commiter et pousser `feat/api-laravel` (2026-12-03).
- [x] Installation chez le collègue avec l'agent `darlie`. *Fini quand* le site s'ouvre chez
  lui avec le vrai catalogue. (2026-12-04, chez Khalil, Windows 11 ; mobile pas encore configuré.)
- [x] Pousser le commit `42d7fd8` (import des comptes Supabase). (2026-12-04, avec `dbbd53b`.)
- [ ] Réinitialiser le mot de passe de la base Supabase (§ 1, urgent).
- [ ] Corriger la faille du bucket `documents` sur le Supabase en ligne (§ 1).

### Sprint 1 — Recette : tout tester et corriger
Objectif : site et mobile sans bug bloquant sur la nouvelle API.
- [ ] **Site, parcours client** : catalogue, recherche, filtres, panier, commande invité et connecté,
  suivi par numéro, compte, mot de passe oublié, formulaire de contact.
- [ ] **Site, admin** : tableau de bord, commandes (statut, assignation), produits avec photo,
  publicités, utilisateurs, livreurs, preuves de paiement, messages.
- [ ] **Site, livreur** : missions, validation par code à 4 chiffres.
- [ ] **Mobile sur un vrai téléphone Android** (Expo Go) : accueil, catalogue, fiche produit,
  panier, commande (les 3 étapes), suivi, « Mes commandes », compte, notifications, livraisons.
- [ ] Le site testé sur petit écran (largeur 375 px) et sur un Android d'entrée de gamme.
- [ ] Chaque problème est noté dans « Retours de test », puis corrigé. *Fini quand* tous les
  retours sont cochés.

> Déjà testé et corrigé le 2026-12-04 (le reste de la recette reste à faire) :
> - tous les liens du site : la recherche de l'en-tête et les catégories du pied de page mènent à la
>   grille des produits ; les liens morts du pied de page ont été retirés ;
> - import et export Excel du catalogue (voir Sprint 2) ;
> - cartes de commande de l'admin : les boutons débordaient de la carte ;
> - création d'un livreur : erreur serveur à l'envoi de la photo. Cause : dossier de stockage créé
>   par root. Corrigé par `App\Support\StorageOwnership` (voir § 2, « Pièges connus »).

### Sprint 2 — Site rapide sur les réseaux du Mali (terminé le 2026-12-04)
Objectif : un site léger, qui s'ouvre vite en 3G, et propre côté accessibilité.
- [x] **Arrêter le « fichier unique »** : `vite-plugin-singlefile` retiré, découpage normal de Vite,
  React dans un fichier à part, cache long des fichiers du site (`vercel.json`). Premier chargement :
  ~409 Ko → **~111 Ko**.
- [x] **Charger l'admin à part** (`React.lazy`) : l'admin n'est téléchargé qu'à l'ouverture, et la
  bibliothèque Excel seulement avec l'onglet Produits. Ouverture de l'admin : **~5 Ko** au lieu de 55 Ko.
- [x] **Découper `AdminPanel.tsx`** : un fichier par onglet dans `apps/web/src/components/admin/`
  (+ `shared.tsx` pour les éléments communs).
- [x] **Icônes** : nouveau composant `ActionButton` (icône Lucide + texte) à la place des boutons emoji.
- [x] **Accessibilité** : contrastes, zones cliquables de 44 px, `aria-label`, ordre des titres.
- [x] **Excel** : l'export marche. L'import était cassé (`read-excel-file` v9 renvoie la liste des
  feuilles) : corrigé avec `readSheet`. Limite connue : réimporter un export crée des doublons (pas
  de mise à jour des produits existants).
- [x] *Fini quand* atteint : Lighthouse mobile **Performance 97**, **Accessibilité 100** (Bonnes
  pratiques 96, SEO 83 mesuré avant l'ajout de la meta description et de `robots.txt`).

### Sprint 3 — Mobile au niveau du site (prochain sprint, en cours)
Objectif : une appli agréable sur un Android d'entrée de gamme, même avec un réseau faible.
- [ ] **Configurer le mobile chez Khalil** : téléphone Android avec Expo Go, sur le même Wi-Fi que
  le PC (§ 2, étape 4).
- [x] **Squelettes de chargement** sur l'accueil, le catalogue, « Mes commandes », les notifications et
  les livraisons (`components/skeleton.tsx`, pulsation en opacité, figée si « réduire les animations »).
  (2026-12-04, vérifié sur Expo web ; reste à voir sur téléphone.)
- [x] **Tirer pour actualiser** sur le catalogue, l'accueil, les commandes, les notifications et les
  livraisons (2026-12-04). La liste « commandes récentes » d'un invité est locale : rien à actualiser.
- [x] **Hors connexion** : la première page de l'accueil et de chaque catégorie est gardée dans
  AsyncStorage (`lib/catalog-cache.ts`, `hooks/use-product-list.ts`). Sans réseau : bandeau « Pas de
  connexion » + bouton Réessayer ; sans copie, message « Impossible de charger les produits ». Le
  panier était déjà sauvegardé sur l'appareil. (2026-12-04, vérifié sur Expo web avec coupure réseau.)
- [ ] **Paiement en ligne** (moyen de type « lien » dans `checkout.tsx`) : tester l'aller-retour vers
  la page de paiement, et vérifier que le statut vient bien du serveur, pas du retour de l'appli.
- [ ] **Build EAS `preview`** (fichier APK), installé sur un vrai téléphone. Build terminé le
  2026-12-04 (23:47) ; **reste à l'installer et à l'essayer sur le téléphone**
  (compte `lumoo-mobile`, projet `@lumoo-mobile/lumoo`). L'adresse de l'API vient de la variable EAS
  `EXPO_PUBLIC_API_URL` (environnement `preview`, = `http://<IP du PC>:8091`, **à refaire si l'IP du PC
  change**). `app.config.js` autorise le HTTP en clair hors `production` (sinon Android bloque l'API).
  L'APK ne marche donc que sur le même Wi-Fi que le PC, tant que l'API n'est pas en ligne en https.
  Le push demande en plus les identifiants FCM côté Expo (`eas credentials`).
- [ ] **Notifications push de bout en bout** :
  - client : changement de statut de sa commande ;
  - invité : sa commande, retrouvée grâce au `device_id` ;
  - livreur : nouvelle mission ;
  - admin : nouvelle commande.
- *Fini quand* : les 4 notifications arrivent sur le téléphone, appli fermée.

### Sprint 4 — Vérification du téléphone par WhatsApp (site et mobile) — code fait, envoi réel à brancher
- [x] **Décision (2026-12-04)** : le code à 6 chiffres est envoyé par **WhatsApp** (API Cloud de Meta),
  pas par SMS. Vérification **facultative pour l'instant**, activable par un réglage.
- [x] API : `GET /phone/requirements`, `POST /phone/send-code`, `/phone/verify`, `/phone/status`
  (3 codes par heure et par numéro, 5 essais par code, code valable 10 min, numéro vérifié valable
  90 jours). 6 tests dans `PhoneVerificationTest` ; 132 tests verts au total.
- [x] Réglage `PHONE_VERIFICATION_REQUIRED` (`false` par défaut) : à `true`, `POST /orders` refuse un
  numéro non vérifié. `PHONE_VERIFICATION_DRIVER=log` écrit le code dans `storage/logs/laravel.log`
  (développement) ; `whatsapp` envoie pour de vrai et est **obligatoire en production** (l'API refuse
  de démarrer l'envoi en `log` en production).
- [x] Front : `usePhoneVerification` (`packages/core`) + boîte « Vérifiez votre numéro » dans la commande
  du site (`CartBuilder`, `CartSidebar`) et du mobile (`checkout.tsx`). Elle n'apparaît que si
  l'API l'exige ; « Continuer vers le paiement » reste bloqué tant que le numéro n'est pas vérifié.
  Testé sur le site avec le réglage activé : code faux refusé, bon code accepté, renvoi après 60 s.
- [ ] ⚠️ **À faire par le propriétaire du compte Meta** : créer un compte WhatsApp Business (API Cloud),
  un modèle de message **Authentification** (nom `lumoo_code`, langue `fr`, bouton « Copier le code »)
  approuvé par Meta, puis renseigner `WHATSAPP_TOKEN` et `WHATSAPP_PHONE_NUMBER_ID` dans le `.env`
  et passer `PHONE_VERIFICATION_DRIVER=whatsapp`. Non testé avec un vrai envoi.
- [ ] Vérification à l'**inscription** : non faite (seule la commande l'exige pour l'instant).
- *Fini quand* : avec `PHONE_VERIFICATION_REQUIRED=true` et l'envoi WhatsApp branché, un nouveau client
  ne peut pas commander sans avoir validé son numéro.

### Sprint 5 — Mise en ligne du site et de l'appli
- [ ] Site (Vercel) : `VITE_API_URL` vers l'API de production, test complet sur le vrai domaine.
- [ ] Mobile : build EAS `production` avec l'adresse de l'API de production, fiche Play Store
  (captures, description, politique de confidentialité déjà dans `legal/`), publication en test
  interne, puis en production.
- [ ] Recette finale sur la production (parcours du Sprint 1, en accéléré).
- [ ] Arrêt de Supabase, une fois que tout tourne.

### Côté serveur (prérequis du Sprint 5, hors site et mobile)
- Héberger l'API (serveur Docker, domaine du type `api.lumoo.ml`, HTTPS), avec sauvegarde de la base
  et file d'attente surveillée.
- Migrer les comptes et l'historique des commandes depuis Supabase. Comptes : commande
  `supabase:import-users` prête (testée en local). Commandes : import à écrire.
- En production, lancer **une fois** `php artisan images:thumbnails` : elle crée les miniatures
  400 px des photos déjà en ligne. Sinon le champ `image_thumb_url` de l'API reste vide (nul).
- CI GitHub Actions : tests de l'API, vérification des types du site et du mobile à chaque envoi.
- Nettoyage : fichiers SQL Supabase, dossier `supabase/`, fichiers parasites à la racine
  (`out_index.html`, `tatus`, `tsc_errors.txt`).

### Plus tard (backlog)
- Paiement mobile automatique (Orange Money, Moov Money, Wave) à la place des preuves envoyées à la
  main. Piste NG Pay étudiée le 2026-12-04, en attente des réponses de NG System (§ 1).
- Espace admin dans l'appli mobile, si l'équipe en a besoin sur le terrain.
- **Historique des commandes sans compte** (version actuelle) — *proposé, pas encore lancé* : un
  ticket secret par commande gardé sur l'appareil ; rattachement de ces commandes au compte à
  l'inscription ; puis retrouver ses commandes par numéro de téléphone vérifié par code WhatsApp.

### Version 2.0 — Diaspora (reportée)
Décision du propriétaire (2026-12-05) : « Commander pour un proche » (un client à l'étranger commande
pour sa famille à Bamako) est reporté à la **version 2.0**. Audit en lecture seule, ce qui manque :
- une table des **bénéficiaires** distincts du payeur (commande liée à un payeur **et** à un bénéficiaire) ;
  le code de remise doit partir au bénéficiaire, pas au payeur ;
- les **numéros internationaux** : seul le +223 est normalisé (`App\Support\PhoneNumber`) ;
  décision (2026-12-05) : l'indicatif +223 reste imposé à l'inscription jusqu'à la v2.0. Les numéros
  sont déjà stockés au format international (+223XXXXXXXX) : il suffira d'ajouter un choix du pays ;
- le **paiement en ligne** : Orange Money, Wave et Moov sont manuels (preuve déposée par l'admin), pas
  de table `payments` ni de webhook ; pas de **frais de livraison** dans le code ;
- les notifications : seulement in-app + push Expo, rien en WhatsApp/SMS vers un bénéficiaire sans
  compte ; aucun parcours rupture / remplacement / remboursement.
- Risques : fraude carte depuis l'étranger (3-D Secure, validation seulement après webhook signé),
  RGPD probable pour les payeurs dans l'UE, le livreur ne doit voir que le bénéficiaire.
- Questions ouvertes : prestataires de paiement (cartes + Mobile Money), frais de livraison,
  fournisseur SMS.
- Source : brief « Lumoo_Brief_Claude_Code.md » fourni par le propriétaire (non versionné dans le dépôt).

---

## Retours de test

> Problèmes trouvés en testant, notés par l'agent `darlie` (« note ce problème », puis « envoie
> mes retours »). Format : date — où — ce qui se passe — ce qu'on attendait. Cocher quand c'est corrigé.

_(recette mobile du 2026-12-04, faite sur Expo web à 375 px ; la recette sur téléphone reste à faire)_

- [x] 2026-12-04 — Mobile, « Mes commandes » (invité) — le bouton « Retirer » était dans le bouton
  « Suivre » (HTML invalide, accessibilité) — deux boutons côte à côte. Corrigé dans `commandes.tsx`.
- [x] 2026-12-04 — Mobile, panier et fiche produit — « Augmenter » / « Diminuer la quantité » sans rôle
  bouton — ajout de `accessibilityRole="button"`. Corrigé.
- [x] 2026-12-04 — Mobile, `livraisons.tsx` ouvert par un client — erreur 403 non gérée — l'erreur
  s'affiche dans l'écran. Corrigé.
- [x] 2026-12-04 — Mobile, changer le mot de passe — « GO_BACK not handled » à l'arrivée directe
  sur la page — retour au compte si pas d'écran précédent. Corrigé.
- [ ] 2026-12-04 — Mobile — **à tester sur téléphone** (impossible sur le web) : confirmation de
  « Retirer la commande » et de « Supprimer mon compte » (`Alert.alert` ne marche pas sur le web),
  notifications push, GPS, bouton WhatsApp, mode hors connexion.
- [ ] 2026-12-04 — Mobile, Expo Go — « Failed to Load Page » depuis le téléphone : le réseau Wi-Fi est
  classé « Public » (pare-feu Windows). Passer en « Privé » ou autoriser le port Expo.

Parcours vérifiés OK sur Expo web : accueil, catalogue, recherche, fiche produit, panier, commande
invité (paiement à la livraison), suivi (bon et mauvais code), inscription (validation), connexion
(mauvais mot de passe refusé), changement de mot de passe, préférences de notification, déconnexion,
contact, À propos, CGU. Non testés : écrans livreur, mot de passe oublié, Google, push.

Comportements voulus (pas des bugs) : la fenêtre « Créez votre compte » s'ouvre à chaque lancement
de l'appli pour un visiteur ; `GET /auth/me` répond 401 à un visiteur.

---

## 4. Règles de travail

- Interface en **français**. Design : `CLAUDE.md` à la racine (vert `#16a34a`, accessibilité,
  contraintes Mali). Mobile : `apps/mobile/CLAUDE.md`. API : `apps/api/laravel/CLAUDE.md`.
- Toute route ajoutée ou modifiée → `docs/api/CONTRAT_API.md`.
- On commite et on pousse seulement quand c'est décidé. Jamais de `.env`, de clé ni de mot de passe
  dans git.
- Les problèmes résolus et leur cause sont notés dans `docs/JOURNAL.md`.

## 5. Journal des mises à jour

- **2026-12-03** — Création du fichier. API Laravel complète en local, site branché, import des
  images Supabase, adresses d'images adaptées au mobile. Branche `feat/api-laravel` poussée
  (3 commits) ; Pull Request vers `main` à ouvrir.
- **2026-12-04** — Sprints recentrés sur le site et le mobile, avec un critère « fini quand » par sprint.
- **2026-12-04** — Installation chez Khalil (Windows 11) faite : Node.js, Docker Desktop et mise à
  jour WSL nécessaires. Vrai catalogue importé (18 produits, 5 catégories, 4 publicités, 22 photos).
  Nouvelle commande `supabase:import-users` (commit `42d7fd8`, non poussé, 116 tests verts) ;
  8 comptes importés en local. Mot de passe de la base Supabase à réinitialiser (urgent). NG Pay
  étudié, rien intégré.
- **2026-12-04** — Commits `42d7fd8` et `dbbd53b` poussés. **Sprint 2 terminé** (commit `f6b9341`) :
  site découpé et mis en cache (~111 Ko au premier chargement au lieu de ~409 Ko), admin chargé à
  la demande et découpé par onglet, boutons `ActionButton`, accessibilité, import Excel réparé ;
  Lighthouse mobile Performance 97, Accessibilité 100. Livreurs créés **uniquement par l'admin**
  (commit `1cb5cee`) et correctif des droits du dossier de stockage (`StorageOwnership`). Premiers
  tests du site corrigés (liens, cartes de commande admin, création de livreur). Ces 2 commits ne
  sont pas encore poussés. Sprint 3 (mobile) est le prochain.
- **2026-12-05** — Décision du propriétaire : « Commander pour un proche » (diaspora) reporté à la
  **version 2.0** ; constats de l'audit notés au § 3. Nouvelle piste proposée (non lancée) :
  historique des commandes sans compte.
