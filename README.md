# 🛍️ Lumoo - Boutique Alimentaire & Légumes Frais (Mali)

Lumoo est une application e-commerce moderne conçue pour le marché Malien, permettant la vente de produits alimentaires de base (riz, sucre, huile) et de légumes frais avec un système de suivi de commande et de gestion logistique complet.

## 🚀 Fonctionnalités Clés

### 👤 Espace Client
- **Catalogue Dynamique** : Navigation par catégories (Alimentaire / Légumes).
- **Produits Populaires** : Section dédiée aux meilleures ventes avec badges "Top", "Promo", "Bio".
- **Détails Produits** : Informations complètes, photos réelles et sélection de quantité via Modal.
- **Composeur de Panier** : Interface guidée pour créer et valider son panier facilement.
- **Suivi de Commande** : Interface en temps réel pour suivre l'état de sa livraison avec code de sécurité unique.
- **Mon Compte** : Gestion du profil (nom, email, téléphone, mot de passe) et photo de profil personnalisée.

### 🛵 Espace Livreur
- **Mon Compte (Bord Livreur)** : Liste des missions assignées.
- **Preuve de Livraison** : Système de validation par code unique (4 chiffres) fourni par le client.
- **Contact Client** : Accès rapide aux informations de livraison.

### 👨‍💼 Tableau de Bord Administrateur
- **Statistiques (Dashboard)** : Visualisation du CA total, commandes du jour, panier moyen et répartition des ventes.
- **Gestion des Commandes** : Suivi, modification, annulation et assignation des livreurs.
- **Gestion du Catalogue** : Ajout/Modification de produits avec téléchargement d'images et gestion des stocks.
- **Gestion Excel** : Importation et Exportation complète du catalogue au format Excel (sécurisé via `exceljs`).
- **Publicités** : Système de bannières publicitaires gérables par position (Top, Middle, Footer).
- **Gestion Utilisateurs** : Création, modification et blocage de comptes (Admin, Client, Livreur).

### 💳 Paiements Mobiles (Mali)
- 🟠 Orange Money
- 🔵 Moov Money
- 🐧 Wave
- 💵 Paiement à la livraison (Cash)

## 🛠️ Stack Technique
- **Site web** (`apps/web`) : React 19, TypeScript, Vite, Tailwind CSS 4.
- **Application mobile** (`apps/mobile`) : Expo (React Native), Expo Router, NativeWind.
- **Logique partagée** (`packages/core`) : client HTTP, services d'API, contextes React.
- **API** (`apps/api`) : Laravel 13 (PHP 8.4), Laravel Sanctum, PostgreSQL 16, Redis — le tout sous Docker.
- **Excel** : ExcelJS & read-excel-file.

Le front ne parle qu'à l'API : routes et formats dans [`docs/api/CONTRAT_API.md`](docs/api/CONTRAT_API.md).

## 📍 État du projet

Où on en est, démarrage pas à pas et sprints prévus : [`docs/ETAT_PROJET.md`](docs/ETAT_PROJET.md).
Avec Claude Code, demander à l'agent `darlie` : « où en est-on ? », « comment je démarre le projet ? ».

## ⚙️ Installation Locale

Prérequis : Node.js 20+, Docker Desktop. Pas besoin d'installer PHP ni Composer.

### 1. API (Docker)
```bash
cd apps/api
cp .env.example .env                     # identifiants PostgreSQL (changer le mot de passe)
cp laravel/.env.example laravel/.env     # même mot de passe dans DB_PASSWORD
docker compose up -d --build
docker compose exec php composer install
docker compose exec php php artisan key:generate
docker compose exec php php artisan migrate --seed
```
Pour créer le compte administrateur, renseigner `ADMIN_EMAIL` et `ADMIN_PASSWORD` (12 caractères minimum)
dans `laravel/.env` avant le `--seed`.

| Service | Adresse |
|---|---|
| API | http://localhost:8091/api/v1 |
| E-mails de test (Mailpit) | http://localhost:8026 |
| PostgreSQL | localhost:5434 |
| Redis | localhost:6381 |

Seule l'API (8091) est joignable depuis le réseau local (le téléphone de test en a besoin).
PostgreSQL, Redis et Mailpit n'écoutent que sur la machine elle-même (127.0.0.1) : voir
`apps/api/docker-compose.override.yml`.

Tests de l'API : `docker compose exec php php artisan test`

> `vendor/` vit dans un volume Docker (`lumoo_vendor`), pas dans le dossier du projet : sur Windows,
> le lire à travers le montage rendait chaque requête 30 fois plus lente. Les dépendances PHP
> s'installent donc toujours **dans le conteneur** (`docker compose exec php composer install` / `require`).
> Les droits d'écriture de `storage/` sont remis à chaque démarrage du conteneur PHP.

> Le conteneur `queue` traite la file d'attente Redis (envoi des notifications push Expo).
> Il garde le code en mémoire : après une modification du PHP, `docker compose restart queue`.

#### Rapatrier les images de l'ancien projet Supabase
Renseigner temporairement `SUPABASE_URL` et `SUPABASE_KEY` dans `apps/api/laravel/.env`, puis :
```bash
docker compose exec php php artisan supabase:import-images --dry-run   # simulation : ce qui serait fait
docker compose exec php php artisan supabase:import-images             # images des produits/pubs de même nom
docker compose exec php php artisan supabase:import-images --create-missing   # crée aussi les produits/pubs absents
docker compose exec php php artisan supabase:import-images --archive=documents --archive=livreur-identities
```
Chaque image est réencodée en WebP sur notre disque public ; plus aucun lien Supabase en base.
`--archive` copie un bucket tel quel dans `storage/app/private/supabase-archive/` (jamais servi).
La commande peut être relancée sans doublon. Retirer ensuite les deux lignes du `.env`.

### 2. Site web et mobile
```bash
npm install
cp .env.example .env                          # VITE_API_URL=http://localhost:8091
cp apps/mobile/.env.example apps/mobile/.env  # EXPO_PUBLIC_API_URL=http://<IP du PC>:8091
npm run dev:web                               # site sur http://localhost:5173
```
Le site doit tourner sur `localhost:5173` : c'est l'origine autorisée par l'API (cookies de session,
`SANCTUM_STATEFUL_DOMAINS` et `CORS_ALLOWED_ORIGINS` dans `apps/api/laravel/.env`).

Tests du front : `npm run test:core`

> Les anciens fichiers SQL Supabase (`supabase-schema.sql`, etc.) ne servent plus qu'à la migration des données existantes.

## 📚 Documentation interne
Mémoire « anti-galère » du projet — **à consulter avant de débugger un sujet déjà touché** :
- [`docs/JOURNAL.md`](docs/JOURNAL.md) — journal d'erreurs (symptôme → cause racine → fix → **prévention**).
- [`docs/features/`](docs/features/) — runbooks par système complexe (état réel + débug + extension), ex. [notifications](docs/features/notifications.md).
- [`docs/superpowers/plans/`](docs/superpowers/) — plans d'implémentation datés (ce qui *était à faire*).

## 📄 Licence
Propriété de KhalilSnaake - Lumoo App.
