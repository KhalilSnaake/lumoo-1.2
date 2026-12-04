# Lumoo — État du projet

> Fichier tenu à jour par l'agent `lumoo-projet` (`.claude/agents/lumoo-projet.md`).
> Demandez-lui « où en est-on ? », « comment je démarre le projet ? » ou « mets à jour l'état ».
> Jamais de secret ici (mots de passe, clés, contenu des `.env`).

**Dernière mise à jour : 2026-12-04**

---

## 1. Où on en est

On remplace **Supabase** par une **API Laravel** à nous. Le site et l'appli mobile ne parlent plus
qu'à cette API (via `packages/core`).

- **En ligne aujourd'hui (lumoo.ml)** : l'ancienne version, encore branchée sur Supabase.
- **En cours** : branche `feat/api-laravel`, **poussée sur GitHub le 2026-12-03** (commits `622de0d`
  API, `ae6d071` front, `940359f` docs). Pas encore fusionnée dans `main` : Pull Request à ouvrir.

### Livré sur `feat/api-laravel` (testé en local)

| Partie | Ce qui marche |
|---|---|
| API | Docker (PHP 8.4, Laravel 13, PostgreSQL 16, Redis, Mailpit, file d'attente). Comptes et connexion (Sanctum : cookie pour le site, jeton pour le mobile), réinitialisation du mot de passe par e-mail. |
| API | Catalogue, catégories, publicités, moyens de paiement ; commandes client et invité, suivi par numéro ; espace livreur (missions, code de livraison à 4 chiffres). |
| API | Admin : commandes, assignation des livreurs, produits, utilisateurs, livreurs (pièces d'identité en stockage privé), preuves de paiement, statistiques, messages de contact avec réponse par e-mail. |
| API | Notifications (en base + push Expo via la file Redis, y compris pour les invités grâce au `device_id`). |
| API | Images : envoi réencodé en WebP ; l'adresse renvoyée s'adapte à l'appareil (site ou téléphone). Commande `supabase:import-images` qui rapatrie les images de l'ancien Supabase. |
| API | 108 tests automatiques, tous verts. |
| Site web | Toutes les pages branchées sur l'API. Chargement « façon LinkedIn » (squelettes animés). Image de remplacement quand une photo manque. |
| Mobile | Écrans branchés sur l'API (catalogue, panier, commande, suivi, compte, livraisons, notifications). `device_id` généré par expo-crypto. |
| Données | Vrai catalogue importé depuis Supabase en local : 18 produits, 4 publicités, 22 images. Les 3 preuves de paiement sont archivées en privé. |

Contrat de toutes les routes : [`docs/api/CONTRAT_API.md`](api/CONTRAT_API.md).

### Points ouverts

- 🔴 **Sécurité Supabase (production actuelle)** : la clé publique du site permet de lister et de
  télécharger les preuves de paiement du bucket `documents`. À corriger dans le tableau de bord
  Supabase (Storage → `documents` → Policies : retirer la lecture `anon`). Seul le propriétaire du
  compte Supabase peut le faire.
- 🟠 Vérification du téléphone par SMS : pas encore faite (routes `/phone/*` notées 🔲 dans le
  contrat). Il faut **choisir un fournisseur SMS**.
- 🟠 Le push sur un vrai téléphone n'a pas encore été testé avec l'API Laravel. Il faut un build
  EAS (development ou preview), pas Expo Go.
- 🟡 Le mobile n'a pas encore les squelettes de chargement (le site les a).
- 🟡 Le seeder recrée des produits de **démonstration**. En local, ils ont été masqués après l'import
  du vrai catalogue (voir § 2, étape 5).

---

## 2. Démarrer le projet chez un collègue

Prérequis : **Git**, **Node.js 20+**, **Docker Desktop** (démarré). Pas besoin de PHP ni de Composer.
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
docker compose exec php php artisan test          # doit afficher 108 passed
```

| Service | Adresse |
|---|---|
| API | http://localhost:8091/api/v1 |
| E-mails de test (Mailpit) | http://localhost:8026 |
| PostgreSQL | localhost:5434 |
| Redis | localhost:6381 |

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

### Pièges connus
- **Port 8090 interdit** sur certains PC Windows : un logiciel Wondershare l'occupe. Lumoo utilise
  donc **8091**.
- Après une modification du PHP : `docker compose restart queue`. Le conteneur de file d'attente
  garde l'ancien code en mémoire.
- `vendor/` est dans un volume Docker : Composer se lance toujours **dans** le conteneur.
- 401 sur `/auth/me` dans la console du navigateur quand on n'est pas connecté : c'est normal.

---

## 3. Sprints prévus (site web et appli mobile)

Proposition à valider ensemble. Durée indicative : 1 à 2 semaines par sprint. Chaque tâche a son
critère « fini quand ». Les sprints portent sur le **site** et le **mobile**. Le serveur (API) est
déjà prêt, sauf la mise en ligne (voir « Côté serveur » plus bas).

### Sprint 0 — Mise en commun (en cours)
- [x] Commiter et pousser `feat/api-laravel` (2026-12-03).
- [ ] Installation chez le collègue avec l'agent `lumoo-projet`. *Fini quand* le site s'ouvre chez
  lui avec le vrai catalogue.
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

### Sprint 2 — Site rapide sur les réseaux du Mali
Objectif : un site léger, qui s'ouvre vite en 3G, et propre côté accessibilité.
- [ ] **Arrêter le « fichier unique »** : aujourd'hui `vite-plugin-singlefile` met tout le site dans
  une seule page HTML. Le navigateur ne garde donc rien en cache, et chaque visiteur télécharge
  aussi tout l'espace admin. Il faut repasser au découpage normal de Vite.
- [ ] **Charger l'admin à part** (`React.lazy`) : `AdminPanel` et la bibliothèque Excel ne doivent
  être téléchargés que par les admins.
- [ ] **Découper `AdminPanel.tsx`** (3 400 lignes) : un fichier par onglet (tableau de bord,
  commandes, produits, utilisateurs, livreurs, paiements, messages, publicités).
- [ ] **Icônes** : remplacer les 7 boutons d'action qui utilisent un emoji (✏️, 🗑️…) par des
  icônes Lucide avec un texte (règle du `CLAUDE.md`).
- [ ] **Accessibilité** : contraste 4,5:1, focus visible au clavier, `aria-label` sur les boutons
  à icône seule, taille des zones cliquables ≥ 44 px.
- [ ] Vérifier l'import et l'export Excel du catalogue avec l'API.
- *Fini quand* : Lighthouse mobile ≥ 80 en Performance et ≥ 90 en Accessibilité sur l'accueil.

### Sprint 3 — Mobile au niveau du site
Objectif : une appli agréable sur un Android d'entrée de gamme, même avec un réseau faible.
- [ ] **Squelettes de chargement** sur l'accueil, le catalogue, « Mes commandes » et les
  livraisons, comme sur le site.
- [ ] **Tirer pour actualiser** sur les listes (commandes, livraisons, notifications).
- [ ] **Hors connexion** : garder le dernier catalogue en mémoire (AsyncStorage). Sans réseau, on
  le montre avec le message « Pas de connexion ». On ne perd pas le panier.
- [ ] **Paiement en ligne** (moyen de type « lien » dans `checkout.tsx`) : tester l'aller-retour vers
  la page de paiement, et vérifier que le statut vient bien du serveur, pas du retour de l'appli.
- [ ] **Build EAS `preview`** (fichier APK), installé sur un vrai téléphone.
- [ ] **Notifications push de bout en bout** :
  - client : changement de statut de sa commande ;
  - invité : sa commande, retrouvée grâce au `device_id` ;
  - livreur : nouvelle mission ;
  - admin : nouvelle commande.
- *Fini quand* : les 4 notifications arrivent sur le téléphone, appli fermée.

### Sprint 4 — Vérification du téléphone par SMS (site et mobile)
- [ ] ⚠️ **Décision d'abord** : choisir le fournisseur SMS (couverture Orange et Moov au Mali, prix,
  API).
- [ ] API : `POST /phone/send-code` et `POST /phone/verify` (3 codes par heure et par numéro).
- [ ] Les fonctions existent déjà côté front (`packages/core/src/services/phone.ts`) mais aucun écran
  ne les utilise. Ajouter la saisie du code à l'inscription et à la première commande, sur le site
  et sur le mobile (réutiliser `MaliPhoneInput`).
- *Fini quand* : un nouveau client ne peut pas commander sans avoir validé son numéro.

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
- Migrer les comptes et l'historique des commandes depuis Supabase.
- CI GitHub Actions : tests de l'API, vérification des types du site et du mobile à chaque envoi.
- Nettoyage : fichiers SQL Supabase, dossier `supabase/`, fichiers parasites à la racine
  (`out_index.html`, `tatus`, `tsc_errors.txt`).

### Plus tard (backlog)
- Paiement mobile automatique (Orange Money, Moov Money, Wave) à la place des preuves envoyées à la
  main.
- Espace admin dans l'appli mobile, si l'équipe en a besoin sur le terrain.

---

## Retours de test

> Problèmes trouvés en testant, notés par l'agent `lumoo-projet` (« note ce problème », puis « envoie
> mes retours »). Format : date — où — ce qui se passe — ce qu'on attendait. Cocher quand c'est corrigé.

_(aucun retour pour l'instant)_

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
