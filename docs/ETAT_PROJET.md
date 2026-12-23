# Lumoo — État du projet

> Fichier tenu à jour par l'agent `darlie` (`.claude/agents/darlie.md`).
> Demandez-lui « où en est-on ? », « comment je démarre le projet ? » ou « mets à jour l'état ».
> Jamais de secret ici (mots de passe, clés, contenu des `.env`).

**Dernière mise à jour : 2026-12-23**

---

## 1. Où on en est

On remplace **Supabase** par une **API Laravel** à nous. Le site et l'appli mobile ne parlent plus
qu'à cette API (via `packages/core`).

- **En ligne aujourd'hui (lumoo.ml, depuis le 2026-12-09)** : la **nouvelle version** (boutique + API
  Laravel sur le VPS LWS, `https://lumoo.ml` et `https://api.lumoo.ml`). L'ancienne base Supabase ne
  reçoit plus rien ; les commandes de l'ancien site n'ont pas été migrées (seuls catalogue et comptes).
  `feat/api-laravel` fusionnée dans `main` (commit `9d2c9e8`). Moyens de paiement tous en « manual » /
  « cash » (aucun paiement en ligne tant que NG Pay n'est pas branché). E-mails envoyés pour de vrai
  par **Brevo** depuis `noreply@lumoo.ml` (depuis le 2026-12-09, testé avec « mot de passe oublié »).
  Espace admin aussi sur **https://office.lumoo.ml** (depuis le 2026-12-15, voir Sprint 5).
  Réception des e-mails : `contact@lumoo.ml` reçoit de nouveau (depuis le 2026-12-15, hébergement
  cPanel ResellerClub), webmail sur **https://webmail.lumoo.ml** (voir Sprint 5).
  Dernière mise en ligne : **2026-12-21**, fusions `0875bbf` (commit `8ab5ca5` : livraison, fournisseurs,
  son des notifications, page 404 et serveur injoignable) puis `b6612a7` (commit `1a57f68` : corrections
  des retours de Sarah) dans `main`. GitHub Actions entièrement vert (vérifié par l'équipe). La livraison
  est **activée et réglée en production depuis le 2026-12-23** (voir le journal).
  Mise en ligne précédente : fusion `61e497f` (2026-12-16). Panne du VPS le 2026-12-16
  (redémarrage sur l'ISO SystemRescue), réglée le jour même, disque intact (voir Sprint 5).
- **En cours** : branche `feat/api-laravel`, **poussée sur GitHub le 2026-12-03** (commits `622de0d`
  API, `ae6d071` front, `940359f` docs). **Fusionnée dans `main` le 2026-12-09** (commit `9d2c9e8`, voir ci-dessus) ; l’historique ci-dessous est gardé pour mémoire.
  Les commits `42d7fd8` et `dbbd53b` ont été poussés le 2026-12-04. Les commits `f6b9341`
  (Sprint 2) et `1cb5cee` (livreurs réservés à l'admin), du 2026-12-04, ne sont **pas encore poussés**.
  Le 2026-12-08, les commits `c773a26` (carnet d'adresses mobile) et `ef18a11` (connexion mobile comme
  sur le site, numéros internationaux) sont poussés, puis `ef4070e` (jeton push sans doublon) et
  `10e1a36` (suivi par numéro LUM-, icônes de copie) : la branche locale est à jour avec GitHub.
  Re-vérifié le 2026-12-08 (début de session, `darlie`) : rien de nouveau sur GitHub, mais le
  dossier de travail de Khalil contient des changements **non commités** (NG Pay à l'intérieur
  des moyens de paiement, voir ci-dessous).
- **Installation chez Khalil (Windows 11)** : faite le 2026-12-04, **refaite le 2026-12-08** après la
  mise à jour WSL qui a effacé les données Docker (voir « Pièges connus ») : vrai catalogue et 8 comptes
  Supabase réimportés, 243 tests API verts. L'appli mobile tourne sur un téléphone Android 16 via
  Expo Go (testée en partie, pas encore validée écran par écran).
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
| API | Jeton push (commit `ef4070e`, 2026-12-08) : `POST /api/v1/devices` (`DeviceController`) enregistre le jeton par un upsert atomique. Avant, deux envois simultanés du même jeton (lancement + connexion de l'appli) finissaient en erreur `device_tokens_token_unique` dans `laravel.log`. 243 tests API verts. |
| API | 126 tests automatiques, tous verts (2026-12-04) : import des comptes, miniatures, rôle livreur, droits de stockage compris. |
| Sécurité | Un livreur ne peut être créé que par un admin, depuis l'onglet **Livreurs** du tableau de bord (`POST /admin/couriers`, avec pièce d'identité et garant). `/admin/users` refuse le rôle livreur (création et changement de rôle). L'inscription publique crée toujours un client. (commit `1cb5cee`) |
| Site web | Toutes les pages branchées sur l'API. Chargement « façon LinkedIn » (squelettes animés). Image de remplacement quand une photo manque. |
| Site web (poussé sur `main` le 2026-12-15) | 2026-12-15 : refonte visuelle de la boutique (docs/design/REFONTE_2026.md) et **nouvelle console d'administration** (modèle : back-office SO-MOTO) : menu latéral, recherche globale (Ctrl + K), tableau de bord par période, tableaux paginés, fiche de commande, adresse par onglet (#/commandes). L'API gagne une route en lecture seule, `GET /admin/reports`, et trois filtres sur `GET /admin/orders` (aucune migration) : site et API doivent partir ensemble. |
| Sécurité (poussé sur `main` le 2026-12-15) | 2026-12-15 : **console d'administration séparée de la boutique**. Application à part `apps/admin` (port 5174 en local, office.lumoo.ml en ligne) ; plus aucun code d'administration dans la boutique (vérifié par GitHub Actions avant mise en ligne). Session et jeton CSRF propres à la console ; un admin ne se connecte plus sur la boutique ; l'API refuse `/admin/*` venant de la boutique ou d'un jeton mobile (`App\Support\AdminConsole`, `EnsureConsoleSeparation`). Rien à régler sur le serveur : l'adresse `office.` de `CORS_ALLOWED_ORIGINS` est reprise. 254 tests API verts. Commit `5f36250` (yaksonyak), récupéré ; en ligne, la console est construite dans le dossier `_console` de la livraison, servi seulement sur office.lumoo.ml (caché sur lumoo.ml, `deploy/Caddyfile`). |
| Boutique + console + mobile (en ligne, 2026-12-16) | Logo officiel **Moov Money** (image fournie par Khalil) dans les moyens de paiement : `moov-money.webp` 128 px sur la boutique et la console, `moov-money.png` 144 px sur l'appli (commit `5ee5b47`). |
| Boutique (en ligne, 2026-12-16) | Client connecté : l'en-tête affiche son nom et son numéro (ou son e-mail) à la place de « Mon compte » (commit `78f0223`). Retouches (commit `f22500d`) : bannière pub moins haute, barre de défilement masquée dans la fenêtre de connexion. |
| Console (en ligne, 2026-12-16) | Page **« Mon profil »** (`#/profil`, `ProfilTab.tsx`) sur le modèle de la page compte de la boutique : photo, nom, e-mail, mot de passe, carnet d'adresses, vérification du numéro (commit `eb248cd`). Page de connexion centrée, logo plus grand (commit `f22500d`). |
| Console (poussé sur `main` le 2026-12-15) | 2026-12-15 : formulaires refaits en **étapes sans défilement** (`apps/admin/src/components/admin/form.tsx` : `FormModal`, `Field`, `FileField`…), étoile rouge sur les champs obligatoires, erreurs en français sous chaque champ. Page de connexion redessinée. **Tableau de bord, menu et barre du haut refaits** (vert #074D2A, police Plus Jakarta Sans, couleurs dans `apps/admin/src/index.css`) : sections dans `apps/admin/src/components/admin/dashboard/`, courbe avec période précédente, alertes à traiter, recherche étendue aux livreurs, menu blanc repliable. Aucun changement de l'API. Non affichés faute de donnée : livraisons en retard, stock faible, note des livreurs, carte des quartiers, page Paramètres. |
| Livraison (en ligne, 2026-12-21) | Commit `8ab5ca5`. Réglable dans la console, menu **Livraison** : zones, quartiers, frais, créneaux avec un nombre de places, jours fermés, minimum de commande, seuil de livraison gratuite, offre de lancement. Au panier, sur le site et l'appli, le client choisit son quartier et son créneau. Ville limitée à Bamako et Kati. Le quartier est aussi dans le carnet d'adresses. **Désactivée par défaut en production.** |
| Fournisseurs (en ligne, 2026-12-21) | Commit `8ab5ca5`, console. Fournisseurs, prix d'achat par produit, ruptures, marges, produits vendus à perte. Réglages : coût d'un arrêt (500 F par défaut) et d'un km (100 F par défaut). Bloc **« Achat et bénéfice »** sur chaque commande : 3 plans selon l'adresse (meilleur choix, moins cher, moins d'arrêts), bénéfice estimé, liste envoyée au fournisseur par WhatsApp, choix à la main. Les prix d'achat ne sont jamais visibles du client ni du livreur. |
| Notifications (en ligne, 2026-12-21) | Commit `8ab5ca5`. Son signature Lumoo (le « marimba » choisi par Khalil) sur la boutique, la console et l'appli (canal Android « lumoo », son `lumoo_notif.wav`). Interrupteur « Son des notifications » dans la cloche. La console vérifie les notifications même quand l'onglet est caché ; le titre de l'onglet montre le nombre de non lues. |
| Erreurs (en ligne, 2026-12-21) | Commit `8ab5ca5`. Page 404 Lumoo : boutique, produit retiré, appli (`+not-found`) et pages d'erreur de l'API (404, 500, 503). Message « serveur injoignable / hors ligne » avec nouvelle tentative automatique et bouton « Commander sur WhatsApp » ; bandeau dans la console. Route d'API inconnue : message en français. |
| Corrections (en ligne, 2026-12-21) | Commit `1a57f68` : les 8 retours de la recette de Sarah du 2026-12-21. 7 confirmés corrigés par Sarah. Le 8e (panier latéral) a été corrigé ensuite par Khalil : tout le formulaire est gardé pendant la visite (adresse choisie ou tapée, GPS, quartier, créneau, paiement). À revérifier par Sarah. 293 tests API verts. |
| Mobile | Écrans branchés sur l'API (catalogue, panier, commande, suivi, compte, livraisons, notifications). `device_id` généré par expo-crypto. |
| Mobile | Carnet d'adresses (commit `c773a26`, 2026-12-08) : carte « Mes adresses de livraison » dans le Compte (ajout, modification, par défaut, suppression confirmée, GPS, voir sur la carte — `address-book.tsx`) ; à la commande, choix d'une adresse enregistrée (GPS repris) ou nouvelle adresse avec « Enregistrer cette adresse » (`delivery-address-picker.tsx`, `checkout.tsx`) ; confirmation avec icônes de copie à droite du n° et du code (bouton « Copier mon n° et mon code » retiré), cadenas en SVG ; suivi : champ du n° de commande avec titre, exemple court et aide. Vérifié par `tsc`, testé en partie sur Android 16 (Expo Go). |
| Mobile | Connexion comme sur le site (commit `ef18a11`, 2026-12-08) : client = numéro + code WhatsApp seulement (compte créé tout seul) ; identifiant + mot de passe derrière « Espace équipe (admins et livreurs) », avec « Mot de passe oublié » (`auth-form.tsx`). Fenêtre « prénom et nom » après la première connexion d'un nouveau client (`client-name-modal.tsx`). Champ numéro international `PhoneInput.tsx` (pays avec drapeaux) à la connexion, commande, compte, contact et changement de numéro ; `MaliPhoneInput` gardé pour le numéro mobile money. **Pas encore testé en entier sur téléphone.** |
| Site + mobile | Suivi par numéro LUM- et icônes de copie (commit `10e1a36`, 2026-12-08) : une commande se suit avec le seul numéro LUM- (le code de livraison sert seulement à la remise au livreur). Icône de copie (`CopyButton.tsx` sur le site, `copy-button.tsx` sur le mobile) à côté des numéros de commande et des codes de livraison : mobile = Commandes, détail, Suivi, Livraisons, confirmation ; site = suivi, confirmation (panier et panier latéral), Mon compte, admin Commandes. Confirmation : libellé « Numéro de commande et code de suivi ». Le mobile envoie encore le code en arrière-plan quand on ouvre le suivi depuis une commande enregistrée ou le détail (pour afficher adresse et livreur). |
| Données | Vrai catalogue importé depuis Supabase en local : 18 produits (17 publiés ; « Gombo Frais Local » est non publié côté Supabase), 5 catégories, 4 publicités, 22 photos en WebP. Les 15 produits de démo sont masqués. Les 3 preuves de paiement sont archivées en privé. |
| Paiement (en cours) | Changements locaux **non commités** (2026-12-08, `darlie`) : NG Pay n'est plus un moyen de paiement à part, il devient l'option « Payer en ligne » **à l'intérieur** des moyens Orange Money, Moov Money et Wave. Colonne `orders.pay_online` (fixée à la création), migration `2026_12_08_000001_ngpay_inside_mobile_money_methods` (supprime le moyen `ngpay`, marque les anciennes commandes), site (paiement en ligne dans le choix du moyen, pastille « Payé » admin), mobile (boîte de paiement `online-payment-box.tsx` au checkout et dans la commande), contrat API. À tester puis à commiter par Khalil. |
| Données | Comptes Supabase importés en local (2026-12-04) : 8 comptes (3 admins, 2 livreurs, 3 clients). Les commandes Supabase ne sont pas encore importées. |

Contrat de toutes les routes : [`docs/api/CONTRAT_API.md`](api/CONTRAT_API.md).

### Points ouverts

- 🔴 **URGENT — mot de passe de la base Supabase** : il a circulé dans une conversation. Il faut le
  réinitialiser (Supabase → Project Settings → Database → Reset database password), puis mettre la
  nouvelle chaîne dans `SUPABASE_DB_URL` seulement le temps d'un import. Seul le propriétaire du
  compte Supabase peut le faire. Toujours à faire au 2026-12-08 si ce n'est pas déjà fait (non vérifié).
- 🟡 **`ADMIN_PASSWORD` du `.env` local refusé par `AdminSeeder`** (constaté le 2026-12-08 chez Khalil) :
  à corriger. Non bloquant : les 3 admins Supabase sont importés et servent à se connecter.
- 🔴 **Sécurité Supabase (production actuelle)** : la clé publique du site permet de lister et de
  télécharger les preuves de paiement du bucket `documents`. À corriger dans le tableau de bord
  Supabase (Storage → `documents` → Policies : retirer la lecture `anon`). Seul le propriétaire du
  compte Supabase peut le faire.
- 🟠 Vérification du téléphone par **WhatsApp** : code fait (Sprint 4). Côté Meta (2026-12-07) : le
  +223 84 00 72 00 est connecté à l'API **en coexistence** (il reste dans l'appli WhatsApp Business),
  nom « Lumoo », moyen de paiement ajouté ; envoi testé avec succès depuis le numéro de test. Reste :
  créer le modèle d'authentification (refus « pas l'autorisation » à recréer après l'ajout du paiement),
  jeton permanent (utilisateur système), puis `PHONE_VERIFICATION_DRIVER=whatsapp`. Webhooks : à la mise en ligne.
- 🟡 **Sécurité — revérification Seydou (2026-12-06) : corrigé le 2026-12-07 par Khalil, à revérifier par Seydou**
  (non commité). Liens fabriqués sur `APP_URL` (forceRootUrl) + `trustHosts` hors local ; données
  saisies neutralisées dans les e-mails (`MailText`) et format du nom durci (`PersonName`, anciens noms
  tolérés s'ils restent inchangés) ; seuls les échecs de connexion comptent par identifiant (remis à zéro
  au succès), limites propres à mot de passe oublié / réinitialisation ; lien de confirmation : GET = page
  avec bouton, POST = confirmation, limite par compte + IP ; profil : adresse déjà prise acceptée en
  apparence + mail d'avertissement au titulaire ; règle des 60 s sur `code_sent_at` seul. Plafond
  10 codes/jour/numéro conservé (décision du propriétaire). **Reste** : `/auth/register` révèle toujours
  qu'une adresse a un compte (422, limité par `auth`) ; `server_name` strict dans nginx à faire en
  production (voir Sprint 5, « Côté serveur »).
  **Revérification Seydou + retest Sarah du 2026-12-07 : corrigés le 2026-12-07 par Khalil (non commité),
  à revérifier.** Blocage par identifiant levé par la réinitialisation et par la connexion par code (+ limite
  1 min de l'IP vidée) ; identifiant bloqué : seul un « appareil connu » du compte (`DeviceTrust` : cookie
  HttpOnly `lumoo_device` sur le site, `device_trust` dans l'appli) peut encore entrer avec le bon mot de
  passe, 5 échecs / 15 min par appareil ; sinon 429 immédiat, identique compte existant ou non. Mail de
  confirmation d'e-mail sans nom (« Bonjour, ») ; page du lien avec indice du compte (numéro masqué) +
  « Ce n'est pas vous ? » + `X-Frame-Options: DENY`. `MailText` : `.` entre deux lettres/chiffres → `[.]`,
  `:` collé → `[:]`, NFKC, invisibles retirés, références numériques au lieu des « \ » (texte brut propre) ;
  réponse au contact : objet neutralisé, message du visiteur plus cité. `PersonName` : NFKC, blancs → une
  espace, ≤ 2 diacritiques par lettre, une écriture par mot (latin, arabe, N'Ko), nom enregistré normalisé.
  Numéros maliens enregistrés partout en `+223XXXXXXXX` (mutateurs User/Order) + migration réversible
  `2026_12_07_000001_normalize_phone_numbers` (lancée en local : 10 lignes, aucun doublon).
- 🔴 **Mise en garde — notifications sur le téléphone** (depuis le 2026-12-21) : le serveur envoie
  maintenant les notifications sur le canal Android « lumoo ». Une ancienne version de l'appli n'a pas
  ce canal : elle n'affichera plus les notifications. **Il faut un nouveau build EAS avant de distribuer
  l'appli.** Le nouveau son ne marche aussi qu'avec ce build (pas dans Expo Go).
- 🟠 **Répartition des quartiers par axe à valider** par les livreurs (réglée le 2026-12-23) : Doumanzana,
  Fadjiguila, Daoudabougou, Niamakoro, Banankabougou, Dogodouman et Mountougoula sont incertains.
- 🟡 **Nouveau build mobile nécessaire** pour les corrections du 2026-12-23 (« Dès que possible » coché
  d'avance, ville déduite du quartier, quartier repris de l'adresse enregistrée) : vérifiées par les types seulement, pas sur un téléphone.
- 🟡 **Pas encore testé** (nouveautés du 2026-12-21) : le mobile (Expo) pour la livraison et la page
  404 ; « Jours fermés », « Planning du jour » et « Dès que possible » ; la page « serveur injoignable »
  de la console dans un navigateur.
- 🟡 **Panier latéral** : le formulaire gardé pendant la visite (retours du 2026-12-05 et du 2026-12-21)
  est corrigé par Khalil, **à revérifier par Sarah**.
- ⚪ Détail relevé par Sarah, pour plus tard : les places restantes d'un créneau (« 1 place ») ne sont
  pas lues par le lecteur d'écran.
- ⚪ Limite connue : une fausse adresse de la boutique répond 200 (c'est une application d'une seule
  page). La page 404 ajoute `noindex`, pour que Google ne la garde pas.
- 🟠 Le push sur un vrai téléphone n'a pas encore été testé avec l'API Laravel. Il faut un build
  EAS (development ou preview), pas Expo Go.
- 🟡 Squelettes, tirer pour actualiser et hors connexion faits sur le mobile (Sprint 3) ; à voir sur un vrai téléphone.
- 🟡 Le seeder recrée des produits de **démonstration**. En local, ils ont été masqués après l'import
  du vrai catalogue (voir § 2, étape 5).
- 🟠 **Import des commandes Supabase** : pas encore écrit. Il s'appuiera sur la correspondance des
  comptes gardée par `supabase:import-users`.
- 🟡 Appli mobile : tourne chez Khalil sur un Android 16 via Expo Go (2026-12-08) ; recette écran par
  écran encore à faire, carnet d'adresses compris.
- 🟡 `apps/web/src/components/UserManagement.tsx` est du **code mort** (jamais affiché), avec encore
  des boutons emoji. À supprimer.
- ~~🟡 La Pull Request `feat/api-laravel` → `main` n'est toujours pas ouverte.~~ Sans objet : la
  branche a été fusionnée directement dans `main` le 2026-12-09 (commit `9d2c9e8`), puis à chaque
  envoi (dernière fusion `82eaaa2`, 2026-12-15).
- ~~🔴 **Les adresses `@lumoo.ml` ne reçoivent aucun e-mail** (constaté le 2026-12-09, toujours ouvert au
  2026-12-15) : les MX pointent vers Mailhostbox (`us2.mx1/2/3.mailhostbox.com`), mais leur serveur
  répond « 554 Relay access denied » pour `contact@lumoo.ml` comme pour une adresse inventée : l'offre
  Mailhostbox semble expirée ou supprimée. Or `contact@lumoo.ml` est affichée sur le site (pied de page,
  en-tête, formulaire de contact, suppression de compte). Options, **pas encore choisies** : renvoi
  gratuit vers Gmail (ex. ImprovMX), Zoho Mail gratuit, ou renouveler Mailhostbox. L'envoi (Brevo,
  `noreply@`) n'est pas concerné. Tâche au Sprint 5.~~ **Réglé le 2026-12-15** : hébergement cPanel
  ResellerClub (`bh-33.webhostbox.net`), boîte `contact@lumoo.ml`, MX changé, test de réception réussi
  (détails au Sprint 5).
- 🔴 **Copie des sauvegardes hors du VPS** (prioritaire depuis le 2026-12-16) : les sauvegardes de la
  base restent sur le VPS (`/var/backups/lumoo`). La panne du 2026-12-16 a montré le risque : si le
  disque est perdu, tout est perdu. Tâche au Sprint 5.
- 🟠 **Panne du VPS du 2026-12-16** (réglée) : extinction vers 11 h 46, puis redémarrage sur l'ISO
  SystemRescue restée montée. Khalil a démonté l'ISO dans l'espace LWS et fait « Réinitialiser » (l'agent
  QEMU est absent : pas d'arrêt propre possible depuis LWS). Disque intact. **Reste** : demander au
  support LWS la cause de l'extinction.
- 🟡 **E-mails `@lumoo.ml` : DKIM pour les réponses** envoyées depuis `contact@lumoo.ml` (ouvert le
  2026-12-15). **SPF fait (2026-12-16)** : `v=spf1 +ip4:208.91.198.94 include:spf.brevo.com ~all`
  (l'ancienne redirection Mailhostbox est supprimée). **DKIM en attente** : Khalil copie la valeur
  « Suggested DKIM (TXT) Record » de cPanel › Email Deliverability pour `default._domainkey`, puis on
  l'ajoute dans les DNS Vercel. Sans DKIM, les réponses risquent encore d'arriver en spam. Tâche au Sprint 5.
- ⚪ **Restes de l'ancien Mailhostbox dans les DNS Vercel** (sans effet) : CNAME `smtp`, `imap`, `pop`
  et DKIM `20260613._domainkey` (l'ancien SPF a été remplacé le 2026-12-16). À supprimer, ou à repointer vers `bh-33.webhostbox.net` si
  Khalil veut configurer un client mail (Outlook, téléphone).
- 🟡 Excel : réimporter un fichier exporté crée des **doublons** (l'import ne met pas à jour les
  produits existants).
- ⚪ **Paiement NG Pay** (NG System, xtransfert.net) : étudié, **rien intégré** (décision du
  2026-12-04 : ne rien intégrer pour l'instant). 2 adresses (`/ngpay/payLink`,
  `/ngpay/check/status`) ; Orange Money, Moov, Sama Money, Wave, carte. Limites : pas d'environnement
  de test, filtrage par adresse IP, le retour automatique (callback) n'a ni signature ni montant :
  il faudra toujours revérifier par `check/status`. Questions à poser à NG System : frais, adresse de
  retour du client, valeurs possibles de `etat`, montant dans `check/status`, signature du callback,
  remboursements. **Mise à jour du 2026-12-08 : le code NG Pay existe (journal du 2026-12-07) et est
  en cours de refonte locale (non commitée) pour passer à l'intérieur des moyens de paiement ;
  toujours bloqué côté NG System par le filtrage IP (« Votre adresse IP n'est pas autorisée »,
  IP 41.73.110.155 à leur demander d'autoriser) — l'aller-retour réel reste donc à tester.**
- 🟡 **Changements non commités dans le dossier de travail** (constaté le 2026-12-08, `darlie`) :
  le refonte NG Pay ci-dessus (19 fichiers : API, site, mobile, contrat) + la migration
  `2026_12_08_000001`. À valider puis à commiter par Khalil. Ne pas toucher.
- 🟡 **Dossier parasite `lumoo-1.2/`** à la racine : copie de l'ancien dépôt (avec `node_modules`,
  SQL Supabase…). À retirer (nettoyage, voir « Côté serveur »).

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
npm run dev:admin           # console d'administration : http://localhost:5174 (obligatoirement ce port)
# Installation d'avant le 2026-12-15 : recopier dans apps/api/laravel/.env les lignes SANCTUM_STATEFUL_DOMAINS,
# CORS_ALLOWED_ORIGINS et ADMIN_ORIGINS de .env.example, sinon la console ne peut pas se connecter.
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
  administrateur, taper `wsl --update`, puis relancer Docker Desktop. **Attention** : le 2026-12-08
  (noyau WSL 2 manquant), cette mise à jour a **effacé les données Docker** (volumes `vendor` et
  PostgreSQL). Il a fallu tout refaire : `composer install`, `key:generate`, `migrate --seed`, réimport
  du catalogue (étape 5) et des comptes (étape 6).
- **Wi-Fi Windows classé « Public »** : le pare-feu peut bloquer le téléphone vers le PC (ports 8081
  pour Expo et 8091 pour l'API). Passer le réseau en « Privé », ou autoriser Docker Desktop et Node.js
  sur les réseaux privés.
- **`npx expo start` lancé en arrière-plan par Claude** : ajouter `--offline`. Sinon Expo CLI attend
  une connexion au compte Expo et Expo Go affiche « Something went wrong ».
- **Version d'Expo Go** : il faut celle du **SDK 54**. L'APK se télécharge sur expo.dev/go ;
  désinstaller d'abord la version du Play Store, sinon Android affiche « package non valide ».
- **L'IP du PC change** (box, autre Wi-Fi) : vérifier `EXPO_PUBLIC_API_URL` dans `apps/mobile/.env`
  (`ipconfig`, adresse IPv4 du Wi-Fi), puis relancer Expo.
- **`SUPABASE_DB_URL`** : utiliser l'adresse **Session pooler**, pas `db.<ref>.supabase.co`, et **pas
  d'espace** après le « = ».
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
- [x] **Configurer le mobile chez Khalil** : téléphone Android avec Expo Go, sur le même Wi-Fi que
  le PC (§ 2, étape 4). (2026-12-08 : Android 16, Expo Go SDK 54 ; testé en partie.)
- [x] **Carnet d'adresses sur le mobile** (commit `c773a26`, 2026-12-08), aligné sur le site : compte,
  commande, confirmation (copie du n° et du code), suivi. Vérifié par `tsc` ; **reste à valider écran
  par écran sur le téléphone**.
- [x] **Connexion comme sur le site** (commit `ef18a11`, 2026-12-08) : client = numéro + code WhatsApp
  (compte créé tout seul), « Espace équipe (admins et livreurs) » pour identifiant + mot de passe et
  « Mot de passe oublié » ; onglets Connexion/Inscription et Mot de passe/Code supprimés. Fenêtre
  « prénom et nom » après la première connexion d'un nouveau client.
- [x] **Numéros internationaux sur le mobile** (commit `ef18a11`) : `PhoneInput` (pays avec drapeaux,
  chiffres groupés, numéro collé avec indicatif) à la connexion, commande, compte, contact et changement
  de numéro ; validation par `isValidPhone`. `MaliPhoneInput` reste pour le numéro mobile money.
- [ ] **À tester sur le téléphone** : connexion par code avec un nouveau numéro puis fenêtre du nom ;
  Espace équipe (admin, livreur, mot de passe oublié) ; choix d'un pays étranger.
- [x] **Suivi par numéro LUM- et icônes de copie** (commit `10e1a36`, 2026-12-08, aussi sur le site) :
  suivi avec le seul numéro ; icône de copie du numéro et du code dans Commandes, détail, Suivi,
  Livraisons et confirmation. À noter : le code est encore envoyé en arrière-plan depuis une commande
  enregistrée ou le détail, pour afficher adresse et livreur. Test sur téléphone : non vérifié.
- [x] **Jeton push sans doublon** (commit `ef4070e`, 2026-12-08) : plus d'erreur
  `device_tokens_token_unique` quand l'appli envoie deux fois le même jeton au même moment.
- [x] **Squelettes de chargement** sur l'accueil, le catalogue, « Mes commandes », les notifications et
  les livraisons (`components/skeleton.tsx`, pulsation en opacité, figée si « réduire les animations »).
  (2026-12-04, vérifié sur Expo web ; reste à voir sur téléphone.)
- [x] **Tirer pour actualiser** sur le catalogue, l'accueil, les commandes, les notifications et les
  livraisons (2026-12-04). La liste « commandes récentes » d'un invité est locale : rien à actualiser.
- [x] **Hors connexion** : la première page de l'accueil et de chaque catégorie est gardée dans
  AsyncStorage (`lib/catalog-cache.ts`, `hooks/use-product-list.ts`). Sans réseau : bandeau « Pas de
  connexion » + bouton Réessayer ; sans copie, message « Impossible de charger les produits ». Le
  panier était déjà sauvegardé sur l'appareil. (2026-12-04, vérifié sur Expo web avec coupure réseau.)
- [ ] **Paiement en ligne** (refonte du 2026-12-08, non commitée : « Payer en ligne » à l'intérieur
  des moyens Orange Money / Moov / Wave, boîte `online-payment-box.tsx` sur le mobile) : tester
  l'aller-retour réel (bloqué tant que NG System n'a pas autorisé notre IP), et vérifier que le
  statut de paiement vient bien du serveur (`check/status`), pas du retour de l'appli.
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

- [ ] **Modèles WhatsApp** (décision du 2026-12-07) : un seul modèle **Authentification** `lumoo_code`
  pour tous les codes (connexion, commande sans compte, vérification du numéro ; jamais de mot de
  passe envoyé). Puis 4 modèles **Utilitaire** envoyés automatiquement au changement de statut :
  `commande_confirmee` (n°, total, code de remise, lien de suivi), `commande_en_route` (livreur et
  son numéro), `commande_livree`, `paiement_recu`. Marketing (promotions) plus tard, avec accord du client.
- [ ] **Numéros encore à normaliser** en +223XXXXXXXX (décision du 2026-12-07) : garant du livreur,
  `payment_phone`, numéro du formulaire de contact ; recherche admin qui trouve un numéro saisi avec espaces.
- Décision (2026-12-07) : noms limités aux écritures latine, arabe et N'Ko ; pas de tifinagh pour l'instant.

### Sprint 5 — Mise en ligne du site et de l'appli
- [ ] **VPS acheté le 2026-12-09** (LWS, `vps127779.serveur-vps.net`, IP 78.24.249.88, connexion root par
  clé SSH seulement). Site **et** API sur le VPS (plus Vercel), mise en production automatique à chaque
  push sur **main**. Procédure complète pour Khalil : skill `lumoo-vps`. Reste à faire, dans l'ordre :
  clé SSH de Khalil sur le VPS, DNS (`@`, `www`, `api` → 78.24.249.88), fusion dans main,
  `deploy/server-setup.sh`, secrets GitHub (Khalil, propriétaire du dépôt), secrets du serveur,
  première mise en ligne, import des données. Domaine : **lumoo.ml**, DNS gérés par **Vercel** (ns1/ns2.vercel-dns.com) où tourne encore l'ancien site :
  bascule en deux temps, `api` vers le VPS d'abord, `@` et `www` seulement le jour de la bascule (skill, étape 2).
  - [x] **2026-12-09 — étapes 1 à 4 du skill `lumoo-vps` faites** : clé SSH de Khalil OK ; DNS
    `api.lumoo.ml` → 78.24.249.88 (`lumoo.ml` et `www` restent sur l'ancien site Vercel jusqu'à la
    bascule) ; fichiers de déploiement sur main ; `deploy/server-setup.sh lumoo.ml <e-mail> main` exécuté
    avec succès.
  - Vérifié le 2026-12-09 : conteneurs caddy, database (healthy), nginx, php, queue, redis « Up » ;
    `https://api.lumoo.ml/up` → 200 ; `/api/v1/payment-methods` répond en JSON ; http → redirection 308
    vers https ; ports 5432 et 6379 fermés depuis l'extérieur ; sauvegarde quotidienne installée
    (`/etc/cron.d/lumoo-backup`, **mais cron manquait : voir correction du 2026-12-16 plus bas**) ; clé de déploiement générée sur le serveur dans `/root/lumoo-ci-key`
    (à copier dans le secret GitHub `VPS_SSH_KEY`, puis à effacer du serveur).
  - [x] Étape 5 (2026-12-09) : secrets GitHub `VPS_HOST`, `VPS_KNOWN_HOSTS`, `VPS_SSH_KEY` et variable
    `LUMOO_DOMAIN=lumoo.ml` enregistrés. Clé de déploiement effacée du serveur (`shred`) après une
    première mise en ligne réussie.
  - [ ] Étape 6 (partielle, 2026-12-09) : secrets du serveur via `set-env.sh`, par Khalil.
    - [x] Green API configuré sur le serveur (état « authorized » vérifié).
    - [ ] NG Pay : en attente de NG SYSTEM (autoriser l'IP 78.24.249.88), puis `set-env`
      `NGPAY_LOGIN` / `NGPAY_PASSWORD`.
    - [x] Compte admin : pas de `AdminSeeder` ; les 3 comptes admin de l'ancien site ont été importés
      (étape 8).
  - [x] Étape 7 (2026-12-09) : run manuel « Tests et mise en production » #3 tout vert (tests API,
    tests + construction de la boutique, mise en production) ; boutique installée dans
    `/opt/lumoo-web/releases`. Désormais, chaque push sur `main` est testé puis mis en ligne.
  - [x] Étape 8 (2026-12-09) : catalogue importé (18 produits dont 1 non publié, 4 publicités, photos et
    miniatures OK) et 8 comptes importés (dont 3 admins), 0 échec. Valeurs `SUPABASE_*` vidées du `.env`
    du serveur ensuite.
  - [ ] Étape 9 : vérifications. Reste : test de l'espace admin et d'une commande par l'équipe.
  - [x] **E-mails de production** (2026-12-09) : envoi par **Brevo** (offre gratuite, 300 e-mails/jour).
    - Domaine `lumoo.ml` authentifié chez Brevo (tout vert). Ajouté dans les DNS Vercel : TXT `brevo-code`
      sur `@` ; CNAME `brevo1._domainkey` → `b1.lumoo-ml.dkim.brevo.com` et `brevo2._domainkey` →
      `b2.lumoo-ml.dkim.brevo.com` ; CNAME de marque `mail`, `r.mail`, `img.mail` (→ `*.brand.brevosend.com`).
    - DMARC : une seule ligne `_dmarc` = `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` (l'ancienne
      `v=DMARC1; p=none;` supprimée via la CLI Vercel). SPF mailhostbox et enregistrements
      SendGrid / mailhostbox laissés intacts.
    - Expéditeur Brevo `noreply@lumoo.ml` (nom « Lumoo »). Serveur : `MAIL_MAILER=smtp`,
      `MAIL_HOST=smtp-relay.brevo.com`, `MAIL_PORT=587`, `MAIL_FROM_ADDRESS="noreply@lumoo.ml"` ;
      `MAIL_USERNAME` et `MAIL_PASSWORD` (clé SMTP Brevo « serveur-lumoo ») saisis par Khalil avec `set-env.sh`.
    - Piège : Brevo refuse une clé SMTP utilisée depuis une IP non autorisée (erreur
      `535 Authentication failed`). Corrigé en autorisant 78.24.249.88 dans Brevo › Settings › Sécurité ›
      IP autorisées.
    - Testé par Khalil : « mot de passe oublié » sur https://lumoo.ml → e-mail reçu, lien fonctionnel.
    - [ ] Optionnel : supprimer dans Brevo la clé SMTP inutilisée « serveur lumoo » (…zFnl4B).
  - [ ] **Copie des sauvegardes hors du VPS — prioritaire** (depuis la panne et la découverte du
    2026-12-16 ci-dessous).
  - [x] **Sauvegarde de nuit réparée** (2026-12-16) : `cron` n'était pas installé sur le VPS (absent par
    défaut sur Debian 13), donc la sauvegarde de 3 h (`/etc/cron.d/lumoo-backup`) n'avait **jamais
    tourné**. cron installé et activé ; première sauvegarde lancée à la main : OK, 1,6 Mo dans
    `/var/backups/lumoo`. `deploy/server-setup.sh` installe désormais cron (commit `cfbdb95`).
  - [x] **Erreur 502 après une mise en ligne** (2026-12-16, commit `93f5cb9`) : nginx gardait l'ancienne
    adresse du conteneur php recréé. Correctif dans `apps/api/docker/nginx/default.conf` : resolver
    Docker `127.0.0.11` + variable `$php_upstream`. `deploy/deploy.sh` redémarre aussi nginx (comme
    Caddy) quand sa configuration change.
  - [x] **Panne du VPS** (2026-12-16) : extinction vers 11 h 46, redémarrage sur l'ISO SystemRescue
    restée montée. Khalil a démonté l'ISO dans l'espace LWS puis « Réinitialiser » (agent QEMU absent :
    pas d'arrêt propre depuis LWS). Disque intact.
    - [ ] Demander au support LWS la cause de l'extinction.
  - [x] **Fusion `61e497f` dans `main`** (2026-12-16) : logo Moov Money, en-tête client, page « Mon
    profil » de la console, retouches de style (`f22500d`), correctifs cron et 502 ; mise en ligne réussie.
  - [x] **Fusion dans `main`** (2026-12-09, commit `9d2c9e8`) : mise en production automatique réussie
    (tests API, tests + construction de la boutique, mise en production) ; migration NG Pay passée en
    production ; moyens de paiement tous en « manual » / « cash ».
  - [x] **Bascule DNS de `@` et `www` vers 78.24.249.88** (2026-12-09) : dans Vercel, `lumoo.ml` et
    `www.lumoo.ml` détachés du projet « lumoo » (Disconnect Domain), puis enregistrements A `@` et `www`
    → 78.24.249.88 (TTL 60) dans les DNS Vercel. Résolution vérifiée chez 8.8.8.8, 1.1.1.1 et
    ns1.vercel-dns.com. Certificats obtenus par Caddy ; `https://lumoo.ml` → 200 (HSTS,
    `X-Frame-Options: DENY`) ; `www` et http redirigent vers `https://lumoo.ml` ; CORS OK entre `lumoo.ml`
    et `api.lumoo.ml`. Testé par Khalil : ça marche.
    - **Retour arrière possible** : supprimer les A `@` / `www` dans les DNS Vercel, puis rattacher
      `lumoo.ml` et `www.lumoo.ml` au projet Vercel « lumoo » (Add Existing). Avant la bascule :
      `lumoo.ml` redirigeait en 308 vers `www`, `www` en Production.
    - Enregistrements e-mail (mailhostbox, sendgrid, `_dmarc`, SPF) laissés intacts dans les DNS Vercel.
      Une authentification SendGrid existe déjà sur le domaine. (Finalement, les e-mails de production
      passent par Brevo, voir ci-dessus ; `_dmarc` a été modifié à cette occasion.)
  - [ ] Build EAS de l'appli avec `https://api.lumoo.ml`. **Depuis le 2026-12-21, obligatoire avant de
    distribuer l'appli** : le serveur envoie les notifications sur le canal Android « lumoo », qu'une
    ancienne version de l'appli n'a pas (voir « Points ouverts »).
  - [ ] Changer le mot de passe de la base Supabase.
  - [ ] Plus tard : arrêter puis supprimer l'ancien projet Vercel et le projet Supabase, quand plus rien
    n'en dépend.
  - Note : le `ssh` de Windows refusait la clé `lumoo_vps` (droits trop ouverts) ; corrigé avec `icacls`
    (lecture pour l'utilisateur seul).
  - Note (2026-12-15) : sur le VPS, `git` lancé en root dans `/opt/lumoo` refuse (« propriétaire
    douteux » : le dépôt appartient à `deploy`). Utiliser `sudo -u deploy git …`.
  - [x] **Bas de page du site** (2026-12-09, commit `b8f7f6e`, en production) : « Fait avec 💚 au Mali »
    retiré ; les liens légaux (À propos, CGU, CGV, Confidentialité, Mentions légales) passent sur la
    dernière ligne, à côté du copyright ; espace ajouté sous le pied de page pour que les boutons
    flottants ne les cachent plus.
  - [x] **Admin : supprimer un autre admin** (2026-12-09, commit `4185df2`, en production). Avant : 403
    alors que le site affichait le bouton. Désormais un admin peut supprimer un autre admin, mais jamais
    son propre compte (422) : il reste toujours au moins un admin. Avertissement dans la confirmation.
    Contrat API et tests mis à jour, 245 tests verts. Contexte : un compte admin en double (sans e-mail)
    à supprimer.
  - [x] **Sous-domaine https://office.lumoo.ml pour l'espace admin** (2026-12-15, commit `5d1d391`,
    fusion `82eaaa2`, en production, testé par Khalil) :
    - DNS Vercel : A `office` → 78.24.249.88 (TTL 60), ajouté par Khalil.
    - Caddy (`deploy/Caddyfile`) : site `office.<domaine>`, même build que la boutique,
      `X-Robots-Tag: noindex, nofollow`, `X-Frame-Options: DENY`. Certificat obtenu.
    - Site (`apps/web/src/App.tsx`) : sur `office.*`, connexion demandée si besoin, puis espace admin
      ouvert directement ; le fermer ramène à lumoo.ml. L'accès reste contrôlé par l'API (rôle admin) ;
      l'admin reste aussi accessible depuis lumoo.ml. **Dépassé depuis le 2026-12-15** : console séparée
      (`apps/admin`, commit `5f36250`), servie depuis `_console` sur office.lumoo.ml seulement ; la
      boutique ne contient plus de code admin (voir § 1).
    - Serveur (`laravel/.env`) : `CORS_ALLOWED_ORIGINS=https://lumoo.ml,https://office.lumoo.ml` et
      `SANCTUM_STATEFUL_DOMAINS=lumoo.ml,office.lumoo.ml` (`SESSION_DOMAIN=.lumoo.ml` ; depuis la séparation de la console, sessions distinctes).
    - `deploy/deploy.sh` redémarre désormais Caddy quand le `Caddyfile` change (sinon le conteneur garde
      l'ancien fichier). Pour cette première fois, redémarrage fait à la main.
  - [x] **Réception des e-mails `@lumoo.ml`** (constaté le 2026-12-09, réglé le 2026-12-15) :
    `contact@lumoo.ml`, affichée sur le site, ne recevait rien (Mailhostbox répondait « 554 Relay access
    denied », offre sans doute expirée).
    - Solution choisie par Khalil : hébergement **cPanel chez ResellerClub** (serveur
      `bh-33.webhostbox.net`, IP du serveur mail 208.91.198.94 ; IP partagée de l'hébergement donnée par
      Khalil : 208.91.199.157). Boîte `contact@lumoo.ml` créée dans cPanel › Email Accounts (mot de passe
      gardé par Khalil).
    - DNS Vercel (via la CLI Vercel, avec l'accord de Khalil) : les 3 MX `us2.mx1/2/3.mailhostbox.com`
      supprimés, remplacés par un MX `@` → `bh-33.webhostbox.net`, priorité 10 (TTL 60). Vérifié chez
      8.8.8.8, 1.1.1.1 et 9.9.9.9.
    - Test : e-mail envoyé par le serveur Lumoo (Brevo) à `contact@lumoo.ml` → reçu dans la boîte.
    - Webmail : **https://webmail.lumoo.ml** — A `webmail` → 78.24.249.88 (VPS) ; Caddy redirige (302)
      vers https://bh-33.webhostbox.net:2096/ (bloc dans `deploy/Caddyfile`, commit `495dca0`, fusion
      `37a928c`, mise en ligne réussie). Raison : AutoSSL de cPanel ne peut pas valider
      `webmail.lumoo.ml` (fichier de contrôle en 404), donc pas de cadenas si on pointe directement vers
      cPanel. Testé par Khalil sur téléphone.
    - `mail.lumoo.ml` laissé à Brevo (enregistrement de marque), à la demande de Khalil.
    - Piège : quand un enregistrement est remplacé, la zone Vercel répond un court instant avec son joker
      `*` (ALIAS Vercel), et la box Internet (Sobox) garde cette réponse ~25 min. Tester en données
      mobiles.
    - Dans cPanel › SSL/TLS Status, `lumoo.ml`, `www`, `mail`, `cpanel`, `webdisk`, `webmail` sont en
      erreur AutoSSL : normal, ils ne pointent pas vers cPanel (on peut les exclure d'AutoSSL).
    - [ ] Optionnel : exclure de l'AutoSSL de cPanel les domaines en échec.
  - [ ] **SPF et DKIM pour les réponses depuis `contact@lumoo.ml`** (voir « Points ouverts ») :
    - [x] SPF (2026-12-16) : `v=spf1 +ip4:208.91.198.94 include:spf.brevo.com ~all` ; l'ancienne
      redirection Mailhostbox est supprimée.
    - [ ] DKIM : Khalil copie la valeur « Suggested DKIM (TXT) Record » de cPanel › Email Deliverability
      pour `default._domainkey`, puis on l'ajoute dans les DNS Vercel.
  - [ ] Nettoyer les restes Mailhostbox dans les DNS Vercel (CNAME `smtp`, `imap`, `pop`, DKIM
    `20260613._domainkey`), ou les repointer vers `bh-33.webhostbox.net` pour un client mail.
  - [ ] Optionnel : se déconnecter de la CLI Vercel sur le PC une fois les réglages DNS terminés.
- ~~[ ] Site (Vercel) : `VITE_API_URL` vers l'API de production, test complet sur le vrai domaine.~~
  Sans objet depuis la bascule du 2026-12-09 : le site est servi par le VPS (plus Vercel), construit
  par GitHub Actions avec l'API de production. Le test complet reste dans « Recette finale » ci-dessous.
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
- Production : `APP_ENV=production` et `APP_URL=https://api…` (liens signés et `trustHosts` en dépendent).
  nginx : `server_name` strict (le domaine de l'API) + un `server` par défaut qui répond 444 aux autres
  hôtes. Pas fait dans `docker/nginx/default.conf` : le même fichier sert en local, où le téléphone
  appelle l'API par l'IP du PC (192.168.x.x).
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

_(recette site du 2026-12-05 par Sarah, connexion par numéro et code WhatsApp (commit `fd144ff`),
Edge en 1366 et 375 px ; chaque problème vu deux fois)_

- [x] 2026-12-05 — site, « Créer mon panier » (gênant) — étapes : commande sans compte jusqu'à
  « Commande réussie », puis « Confirmer par WhatsApp ». Le message WhatsApp préparé contient
  « Articles : » vide et « Total : 0 FCFA », parce que le panier est vidé avant (`clearCart()` puis lecture de
  `items` / `totalPrice` dans `CartBuilder.tsx`) — on attendait la liste des articles et le vrai total. Corrigé : le message est construit à partir de la commande renvoyée par l'API (`orderWhatsAppUrl`, `packages/core`), site et mobile.
- [x] 2026-12-05 — site, connexion et profil (mineur) — quand la limite d'envois est atteinte (3ᵉ code
  demandé dans la minute depuis la même adresse IP, ou 11ᵉ essai de code dans la minute), le message
  sous le bouton est en anglais : « Too Many Attempts. » (429 du middleware `throttle`) — on attendait
  un message en français, par exemple « Trop de demandes. Réessayez dans 1 minute. ». Corrigé : toutes les limites répondent « Trop de demandes. Réessayez dans N min. » (`bootstrap/app.php`), site et mobile l'affichent.
- [x] 2026-12-05 — site, panier latéral « Mon panier » → « Valider la commande » (mineur) — aux étapes
  formulaire, paiement et confirmation, la croix du panier est cachée sous l'écran de commande : il ne
  reste qu'une flèche retour de 32 px sans `aria-label`. En 375 px, il faut deux appuis pour fermer, et
  Échap ne ferme pas — on attendait une croix « Fermer » visible à chaque étape (≥ 44 px, avec `aria-label`).
  La croix de l'en-tête du panier n'a pas non plus d'`aria-label` et fait 32 px. Corrigé : croix « Fermer le panier » de 44 px à chaque étape, flèche retour de 44 px avec `aria-label`, Échap ferme, focus gardé dans le panier.
- [x] 2026-12-05 — site, fenêtre de connexion (mineur, accessibilité) — elle n'a ni `role="dialog"` ni
  `aria-modal`, et le focus reste sur la page : la touche Tab parcourt d'abord la page derrière
  (« Créer mon panier », produits…). Les onglets « Mot de passe / Code WhatsApp » ne répondent pas aux
  flèches (modèle `tablist`) — on attendait le focus placé dans la fenêtre et gardé dedans, et des
  onglets qui changent avec ← →. Corrigé : `AuthDialog.tsx` (`role="dialog"`, `aria-modal`, focus piégé et rendu, Échap) ; onglets au clavier (← → Début Fin).
- [x] 2026-12-05 — site, commande sans compte (mineur) — après le bon code, la boîte « Vérifiez votre
  numéro » disparaît sans message, parce que le client est maintenant connecté et que la boîte n'est plus
  exigée. Rien n'indique « Numéro vérifié » ni qu'on est connecté — on attendait « Numéro vérifié » affiché. Corrigé : « Numéro vérifié — vous êtes connecté » reste affiché et est annoncé (`role="status"`), site et mobile.
- [x] 2026-12-05 — site, connexion en 375 px (mineur) — « Mot de passe oublié ? » et « Pas de mot de passe ? »
  passent sur deux lignes et se touchent, sans espace entre eux — on attendait deux liens bien séparés. Corrigé : liens séparés (retour à la ligne avec espace).
- [x] 2026-12-05 — site, champs mot de passe (mineur, Edge) — deux icônes « œil » s'affichent dans
  le champ quand on tape : celle de Lumoo et celle d'Edge (`::-ms-reveal`). Cela se voit à la connexion
  et dans le profil — on attendait une seule icône. Corrigé : `::-ms-reveal` masqué (`index.css`).
- [x] 2026-12-05 — site, profil (mineur) — le numéro d'un compte créé par code s'affiche « +22370000001 »,
  celui d'un compte inscrit « +223 70000002 » — on attendait le même format partout, par exemple
  « +223 70 00 00 01 ». Corrigé : `formatMaliPhone` (`packages/core`) partout à l'affichage, site et mobile ; stockage inchangé.
- [x] 2026-12-05 — site, commande (mineur, accessibilité) — les champs « Nom », « Adresse » et « Ville »
  de « Créer mon panier » n'ont qu'un texte d'exemple, sans étiquette. Dans le panier latéral, les
  étiquettes existent mais ne sont pas reliées à leur champ (pas de `htmlFor`) — on attendait une
  étiquette liée à chaque champ. Corrigé : étiquettes reliées (`htmlFor`/`id`) dans « Créer mon panier » et le panier latéral.
- [x] 2026-12-05 — API, à arbitrer (risque en production) — l'envoi de code est limité à 2 par minute et
  10 par heure **par adresse IP**. Au Mali, beaucoup de clients d'un même opérateur mobile sortent
  par la même adresse IP (NAT d'opérateur). Ils pourraient être bloqués entre eux — on attendait une limite
  surtout par numéro, et plus large par IP. Corrigé : code récent (60 s) non remplacé, 5/h par couple (numéro, IP), 10/jour par numéro, 30/h par IP.

_(retest par Sarah des corrections ci-dessus, Edge en 1366 et 375 px, chaque point vu deux fois)_

- [x] 2026-12-05 — site, retest — **confirmé corrigé** : commande sans compte de bout en bout ; « Numéro vérifié — vous
  êtes connecté » affiché et annoncé (`role="status"`) ; le message « Confirmer par WhatsApp » (URL wa.me) contient le
  numéro de commande, chaque article avec sa quantité et le vrai total (54 000 FCFA en 1366, 43 000 FCFA en 375).
- [x] 2026-12-05 — site, retest — **confirmé corrigé** : panier latéral. Croix « Fermer le panier » de 44 × 44 px
  visible aux étapes liste, formulaire, paiement et confirmation (un seul appui ferme) ; flèches retour de 44 px avec
  `aria-label` ; Échap ferme à chaque étape ; Tab et Maj+Tab restent dans le panier ; focus rendu au bouton du panier.
- [x] 2026-12-05 — site, retest — **confirmé corrigé** : fenêtre de connexion (`role="dialog"`, `aria-modal`, focus
  placé sur « Fermer », Tab piégé, Échap ferme) ; onglets Mot de passe / Code WhatsApp avec ← → Début Fin.
- [x] 2026-12-05 — site, retest — **confirmé corrigé** : en 375 px, « Mot de passe oublié ? » et « Pas de mot de
  passe ? » l'un sous l'autre, 8 px d'écart, 44 px de haut ; une seule icône œil dans Edge (connexion).
- [x] 2026-12-05 — site, retest — **confirmé corrigé** : profil, numéro affiché « +223 70 00 00 11 » (en-tête du
  profil et encart « Numéro vérifié ») ; e-mail ajouté → « en attente de confirmation » → lien reçu dans Mailpit →
  page « Adresse confirmée » → e-mail affiché dans le profil. Le suivi de commande du site n'affiche que le numéro du
  livreur : non vérifié (aucun livreur assigné sur les commandes de test).
- [x] 2026-12-05 — site, retest — **confirmé corrigé** : étiquettes Nom / Adresse / Ville / Téléphone reliées à leur
  champ dans « Créer mon panier » et dans le panier latéral (clic sur l'étiquette = focus dans le champ).
- [x] 2026-12-05 — site, retest — **confirmé corrigé** : 11ᵉ essai de code dans la minute → « Trop de demandes.
  Réessayez dans 1 min. », en français, sous le champ du code.
- [ ] 2026-12-05 — site, fenêtre de connexion en 375 px (mineur, accessibilité) — ouverte depuis « Menu » →
  « Connexion / Inscription », puis fermée par Échap : le focus retombe sur le haut de la page (`body`), car l'entrée
  du menu a disparu — on attendait le focus rendu au bouton « Menu ». (En 1366, il revient bien sur « Connexion ».)
- [x] 2026-12-05 — site, panier latéral (mineur) — à l'étape paiement, Échap (ou la croix) puis réouverture du
  panier : l'adresse et la ville saisies sont effacées (le nom et le numéro reviennent du profil), « Continuer vers le
  paiement » reste grisé jusqu'à les ressaisir — on attendait le formulaire gardé, comme dans « Créer mon panier ».
  → **Corrigé, à revérifier** (Khalil, 2026-12-21, commit `1a57f68`, en ligne) : tout le formulaire du panier
  latéral est gardé pendant la visite. À revérifier par Sarah.
  → **Confirmé corrigé** (contre-recette de Sarah, 2026-12-22, en local, 1366 et 375) : nouvelle adresse
  tapée, ville, GPS et paiement « à la livraison » sont toujours là après fermeture et réouverture du panier.
- [ ] 2026-12-05 — site / API, commandes (mineur) — le numéro du client n'est pas enregistré au même format selon
  le parcours : « +223 70000011 » (avec espace) pour une commande passée par « Créer mon panier », « +22370000013 »
  pour une commande passée par le panier latéral (vu sur 2 commandes de chaque). L'affichage est correct grâce à
  `formatMaliPhone`, mais une recherche par numéro peut en manquer — on attendait le format international
  « +223XXXXXXXX » partout (normalisé par l'API).
- [ ] 2026-12-05 — mobile — retest **non fait** : pas de téléphone disponible.

Parcours OK le 2026-12-05 (1366 et 375 px) :
- commande sans compte avec code faux (« Code incorrect. Il vous reste 4 essais. », sous le champ),
  puis bon code ;
- connexion automatique, champs du formulaire gardés, commande passée, message « Retrouvez vos
  commandes… », commande visible dans « Mes commandes » ;
- croix de « Créer mon panier » à chaque étape ;
- déconnexion puis connexion par « Code WhatsApp », commande retrouvée ;
- profil : mot de passe défini sans mot de passe actuel, e-mail ajouté. Connexion ensuite par numéro
  (« 70 00 00 01 », « 70000001 » ou « +22370000001 ») + mot de passe, et par e-mail + mot de passe ;
- inscription par e-mail, numéro vérifié dans le profil, puis connexion numéro + mot de passe.

Contraste du bouton vert WhatsApp (texte gris foncé sur `#25D366`) : environ 8,9:1, OK. Hauteur 48 px,
focus visible.

Non testés :
- admin, onglet Utilisateurs : Sarah n'a pas les identifiants admin, qui ne sont que dans le `.env`, et
  la création d'un admin de test a été refusée. Dans le code, « (vérifié par code WhatsApp) » n'apparaît
  que dans « Voir le profil », pas sur la carte de la liste. L'API renvoie bien `email: null` et
  `phone_verified` pour un compte sans e-mail ;
- mobile sur téléphone.

_(retest par Sarah des corrections de sécurité non commitées, Edge en 1366 et 375 px, chaque problème vu
deux fois ; comptes e-mail + mot de passe, Mailpit local)_

- [x] 2026-12-07 — site, connexion (gênant) — étapes : 10 mauvais mots de passe pour un même e-mail
  (5, attendre 1 min, 5, attendre 1 min), 11ᵉ essai → « Trop de tentatives de connexion pour cet identifiant.
  Réessayez dans 12 min, ou utilisez « Mot de passe oublié ». » ; faire « Mot de passe oublié » → lien reçu →
  nouveau mot de passe enregistré → se connecter avec le nouveau mot de passe : toujours refusé avec le même
  message (encore vu 1 min plus tard, « dans 11 min »). Le compteur d'échecs par identifiant n'est pas remis à
  zéro par la réinitialisation — on attendait la connexion acceptée juste après la réinitialisation, comme le
  message le suggère. → **Corrigé le 2026-12-07 (Khalil)** : la réinitialisation (et la connexion par code)
  remet à zéro les échecs du compte ; vérifié en local (blocage + reset par le lien du mail → connexion 200).
- [x] 2026-12-07 — site, connexion (mineur) — étapes : 5 mauvais mots de passe en moins d'une minute, puis
  aussitôt « Mot de passe oublié », réinitialisation et connexion avec le nouveau mot de passe : « Trop de
  demandes. Réessayez dans 1 min. » (limite 5/min par identifiant et IP, qui compte aussi les essais d'avant la
  réinitialisation). Ça passe une minute plus tard — on attendait la connexion acceptée tout de suite après la
  réinitialisation. → **Corrigé le 2026-12-07 (Khalil)** : la limite 1 min (identifiant + IP) est vidée aussi.
- [x] 2026-12-07 — site, profil → « Modifier mes informations » (mineur, accessibilité) — un nom refusé
  (« Awa 2 », « site.com », « [x](y) ») affiche « Erreur : Le nom ne peut contenir que des lettres… » dans une
  bulle en haut à droite qui disparaît après 3 s, sans annonce aux lecteurs d'écran ; le champ « Nom complet » est
  hors de l'écran (en haut du formulaire, l'écran reste sur le bouton « Enregistrer ») et n'est pas marqué en
  erreur — on attendait le message sous le champ « Nom complet », gardé à l'écran, avec le focus ramené sur le
  champ. (À l'inscription, le message s'affiche bien en haut du formulaire, visible.) → **Corrigé le 2026-12-07
  (Khalil)** : message sous le champ, persistant, `aria-invalid` + `aria-describedby`, focus ramené sur le
  champ ; idem pour les autres champs du formulaire et sur le mobile (« Modifier mes infos »). À retester.

Confirmé corrigé le 2026-12-07 (1366 et 375 px) :
- inscription : « Aïssata Traoré », « N'Golo Kanté » (et « N’Golo Kanté »), « Jean-Baptiste », « M. Diarra »
  acceptés ; « Awa 2 », « site.com », « [x](y) » refusés avec « Le nom ne peut contenir que des lettres, des
  espaces et les signes - ' . », en français, visible au-dessus du formulaire. Mêmes résultats dans le profil ;
- profil, ajout d'un e-mail : « en attente de confirmation » → mail « Confirmez votre adresse e-mail » → le lien
  ouvre une page en français (`lang="fr"`) avec le bouton « Confirmer mon adresse » ; rien n'est confirmé avant le
  clic (l'adresse reste en attente) ; après le clic « Adresse confirmée » et adresse visible dans le profil.
  Bouton 48 px de haut (66 px en 375, texte sur deux lignes), texte 16 px, contour de focus de 3 px au clavier,
  pas de défilement horizontal en 375 ;
- profil, adresse déjà utilisée par un autre compte : même écran « en attente » ; l'adresse reçoit « Cette
  adresse a déjà un compte », sans lien de confirmation ;
- 5 mauvais mots de passe → « Identifiant ou mot de passe incorrect. » ; « Mot de passe oublié » juste après →
  mail reçu, réinitialisation acceptée (voir la limite d'une minute ci-dessus) ;
- noms dans les mails (confirmation, réinitialisation) : « N'Golo Kanté », « N’Golo Kanté », « Sékou Koné »,
  « M. Diarra », « Jean-Baptiste » corrects, sans `\` ni entité HTML ;
- non-régression : accueil, ajout au panier et panier latéral, suivi (numéro inconnu → « Commande introuvable »),
  sans erreur JavaScript.

Non testés le 2026-12-07 : connexion par code WhatsApp et commande sans compte (modèle Meta pas encore créé :
envoi réel impossible, et pas d'envoi vers un numéro qui pourrait appartenir à quelqu'un) ; admin (pas
d'identifiants) ; mobile (pas de téléphone).

_(recette du 2026-12-17 par l'équipe d'agents, recette faite à la main dans le navigateur — les sous-agents
sarah/seydou tombaient en erreur réseau ; API Laravel en local sur 8091, boutique 5173, console 5174)_

- [ ] 2026-12-17 — API, `GET /api/v1/auth/me` sans session (gênant) — avec `Accept: */*` (navigation de
  page, rechargement) la réponse est un **500** `Route [login] not defined` (le middleware `auth:sanctum`
  tente de rediriger vers une route `login` qui n'existe pas côté API) au lieu d'un 401 ; avec
  `Accept: application/json` (client `packages/core`, qui envoie toujours cet en-tête) c'est bien un 401.
  Conséquence vécue : à la déconnexion de la console, la page restait figée sur « Vérification de votre
  session… » au rechargement, jusqu'à ce que l'API retrouve sa session. À corriger par Khalil : soit définir
  une route `login`, soit remplacer le `redirect()->guest(...)` par une réponse 401 côté API.
- [x] 2026-12-17 — Boutique, parcours visiteur complet (OK) — visite → panier → formulaire de livraison
  (Cli Test, +223 77 00 00 03, Badalabougou, Bamako) → code WhatsApp de démo lu dans `laravel.log`
  (272804) → paiement « Paiement à la livraison » (Moov Money bien absent, `hasMoov=false`) → confirmation :
  commande **LUM-MXQLE7J8-89T8149V**, code de livraison **6818**. La commande apparaît dans la console
  (Commandes : « Cli Test +223 77 00 00 03 · En attente · 30 000 FCFA · Bamako · sans livreur ») et
  l'admin reçoit la notification « Nouvelle commande — Cli Test — 30 000 F (Bamako) ».
- [x] 2026-12-17 — Console, séparation des rôles (OK) — la console refuse les non-admins :
  `cli-sar@lumoo.test` (client) et `liv-sar@lumoo.test` (livreur), même mot de passe, reçoivent tous deux le
  403 « Cet espace est réservé aux administrateurs. » L'admin passe (menu profil : Mon profil, Voir la
  boutique, Se déconnecter).
- [x] 2026-12-17 — Boutique, retouches demandées par le propriétaire (OK) — bannière publicitaire moins
  haute (ratio 16/4.5 mobile, 21/5 bureau, `AdBanner.tsx`) ; barre de défilement masquée dans la fenêtre de
  connexion (`hide-scrollbar`, `AuthDialog.tsx`) ; fond de la section « Commander chez Lumoo » passé au
  `#e8efc1` (fait par le propriétaire lui-même).

_(recette du 2026-12-21 par Sarah : créneaux et frais de livraison, fournisseurs. En local seulement
(boutique 5173, console 5174, API 8091), Edge en 1366 et 375 px, comptes de test `@lumoo.test`. Chaque
problème a été vu au moins deux fois, sauf mention contraire. Les captures sont dans le dossier temporaire
de la session.)_

- [x] 2026-12-21 — site (bloquant) — panier latéral et « Composer mon panier », choix du créneau. Étapes :
  activer les créneaux dans la console, ouvrir la commande, choisir un quartier. Les pastilles de créneau
  affichent « NaN h – NaN h », et le lecteur d'écran lit « Demain, NaN h à NaN h ». Vu en 1366 et 375, dans
  les deux parcours. Le client ne voit pas l'heure qu'il choisit. Cause : `deliveryHour()` (`packages/core`,
  `services/delivery.ts`) attend « 14:00 », mais reçoit `start`/`end` au format ISO
  (« 2026-12-22T17:00:00+00:00 »). On attendait « 17 h – 19 h ». L'API renvoie déjà un `label` correct
  (« Demain 17 h – 19 h »), et le suivi, le tableau de bord, la console et le message WhatsApp l'affichent
  bien. Le mobile n'a pas été testé dans un navigateur, mais `delivery-choice.tsx` appelle la même fonction de
  la même façon : il est sûrement touché aussi.
- [x] 2026-12-21 — admin, Fournisseurs → « Prix par produit » (gênant) — étapes : ouvrir « Prix par
  produit », passer dans « Fournisseurs et prix », changer un prix directement dans le tableau (toast « Prix
  de … : 21 000 FCFA »), puis revenir à « Prix par produit ». Le meilleur prix, la marge et le compteur
  « Vendus à perte » gardent l'ancienne valeur jusqu'à « Actualiser » ou un rechargement. Vu deux fois :
  21 000 puis 26 000 (le produit, vendu à perte, ne passait pas dans le filtre). On attendait des chiffres
  à jour. Piste : `savePrice` de `SupplierPrices.tsx` n'appelle pas `onChanged()`, alors que l'ajout et
  l'interrupteur l'appellent.
- [x] 2026-12-21 — admin, Fournisseurs en 375 px (gênant) — étapes : choisir un fournisseur, puis aller au
  bloc « Prix d'achat chez … ». La liste « Produit » fait 514 px de large et le bouton « Ajouter » aussi, dans
  un bloc de 343 px. Ils sortent de la carte, et la page glisse à gauche quand on y arrive (bord gauche des
  cartes coupé). Cause probable : la liste prend la largeur de l'option la plus longue (« Riz Long Grain
  Parfumé Libidor 50kg — vendu 24 000 FCFA »). On attendait des champs à la largeur de l'écran
  (`min-w-0` / `w-full`).
- [x] 2026-12-21 — site, tableau de bord client « Mes commandes » (gênant) — la carte d'une commande montre le
  quartier, le créneau et le montant total (6 950 F), mais pas les frais de livraison. Vu en 1366 et 375. On
  attendait « Livraison : 500 F » (ou « Offerte »), comme dans le suivi de commande, qui l'affiche bien.
- [x] 2026-12-21 — site, panier latéral (détail) — choisir un quartier et un créneau, revenir au panier, le
  fermer, ajouter un produit, puis rouvrir et cliquer « Commander ». Le créneau est perdu (vu en 1366 et
  375), et le quartier aussi : vide en 1366 ; en 375 il revient à celui de l'adresse enregistrée au lieu de
  celui choisi. On attendait le choix gardé. C'est la même famille que le retour du 2026-12-05 sur l'adresse
  effacée. → **Corrigé, à revérifier** (voir la contre-recette ci-dessous).
- [x] 2026-12-21 — site, message WhatsApp de « Composer mon panier » (détail, vu une fois ; la règle du code
  le confirme) — quand la livraison est offerte (seuil de zone atteint ou offre de lancement), le message
  finit par « Total : 31 000 FCFA » sans rien sur la livraison. On attendait « Livraison : offerte » pour
  que l'équipe le voie. Avec des frais, le message est complet : « Articles : 6 000 FCFA / Livraison :
  500 FCFA / Total à payer : 6 500 FCFA ».
- [x] 2026-12-21 — admin, Fournisseurs (détail, accessibilité) — les boutons icône seule « Modifier »,
  « Supprimer » (liste des fournisseurs) et « Retirer » (tableau des prix) font 42 × 44 px, en 1366 comme en
  375. On attendait au moins 44 × 44 px : `RowAction` avec `label=""` garde le `px-2.5`.
- [x] 2026-12-21 — admin, Fournisseurs en 375 px (détail) — dans la liste, le nom et le numéro sont serrés dans
  une colonne d'environ 110 px, à cause des 4 boutons à droite. Résultat : « Grossiste / Test A » et
  « +223 99 99 02 / 01 » coupés sur deux lignes. Dans la fiche commande en 375, « Course estimée (1 arrêt,
  8 km) » met « − / 1 300 FCFA » sur deux lignes, le signe moins seul. On attendait le montant sur une seule
  ligne (`whitespace-nowrap`).

_(contre-recette par Sarah, le même jour, après les corrections de Khalil. En local, Edge en 1366 et 375 px,
pages rechargées, nouvelles données de test `@lumoo.test` supprimées ensuite. Chaque point a été vu au
moins deux fois.)_

- [x] 2026-12-21 — retest, créneaux (bloquant) — **corrigé**. Les pastilles affichent « 8 h – 10 h »,
  « 14 h – 16 h · 2 places », « 17 h – 19 h · complet » (désactivé) ou « · 1 place ». Le lecteur d'écran lit
  « Demain, 17 h à 19 h ». Vu dans le panier latéral (1366 et 375) et dans « Composer mon panier » (1366 et
  375). Les places restantes ne sont pas lues par le lecteur d'écran (« 1 place » est visible seulement) :
  c'est un détail, à garder pour plus tard.
- [x] 2026-12-21 — retest, « Prix par produit » (gênant) — **corrigé**. Trois changements de prix faits dans
  « Fournisseurs et prix » (A : 21 000, puis 26 000 ; B : 26 500), puis retour à l'onglet sans recharger. Le
  meilleur prix et la marge suivent à chaque fois (22 000 → 21 000 → 23 000 → 26 000), et « Vendus à
  perte » passe de 0 à 1, avec le produit dans le filtre.
- [x] 2026-12-21 — retest, Fournisseurs en 375 px (gênant) — **corrigé**. Dans « Prix d'achat chez … », la
  liste « Produit » et le bouton « Ajouter » font 301 px dans un formulaire de 341 px. Rien ne dépasse, la
  page ne défile pas à l'horizontale et ne glisse plus quand on arrive sur le bloc.
- [x] 2026-12-21 — retest, tableau de bord et suivi (gênant) — **corrigé**. Le tableau de bord affiche
  « Frais de livraison : 500 F » (375) et « Frais de livraison : Offerte » (1366). Le suivi affiche
  « Livraison : Offerte » quand la livraison est gratuite, et toujours le montant quand il y a des frais.
- [x] 2026-12-21 — retest, panier latéral : quartier et créneau gardés (détail) — **en partie corrigé**, puis
  **confirmé corrigé** le 2026-12-22 (voir la fin de cette entrée).
  → **Corrigé ensuite par Khalil, à revérifier par Sarah** (2026-12-21, commit `1a57f68`, en ligne) : tout
  le formulaire du panier latéral est gardé pendant la visite (adresse choisie ou tapée, GPS, quartier,
  créneau, paiement). Cela règle aussi l'adresse effacée (retour du 2026-12-05) et la question
  « 1366 / 375 » ci-dessous : le choix du client est gardé.
  - Le créneau est gardé quand on ferme puis rouvre le panier (vu en 1366 et 375), et il est bien vidé
    après une commande.
  - Le quartier est gardé tant que le client n'a pas d'adresse enregistrée.
  - Avec une adresse enregistrée, le quartier choisi (Faladié) revient à celui de l'adresse
    (Badalabougou) à la réouverture. C'est le cas en 375, ce qui est accepté, mais **aussi en 1366** (vu deux
    fois). À trancher : on accepte le même comportement sur ordinateur, ou on garde le choix du client ?
  - L'adresse saisie à la main est toujours effacée à la réouverture : c'est le retour du 2026-12-05, encore
    ouvert.
  - **Contre-recette du commit `1a57f68` : confirmé corrigé** (Sarah, 2026-12-22, en local, 1366 et 375,
    API à 16 workers). Le 2026-12-21, elle n'avait pas pu être faite : l'API locale tombait dès qu'une page
    se chargeait.
    - Adresse enregistrée « Bureau » + autre quartier (Faladié) + créneau : les trois sont gardés à la
      réouverture. Le quartier ne revient plus à celui de l'adresse, la question « 1366 / 375 » est réglée.
    - Nouvelle adresse tapée, ville, GPS et moyen de paiement : gardés.
    - Invité (nom, téléphone, adresse, ville, quartier, créneau) : gardés.
    - F5 : le quartier repart de l'adresse par défaut et le créneau est vide (voulu).
    - Après une commande : le créneau est vidé, le reste est gardé.
    - Une adresse enregistrée choisie pour la première fois applique son quartier (Kati) et son GPS.
    - « Composer mon panier » : quartier, frais (500 F en zone 1, 1 000 F en zone 2), créneau et commande OK.
    - Reste un point : le créneau passe d'un compte à l'autre (nouvelle entrée ci-dessous).
- [x] 2026-12-22 — site, panier latéral (mineur) — sur le même appareil, le client A choisit un créneau
  (ex. « Aujourd'hui, 17 h à 19 h »), ferme le panier, se déconnecte ; le client B se connecte et ouvre le
  formulaire de commande : le créneau du client A est déjà sélectionné (vu 3 fois, en 1366 et en 375).
  L'adresse, le quartier et le nom sont bien ceux du client B. On attendait un créneau vide pour un autre
  compte. Le quartier et le créneau mémorisés dans `useDeliveryChoice` (`packages/core`) ne sont pas liés au
  compte connecté, alors que le reste du formulaire l'est.
  → **Corrigé par Khalil, à revérifier par Sarah** (2026-12-22) : le quartier et le créneau mémorisés sont
  liés au compte connecté (site : panier latéral et « Composer mon panier » ; appli : commande). Un autre
  compte, ou un changement de compte écran ouvert, repart d'un choix vide.
  → **Confirmé corrigé** (contre-recette de Sarah, 2026-12-22, commit `a5be2f1`, en local, 1366 et 375 ;
  vérifié sur le site seulement, pas sur l'appli).
  - Panier latéral : A choisit Faladié et un créneau, puis se déconnecte. B se connecte : le quartier est celui
    de son adresse par défaut (Lafiabougou) et aucun créneau n'est choisi.
  - « Composer mon panier », même enchaînement : B arrive sans quartier ni créneau.
  - Invité qui choisit Faladié et un créneau, puis se connecte : panier latéral et composeur repartent avec
    le quartier de son adresse par défaut et sans créneau (voulu).
  - Non-régression : même compte, fermer puis rouvrir garde le quartier et le créneau ; invité aussi
    (nom, téléphone, adresse, quartier, créneau) ; après une commande le créneau est vidé ; F5 repart à zéro.
  - Aucune erreur JavaScript.
- [ ] 2026-12-22 — site, « Composer mon panier » (détail) — client avec une adresse enregistrée : choisir un
  autre quartier que celui de l'adresse (ex. Faladié) et un créneau, fermer le composeur puis le rouvrir
  jusqu'au formulaire. Le créneau est gardé, mais le quartier revient à celui de l'adresse par défaut
  (Badalabougou), vu 2 fois (1366 et 375). On attendait le quartier choisi, comme dans le panier latéral
  depuis `1a57f68`. Dans le code, le composeur ne passe pas `initialSelected` à `DeliveryAddressPicker`, qui
  réapplique donc l'adresse par défaut à chaque ouverture. Pas une régression de `a5be2f1`.
  → **Corrigé par Khalil, à revérifier par Sarah** (2026-12-22) : le composeur garde l'adresse choisie
  (`initialSelected` / `onSelectedChange`), remise à zéro si le compte change.
- [x] 2026-12-22 — site, panier de base (retest, 1366 et 375, invité) — **OK**. Ajout de 2 produits (pastille
  « 2 »), + et − sur les quantités (total de ligne, sous-total, « Total des articles » et bouton « Commander »
  justes : 28 000 → 76 000 → 52 000 F), panier gardé après F5. Récapitulatif du formulaire : « Livraison : selon
  le quartier », puis 500 F à Badalabougou (52 500 F), puis Faladié « Offerte » au-delà de 30 000 F (52 000 F).
  Retrait d'un article, puis du dernier : panier vide (« Voir les produits »), toujours vide après F5. Pas de
  bouton « Vider le panier » : on retire les articles un par un (constat, pas un bug). Un invité ne peut pas
  passer au paiement sans le code WhatsApp de vérification du numéro : c'est voulu, et je n'ai pas demandé de
  code. Pas d'erreur JavaScript ni de réponse HTTP en erreur (hors `/auth/me` en invité).
- [x] 2026-12-23 — site, cloche en visiteur (375, 768, 1280) — **OK**. La cloche fait 44 × 44 px et
  l'appui ouvre la fenêtre de connexion. En 375 et 768, elle est entre le logo et le panier, et le logo reste
  centré (centre du logo = centre de l'écran). En 1280, elle est dans la barre de droite. Aucune erreur
  JavaScript.
- [x] 2026-12-23 — site, page « Mon compte » refaite et cloche une fois connecté — **OK** (vérifié par
  Claude après le retour de l'API locale, compte cli-sar, 375, 768 et 1280). En-tête, carte verte et compteurs,
  onglets, carte de commande, profil (erreur « Saisissez votre nom complet. » sous le champ avec le focus,
  Annuler), adresses, suppression → Annuler, Échap. Aucun bouton < 44 px, pas de défilement horizontal, aucune
  erreur JavaScript. Corrigé pendant la vérification : initiales à la place du rond vide, onglets sur une ligne,
  pas de cadre de focus sur le titre. Non testé : compte livreur (« Valider la livraison »).
  Essai précédent de Sarah :
  2026-12-23 — site, page « Mon compte » refaite et cloche une fois connecté — pas vérifié (Sarah, en
  local, branche `fix/retours-test-2312`). Connexion impossible pendant toute la session : l'API locale ne
  répondait plus à temps (« Impossible de joindre Lumoo »). Même les vérifications que le navigateur envoie
  avant `/phone/send-code` et `/auth/login` étaient abandonnées (499 dans nginx). Testé par code WhatsApp
  (2 fois) et par « Espace livreur » (2 fois). Entre deux essais, `curl` mesurait de 0,2 à plus de 40 s. À refaire
  quand l'API locale tiendra : en-tête, carte verte et compteurs, onglets et clavier, cartes de commande,
  profil (erreur sous le nom, Annuler), adresses, suppression → Annuler, Échap et Tab, compte livreur
  (« Valider la livraison »).
- [x] 2026-12-21 — retest, message WhatsApp avec livraison offerte — **corrigé**. Avec l'offre de lancement,
  le message finit par « Articles : 6 000 FCFA / Livraison : offerte / Total à payer : 6 000 FCFA » (375).
  Même chose en 1366 pour Kati (31 000 FCFA).
- [x] 2026-12-21 — retest, boutons icône seule des fournisseurs — **corrigé**. « Modifier », « Supprimer »
  et « Retirer » font 44 × 44 px, en 1366 comme en 375.
- [x] 2026-12-21 — retest, console en 375 px (détail) — **corrigé**.
  - Liste des fournisseurs : le nom, le quartier et le contact, puis le numéro « +223 99 99 02 01 » sur sa
    propre ligne ; les boutons (WhatsApp, interrupteur, crayon, corbeille) sont en dessous.
  - « Achat et bénéfice » : « − 1 300 FCFA » et « − 2 600 FCFA » tiennent sur une seule ligne.
- Pendant la contre-recette : aucune erreur JavaScript, et aucune réponse HTTP en erreur en dehors de la
  connexion.

Parcours OK le 2026-12-21 (1366 et 375 px, sans erreur JavaScript ni réponse HTTP en erreur, sauf les 422
voulus) :
- console, Livraison : zones (500 et 1 000 FCFA, offerte dès 30 000), quartiers rattachés un par un et par
  lot, 21 créneaux créés d'un coup (capacité 2 et 1 pour avoir « X places » et « complet »), minimum
  3 000 FCFA, seuil 50 000 FCFA, offre de lancement (aide « En cours… jusqu'au 31 décembre ») ;
- site : quartiers groupés par commune (Commune II à VI, Environs) ; Ville limitée à « Bamako / Kati »
  (commande et carnet d'adresses) ; « selon le quartier » tant qu'aucun quartier n'est choisi ; « 500 F CFA
  barré + Offerte » (seuil de zone, et offre de lancement avec le bandeau « Livraison offerte jusqu'au
  31 décembre ! ») ; « complet » désactivé et barré, « 1 place » / « 2 places » ; bouton bloqué avec un
  message clair (« Choisissez votre quartier. », « Choisissez un créneau de livraison. », « Le minimum de
  commande n'est pas atteint. », plus l'encart « Commande minimum : 3 000 F CFA. Ajoutez encore… ») ; un
  créneau plein disparaît bien (capacité 1 → « complet ») ; carnet d'adresses avec le champ « Quartier »,
  et le quartier de l'adresse enregistrée est repris tout seul à la commande ; suivi de commande avec
  « Livraison prévue », les frais et le total ;
- console, fiche commande : créneau, « Quartier : Badalabougou · Zone 1 : proche », frais (500 FCFA ou
  « Offerte ») et total à payer ;
- console, Fournisseurs : création avec quartier et GPS, prix d'achat, modification dans le tableau (marge en
  rouge quand le prix d'achat dépasse le prix de vente), rupture (ligne grisée), actif/inactif (badge
  « Désactivé »), suppression (refusée avec un message clair si le fournisseur a déjà servi pour une
  commande), filtres « Sans fournisseur » et « Vendus à perte » (après rechargement), réglages coût par arrêt
  et coût par km enregistrés (700 / 150 encore là après rechargement) ;
- console, « Achat et bénéfice » : « Meilleur choix » marqué « Conseillé », « Le moins cher » et « Le moins
  d'arrêts » (fusionné avec « aussi le moins d'arrêts »), chiffres cohérents (achats, marge, frais de
  livraison payés, course, bénéfice) ; « Choisir ce plan » ; lien « Envoyer la liste » vers `wa.me/223…` du
  fournisseur avec la liste, les prix unitaires et le total (aucun message envoyé) ; « Pas de numéro
  WhatsApp » pour un fournisseur sans numéro ; choix à la main article par article ; avertissement « Aucun
  fournisseur disponible pour : … » ; état vide « Aucun fournisseur n'a de prix pour ces articles » ;
- les prix d'achat n'apparaissent jamais côté client (suivi, tableau de bord, toutes les réponses de l'API
  lues) ni dans l'espace livreur (`/deliveries` : ni `purchase_price` ni `supplier`) ;
- console en 375 px : focus clavier visible partout (contour de 2 px, anneau sur le champ de recherche),
  textes en français, pas de défilement horizontal de la page (les onglets et tableaux défilent dans leur
  bloc).

Non testés le 2026-12-21 : mobile (Expo) ; « Jours fermés » et « Planning du jour » ; « Dès que possible ».
L'API locale saturait par moments (`pm.max_children` = 5 atteint, réponses de 10 à 60 s, une fois une
déconnexion de la console) : c'est une limite de l'environnement local, pas un bug noté ici.

---

## Mise à jour du 8 décembre 2026 (début de session, `darlie`)

Revue de l'état réel du dépôt par rapport à ce fichier. Constats :

1. **Synchronisation** : `git fetch` fait, branche `feat/api-laravel` à jour avec GitHub
   (dernier commit `ca01e52` ; aucun nouveau sur l'origine).
2. **Travail de Khalil non commité** : refonte du paiement en ligne (NG Pay à l'intérieur des
   moyens de paiement) — 19 fichiers modifiés (API, site, mobile, contrat) + migration
   `2026_12_08_000001`. Rien de tout ça n'était décrit ici : ajouté au § 1 (table « Livré »,
   ligne « Paiement (en cours) »), aux points ouverts et au Sprint 3.
3. **Dossier parasite** `lumoo-1.2/` à la racine (copie de l'ancien dépôt, avec `node_modules`
   et les SQL Supabase) : ajouté aux points ouverts ; à retirer lors du nettoyage.
4. **Retours de test restants** (section « Retours de test ») : les 4 points ouverts du
   2026-12-05 (focus du menu en 375, formulaire effacé du panier latéral, format du numéro
   dans les commandes, retest mobile) et le point téléphone du 2026-12-04 sont toujours non
   résolus. Ils restent la priorité de la recette (Sprint 1).
5. **Aucun code modifié par `darlie`** : seules les lignes ci-dessus de ce fichier sont changées.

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
- **2026-12-07** — Poussé sur GitHub. Fusion avec le commit `d960032` (yaksonyak, autre version du
  Sprint 2) : notre version est gardée (plus complète), on reprend son rechargement automatique
  (`apps/web/src/utils/lazy.ts`, `lazyWithReload`) pour les fenêtres et onglets admin chargés à part.
  WhatsApp : +223 84 00 72 00 connecté à l'API en coexistence ; modèle de code encore à créer.
- **2026-12-07** — **Décision : connexion client = numéro de téléphone + code WhatsApp uniquement**
  (site). L'onglet « Créer un compte » et le mot de passe disparaissent de l'écran client : un numéro
  nouveau crée le compte, puis une fenêtre demande le nom (`ClientNameDialog`, « Plus tard » possible).
  Admins et livreurs : lien « Espace équipe » (identifiant + mot de passe, mot de passe oublié) — l'API
  leur refuse toujours le code. `needsClientName` / `DEFAULT_CLIENT_NAME` dans `packages/core`. Testé
  dans Chromium en 375 px. **Mobile pas encore aligné** (`auth-form.tsx` garde mot de passe + inscription).
- **2026-12-07** — Politique de confidentialité développée (`packages/core/src/legal/documents.ts`, site +
  mobile) : 14 parties tirées des données réellement collectées (compte par numéro, commandes, GPS,
  preuves de paiement, dossiers livreurs, code WhatsApp via Meta, notifications Expo, hébergement,
  durées, suppression du compte, sécurité, droits, APDP). **À compléter par le propriétaire** (entre
  crochets) : raison sociale et adresse, n° de récépissé APDP, hébergeur du serveur, service d'e-mails,
  garanties des transferts hors Mali, durées (inactivité, commandes, messages, dossiers livreurs),
  délai de réponse. Puis validation par un juriste.
- **2026-12-07** — **Envoi du code par Green API** (green-api.com) ajouté à côté de Meta :
  `PHONE_VERIFICATION_DRIVER=greenapi`, réglages `GREEN_API_URL`, `GREEN_API_ID_INSTANCE`, `GREEN_API_TOKEN`
  (`GreenApiCodeSender`, message texte, sans modèle à faire approuver, vers n'importe quel numéro
  WhatsApp). Instance reliée au **+223 75 16 04 88** (et non au 84 00 72 00) ; activée dans le `.env` local
  du PC de yaksonyak. Les tests forcent le mode « log » (`phpunit.xml`) : jamais d'envoi réel. 222 tests
  verts. **Limite** : le forfait gratuit Green API « Developer » n'écrit qu'à 3 numéros ; pour tous les
  clients, il faut un forfait payant (console Green API). Green API passe par WhatsApp Web (non officiel) :
  risque de blocage du numéro en cas de gros volume ; Meta (API Cloud) reste la voie officielle.
- **2026-12-07** — **Numéros de tous les pays** (décision : le préfixe du numéro permet de choisir le pays).
  Site : le champ `MaliPhoneInput` devient `PhoneInput`, avec un choix du pays sur l'indicatif (Mali par
  défaut, puis 26 pays : voisins, Afrique de l'Ouest, Maghreb, France, Europe, États-Unis, Chine, Golfe).
  Coller « +33… » choisit le pays tout seul. Restent **Mali seulement** : numéro de paiement mobile money
  et numéros des livreurs et garants. Partagé : `packages/core/src/utils/phone.ts` (`parsePhone`,
  `isValidPhone`, `formatPhone` qui remplace `formatMaliPhone`). API : `PhoneNumber::normalize` accepte
  `+indicatif` ou `00indicatif` (8 à 15 chiffres) ; sans indicatif, seuls 8 chiffres (Mali). 224 tests API
  et 32 tests core verts. Sous Windows, les drapeaux des autres pays s'affichent en lettres (« SN ») ;
  sur Android et iPhone, en vrais drapeaux. **Pas encore fait sur le mobile** (Expo : toujours Mali seul).
  Mise à jour le même jour : vrais drapeaux en SVG partout (paquet `country-flag-icons`, 27 drapeaux
  importés, ~14 Ko), liste des pays maison avec drapeaux (`CountryPicker` : flèches, Entrée, Échap, lettre
  pour aller au pays). La fenêtre de bienvenue d'un nouveau client demande **prénom et nom** (deux champs,
  enregistrés ensemble dans `name`) ; parcours testé dans le navigateur avec un numéro sénégalais.
- **2026-12-07** — **Paiement en ligne NG Pay** (NG SYSTEM, plateforme XTRANSFERT ; identifiants reçus par
  e-mail, seulement dans le `.env` local). Une page NG Pay propose Orange
  Money, Moov Money, Sama Money, Wave et carte (carte dès 1 000 F). API : moyen de paiement `ngpay` (type
  `online`, **créé désactivé**), table `online_payments`, `orders.paid_at` / `paid_via`, routes
  `POST /orders/{id}/payment/ngpay`, `GET /orders/{id}/payment`, `POST /payments/ngpay/callback`. Le rappel
  de NG Pay **n'est pas signé** : il déclenche seulement une vérification `check/status`, seule preuve de
  paiement. Site : « Payer en ligne » au moment de commander (onglet NG Pay ouvert pendant le clic),
  bloc de paiement sur la confirmation et dans « Mes commandes » (vérification toutes les 5 s), pastille
  « Payé » côté admin, notification admin « Paiement reçu ». Mobile : moyen masqué (pas encore fait).
  234 tests API verts (10 nouveaux, NG Pay simulé) ; parcours testé dans le navigateur avec NG Pay simulé.
  **Bloquant** : NG Pay refuse encore notre adresse IP (« Votre adresse IP n'est pas autorisée »). À envoyer
  à NG SYSTEM : IP du PC de test **41.73.110.155** (peut changer avec la box internet) et, plus tard, celle
  du serveur de production. Puis activer « Payer en ligne » dans l'admin (onglet Paiements). En local, NG Pay
  ne peut pas appeler `localhost` : la vérification par le site suffit ; en production, l'adresse de rappel
  est `APP_URL/api/v1/payments/ngpay/callback` (ou `NGPAY_CALLBACK_URL`).
- **2026-12-07** — **Plusieurs adresses de livraison** par client (carnet d'adresses : Maison, Bureau,
  Famille ou un nom libre ; 10 au plus ; une « par défaut », recopiée dans le profil). API : table
  `user_addresses` (l'adresse déjà dans chaque profil y est reprise, par défaut), routes
  `/auth/me/addresses`, `addresses` dans le compte connecté, `save_address` / `address_label` à la commande.
  Site : section « Mes adresses de livraison » dans Mon profil (ajouter, modifier, par défaut, supprimer
  avec confirmation, GPS facultatif) ; à la commande, choix parmi les adresses enregistrées ou « Livrer à
  une nouvelle adresse », avec « Enregistrer cette adresse dans mes adresses » (coché par défaut).
  243 tests API verts (9 nouveaux) ; parcours testé dans le navigateur sur petit écran. Corrigé au passage :
  la fenêtre « prénom et nom » remplaçait chaque « s » par une espace (« Moussa » → « Mou a »).
  Mobile : pas encore fait (la commande garde la saisie libre de l'adresse).
- **2026-12-08** — Commit `c773a26` poussé : **carnet d'adresses sur le mobile** (carte « Mes adresses de
  livraison » dans le Compte ; à la commande, adresse enregistrée avec son GPS ou nouvelle adresse à
  enregistrer ; confirmation avec icônes de copie du n° et du code, cadenas SVG ; suivi avec titre, exemple
  et aide). Vérifié par `tsc`, testé en partie sur Android 16 via Expo Go. Installation chez Khalil
  **refaite** : la mise à jour WSL (noyau WSL 2 manquant, `wsl --update`) a effacé les données Docker ;
  `composer install`, clé générée, `migrate --seed`, réimport Supabase du catalogue (18 produits dont 17
  publiés, 5 catégories, 4 publicités) et des 8 comptes (3 admins, 2 livreurs), puis `SUPABASE_*` vidés.
  Numéro +223 75 16 04 88 vérifié sur un compte admin. 243 tests API verts. 5 pièges ajoutés (§ 2).
  Reste : `ADMIN_PASSWORD` local refusé par `AdminSeeder` (non bloquant) ; mot de passe Supabase à changer.
- **2026-12-08** — Commit `ef18a11` poussé : **connexion mobile alignée sur le site** (client = numéro +
  code WhatsApp, compte créé tout seul ; « Espace équipe (admins et livreurs) » pour identifiant + mot de
  passe, avec « Mot de passe oublié » ; onglets Connexion/Inscription et Mot de passe/Code supprimés),
  fenêtre « prénom et nom » après la première connexion d'un nouveau client (`client-name-modal.tsx`,
  comme `ClientNameDialog` du site), champ numéro international `PhoneInput` (connexion, commande, compte,
  contact, changement de numéro ; `MaliPhoneInput` gardé pour le mobile money), texte « Gratuit : ton
  numéro WhatsApp suffit. » dans « Créez votre compte ». Reste à tester sur le téléphone : nouveau numéro
  + fenêtre du nom, Espace équipe, pays étranger.
- **2026-12-08** — Commit `ef4070e` poussé : **jeton push sans doublon** (`POST /api/v1/devices`,
  `DeviceController` : upsert atomique sur le jeton). Avant, deux envois simultanés du même jeton
  (lancement + connexion de l'appli) finissaient en erreur `device_tokens_token_unique` dans
  `laravel.log`. 243 tests API verts.
- **2026-12-08** — Commit `10e1a36` poussé : **suivi par le seul numéro LUM-** (le code de livraison sert
  seulement à la remise au livreur) et **icônes de copie** des numéros et codes (`CopyButton` site,
  `copy-button` mobile ; mobile : Commandes, détail, Suivi, Livraisons, confirmation ; site : suivi,
  confirmation panier et panier latéral, Mon compte, admin Commandes). Confirmation : « Numéro de commande
  et code de suivi ». Reste : le mobile envoie encore le code en arrière-plan depuis une commande
  enregistrée ou le détail (adresse et livreur).
- **2026-12-08** — Début de session : branche à jour avec GitHub (`ca01e52`), aucun nouveau commit.
  Revue `darlie` : refonte NG Pay à l'intérieur des moyens de paiement (non commitée) et dossier
  parasite `lumoo-1.2/` notés (§ 1, points ouverts, Sprint 3, section « Mise à jour du 8 décembre 2026 »).
  Retours ouverts du 2026-12-05 et du 2026-12-04 toujours prioritaires (Sprint 1). Aucun code modifié.
- **2026-12-09** — **Mise en production préparée** (VPS LWS 78.24.249.88, rien encore installé dessus).
  Décisions : site et API sur le VPS, déploiement automatique sur push de `main`, Khalil met les secrets
  GitHub. Ajouté : `docker-compose.prod.yml` (Caddy : HTTPS Let's Encrypt automatique, boutique sur le
  domaine, API sur `api.`), `deploy/` (installation du serveur : pare-feu, fail2ban, SSH par clé, Docker,
  sauvegarde quotidienne ; mise à jour ; saisie des secrets sans les afficher ; clé de déploiement limitée
  à la seule mise à jour), workflow GitHub Actions (tests API + code partagé + construction, puis mise en
  ligne), `config/trustedproxy.php` (vraie IP des visiteurs derrière Caddy, pour les limites de fréquence),
  skill `lumoo-vps` (procédure pas à pas pour une personne non technique). Ouvert : e-mails de production
  (aucun service d'envoi choisi, `MAIL_MAILER=log`), copie des sauvegardes hors du VPS, IP du VPS à faire
  autoriser par NG SYSTEM.
- **2026-12-09** — **Serveur de production installé** (skill `lumoo-vps`, étapes 1 à 4) : clé SSH, DNS
  `api.lumoo.ml` → VPS (`@` et `www` encore sur Vercel), fichiers de déploiement sur main,
  `deploy/server-setup.sh` réussi. Vérifié : 6 conteneurs « Up » (database healthy), `https://api.lumoo.ml/up`
  → 200, `/api/v1/payment-methods` en JSON, http → https (308), ports 5432 et 6379 fermés de l'extérieur,
  sauvegarde quotidienne en place, clé de déploiement prête dans `/root/lumoo-ci-key` (à mettre dans
  `VPS_SSH_KEY` puis effacer). Reste : étapes 5 (secrets et variable GitHub), 6 (secrets serveur via
  `set-env.sh`), 7 (première mise en ligne via Actions), 8 (import Supabase), 9 (vérifications), puis bascule
  DNS de `@` et `www`.
- **2026-12-09** — **Première mise en ligne réussie** (skill `lumoo-vps`, étapes 5, 7, 8 faites, 6 partielle).
  Étape 5 : secrets GitHub `VPS_HOST`, `VPS_KNOWN_HOSTS`, `VPS_SSH_KEY` et variable `LUMOO_DOMAIN=lumoo.ml`
  enregistrés ; clé de déploiement effacée du serveur (`shred`). Étape 7 : run manuel « Tests et mise en
  production » #3 tout vert ; boutique dans `/opt/lumoo-web/releases` ; chaque push sur `main` est désormais
  testé puis mis en ligne. Étape 6 : Green API « authorized » ; NG Pay en attente de NG SYSTEM ; pas de
  `AdminSeeder`, les 3 admins de l'ancien site importés. Étape 8 : 18 produits (1 non publié), 4 publicités,
  photos et miniatures OK, 8 comptes (dont 3 admins), 0 échec ; `SUPABASE_*` vidés du `.env` serveur.
  Note : clé `lumoo_vps` refusée par le `ssh` de Windows (droits trop ouverts), corrigé avec `icacls`.
  Reste : NG Pay (IP 78.24.249.88 à autoriser, puis `NGPAY_LOGIN` / `NGPAY_PASSWORD`), e-mails de production
  (`MAIL_MAILER=log`), test admin et commande par l'équipe, bascule DNS de `@` et `www` (noter les valeurs
  Vercel avant), copie des sauvegardes hors du VPS, build EAS avec `https://api.lumoo.ml`, changer le mot de
  passe de la base Supabase.
- **2026-12-09** — **Bascule faite : la nouvelle version est en ligne sur lumoo.ml.** `feat/api-laravel`
  fusionnée dans `main` (commit `9d2c9e8`) : mise en production automatique réussie (tests API, tests +
  construction de la boutique, mise en production), migration NG Pay passée ; moyens de paiement tous en
  « manual » / « cash ». DNS : `lumoo.ml` et `www` détachés du projet Vercel « lumoo », A `@` et `www` →
  78.24.249.88 (TTL 60), résolution vérifiée (8.8.8.8, 1.1.1.1, ns1.vercel-dns.com). Caddy a ses certificats ;
  `https://lumoo.ml` → 200 (HSTS, `X-Frame-Options: DENY`), `www` et http → `https://lumoo.ml`, CORS OK
  avec `api.lumoo.ml` ; testé par Khalil. L'ancienne base Supabase ne reçoit plus rien ; commandes de
  l'ancien site non migrées. Retour arrière : supprimer les A `@`/`www` et rattacher les deux domaines au
  projet Vercel « lumoo ». Enregistrements e-mail (mailhostbox, sendgrid, `_dmarc`, SPF) intacts ;
  authentification SendGrid déjà présente. Reste : NG Pay (IP 78.24.249.88 à autoriser par NG SYSTEM, puis
  identifiants via `set-env`), e-mails de production (`MAIL_MAILER=log`), copie des sauvegardes hors du VPS,
  build EAS avec `https://api.lumoo.ml`, mot de passe de la base Supabase, puis plus tard arrêt de l'ancien
  projet Vercel et de Supabase.
- **2026-12-09** — **E-mails de production en service via Brevo** (offre gratuite, 300 e-mails/jour).
  Domaine `lumoo.ml` authentifié chez Brevo (tout vert) : dans les DNS Vercel, TXT `brevo-code` sur `@`,
  CNAME `brevo1._domainkey` → `b1.lumoo-ml.dkim.brevo.com` et `brevo2._domainkey` →
  `b2.lumoo-ml.dkim.brevo.com`, CNAME de marque `mail` / `r.mail` / `img.mail` (→ `*.brand.brevosend.com`).
  DMARC : une seule ligne `_dmarc` = `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` (ancienne
  `v=DMARC1; p=none;` supprimée via la CLI Vercel) ; SPF mailhostbox et enregistrements SendGrid /
  mailhostbox intacts. Expéditeur `noreply@lumoo.ml` (nom « Lumoo »). Serveur : `MAIL_MAILER=smtp`,
  `MAIL_HOST=smtp-relay.brevo.com`, `MAIL_PORT=587`, `MAIL_FROM_ADDRESS="noreply@lumoo.ml"` ; identifiants
  SMTP (clé « serveur-lumoo ») saisis par Khalil avec `set-env.sh`. Piège : erreur `535 Authentication failed`
  tant que l'IP 78.24.249.88 n'était pas autorisée dans Brevo (Settings › Sécurité › IP autorisées).
  Testé par Khalil : « mot de passe oublié » sur https://lumoo.ml → e-mail reçu, lien fonctionnel.
  Reste : copie des sauvegardes hors du VPS, NG Pay (IP 78.24.249.88 à autoriser par NG SYSTEM), build EAS
  avec `https://api.lumoo.ml`, mot de passe de la base Supabase, plus tard arrêt de l'ancien Vercel et de
  Supabase. Optionnel : supprimer dans Brevo la clé SMTP inutilisée « serveur lumoo » (…zFnl4B).
- **2026-12-15** — **Trois envois en production** (fusionnés dans `main`, mises en ligne GitHub Actions
  réussies) et un problème d'e-mails noté.
  - 2026-12-09, bas de page (commit `b8f7f6e`) : « Fait avec 💚 au Mali » retiré, liens légaux sur la
    dernière ligne à côté du copyright, espace sous le pied de page pour les boutons flottants.
  - 2026-12-09, admin (commit `4185df2`) : un admin peut supprimer un autre admin (avant : 403), jamais
    son propre compte (422) ; avertissement dans la confirmation ; contrat API et tests à jour, 245 tests
    verts.
  - 2026-12-15, espace admin sur **https://office.lumoo.ml** (commit `5d1d391`, fusion `82eaaa2`) : A
    `office` → 78.24.249.88 dans les DNS Vercel ; site `office` dans le `Caddyfile` (noindex, `DENY`),
    certificat obtenu ; le site ouvre directement l'admin sur ce domaine ; CORS et Sanctum du serveur
    étendus à `office.lumoo.ml` ; `deploy.sh` redémarre Caddy quand le `Caddyfile` change (première fois
    faite à la main). Testé par Khalil.
  - Constat du 2026-12-09, toujours ouvert : aucune adresse `@lumoo.ml` ne reçoit d'e-mails (Mailhostbox
    répond « 554 Relay access denied ») alors que `contact@lumoo.ml` est affichée sur le site. Solution à
    choisir (ImprovMX, Zoho Mail, ou renouveler Mailhostbox).
  - Note : sur le VPS, `git` en root dans `/opt/lumoo` refuse (« propriétaire douteux ») ; utiliser
    `sudo -u deploy git …`.
  - Corrections de l'état : point ouvert « Pull Request non ouverte » et tâche « Site (Vercel) :
    `VITE_API_URL` » marqués sans objet (fusion et bascule du 2026-12-09).
  Reste : réception des e-mails `@lumoo.ml`, NG Pay (IP 78.24.249.88 à autoriser par NG SYSTEM), copie des
  sauvegardes hors du VPS, build EAS avec `https://api.lumoo.ml`, mot de passe de la base Supabase, test
  d'une commande par l'équipe, plus tard arrêt de l'ancien Vercel et de Supabase.
- **2026-12-15** — **Réception des e-mails `@lumoo.ml` réglée.** Hébergement cPanel chez ResellerClub
  (serveur `bh-33.webhostbox.net`), boîte `contact@lumoo.ml` créée (mot de passe gardé par Khalil). DNS
  Vercel (CLI, accord de Khalil) : 3 MX Mailhostbox supprimés, MX `@` → `bh-33.webhostbox.net` priorité 10
  (TTL 60), vérifié chez 8.8.8.8, 1.1.1.1, 9.9.9.9. Test : e-mail envoyé par le serveur (Brevo) à
  `contact@lumoo.ml` → reçu. Webmail : A `webmail` → VPS, Caddy redirige (302) vers
  https://bh-33.webhostbox.net:2096/ (commit `495dca0`, fusion `37a928c`, mise en ligne réussie), car
  AutoSSL de cPanel ne peut pas valider `webmail.lumoo.ml` ; testé par Khalil sur téléphone. `mail.lumoo.ml`
  laissé à Brevo. Piège noté : joker `*` de Vercel pendant un remplacement d'enregistrement, gardé ~25 min
  par la box Sobox (tester en données mobiles). Point ouvert et tâche Sprint 5 « réception des e-mails »
  passés en fait ; nouveaux points : SPF/DKIM pour les réponses depuis `contact@`, nettoyage des restes
  Mailhostbox (CNAME `smtp`/`imap`/`pop`, ancien SPF, DKIM `20260613._domainkey`). Erreurs AutoSSL de
  cPanel sur les noms qui ne pointent pas vers cPanel : normales.
  Reste : SPF/DKIM de `contact@`, NG Pay (IP 78.24.249.88 à autoriser par NG SYSTEM), copie des
  sauvegardes hors du VPS, build EAS avec `https://api.lumoo.ml`, mot de passe de la base Supabase, test
  d'une commande par l'équipe, plus tard arrêt de l'ancien Vercel et de Supabase.
- **2026-12-15** — **Console d'administration séparée** (commit `5f36250`, yaksonyak, récupéré) :
  application `apps/admin`, construite dans `_console` et servie seulement sur office.lumoo.ml ; la
  boutique ne contient plus de code admin. Déjà décrite au § 1 (table « Livré »).
- **2026-12-16** — **Panne du VPS** : extinction vers 11 h 46, puis redémarrage sur l'ISO SystemRescue
  restée montée. Khalil a démonté l'ISO dans l'espace LWS et fait « Réinitialiser » (agent QEMU absent,
  pas d'arrêt propre depuis LWS). Disque intact. Cause de l'extinction à demander au support LWS.
- **2026-12-16** — **Sauvegardes** : cron n'était pas installé sur le VPS, la sauvegarde de nuit
  (`/etc/cron.d/lumoo-backup`, 3 h) n'avait jamais tourné. cron installé et activé, première sauvegarde
  faite à la main (OK, 1,6 Mo dans `/var/backups/lumoo`). `deploy/server-setup.sh` installe cron (commit
  `cfbdb95`). La copie des sauvegardes hors du VPS devient **prioritaire**.
- **2026-12-16** — **Erreur 502 après une mise en ligne** corrigée (commit `93f5cb9`) : nginx gardait
  l'ancienne adresse du conteneur php recréé ; resolver Docker `127.0.0.11` + variable `$php_upstream`
  dans `apps/api/docker/nginx/default.conf` ; `deploy.sh` redémarre nginx ou Caddy quand leur
  configuration change.
- **2026-12-16** — **Nouveautés en ligne** (fusion `61e497f` dans `main`, mise en ligne réussie) : logo
  officiel Moov Money sur la boutique, la console et l'appli (commit `5ee5b47`) ; en-tête de la boutique
  avec le nom et le numéro (ou l'e-mail) du client connecté (commit `78f0223`) ; page « Mon profil » de la
  console à `#/profil` (commit `eb248cd`) ; retouches de Khalil (commit `f22500d`) : connexion de la
  console centrée avec logo plus grand, bannière pub moins haute, défilement masqué dans la connexion de
  la boutique.
- **2026-12-16** — **E-mails de `contact@lumoo.ml`** : SPF corrigé, `v=spf1 +ip4:208.91.198.94
  include:spf.brevo.com ~all` (ancienne redirection Mailhostbox supprimée). DKIM en attente de la valeur
  cPanel (`default._domainkey`) à copier par Khalil.
- **2026-12-17** — Mise à jour de l'état (`darlie`). Branche `feat/api-laravel` à jour avec GitHub,
  `main` = `61e497f`. Reste : **copie des sauvegardes hors du VPS (prioritaire)**, DKIM de `contact@`,
  NG Pay (IP 78.24.249.88 à autoriser par NG SYSTEM), build EAS de l'appli, mot de passe de la base
  Supabase, nettoyage des restes Mailhostbox dans le DNS (CNAME `smtp`/`imap`/`pop`, DKIM
  `20260613._domainkey`), question au support LWS sur l'extinction. Optionnel : supprimer la clé SMTP
  Brevo inutilisée « serveur lumoo », exclure de l'AutoSSL cPanel les domaines en échec, se déconnecter
  de la CLI Vercel.
- **2026-12-17** — **Recette locale complète** (équipe d'agents, navigateur direct). Vérifié : parcours
  visiteur → commande de bout en bout (commande `LUM-MXQLE7J8-89T8149V`, visible dans la console avec
  notification admin), séparation des rôles (client et livreur refusés à la console par 403), absence de
  Moov Money sur toute la boutique, 8 pages de la console parcourues. Retouches faites : bannière pub
  moins haute, défilement masqué dans la fenêtre de connexion, fond de la section « Commander chez Lumoo »
  passé au `#e8efc1`. **Un bug repéré** : `GET /api/v1/auth/me` sans session renvoie 500 (`Route [login]
  not defined`) au lieu de 401 quand l'en-tête `Accept` n'est pas `application/json` — la console fige sur
  « Vérification de votre session… » (noté dans « Retours de test », à corriger par Khalil).
- **2026-12-21** — **Mise en production** (push sur `main`, GitHub Actions entièrement vert, vérifié par
  l'équipe). Fusion `0875bbf` (commit `8ab5ca5`) : livraison réglable dans la console (zones, quartiers,
  frais, créneaux, jours fermés, minimum, gratuité, offre de lancement ; désactivée par défaut en
  production) ; fournisseurs et bloc « Achat et bénéfice » ; son signature Lumoo des notifications (canal
  Android « lumoo ») ; page 404 Lumoo et message « serveur injoignable ». Fusion `b6612a7` (commit
  `1a57f68`) : les 8 retours de Sarah, 7 confirmés corrigés ; le 8e (panier latéral) corrigé ensuite par
  Khalil, à revérifier par Sarah, comme le retour du 2026-12-05 sur l'adresse effacée. 293 tests API verts.
  Reste : nouveau build EAS **avant de distribuer l'appli** (sinon plus de notifications sur une ancienne
  version) ; activer la livraison en production ; tests du mobile, des jours fermés, du planning du jour,
  de « Dès que possible » et de la page « serveur injoignable » de la console.
- **2026-12-21** — Mise à jour de l'état (`darlie`). Fusions `0875bbf` et `b6612a7` vérifiées dans
  `origin/main`, branche `feat/api-laravel` à jour avec GitHub. GitHub Actions vérifié vert pour les deux
  mises en ligne (tests de l'API, construction, mise en production) et 293 tests de l'API verts en local :
  vérifiés par la conversation principale le 2026-12-21.
- **2026-12-23** — **Livraison réglée en production** (console) : 18 zones par axe routier (centre-ville 500,
  proche 1 000, intermédiaire 1 500, éloigné 2 500 FCFA), 73 quartiers, offerte jusqu'au 2027-01-31 puis dès
  50 000 FCFA, 3 créneaux par jour, 7 jours sur 7, sans limite de commandes, « Dès que possible » activé.
  Corrections du parcours client : la ligne « Livraison » du panier latéral annonce l'offre ou le prix
  (`deliveryHint`), « Dès que possible » est coché d'avance, la ville n'est plus demandée quand les quartiers
  sont activés (`districtCity` : « Kati » pour Kati, « Bamako » pour les autres). 37 tests de `packages/core`
  verts ; panier et formulaire vérifiés dans Chrome en 390 px avec une API simulée, sans aller au paiement.
- **2026-12-23** — **Créneaux désactivés en production** (console, décision de Khalil : parcours trop long ;
  les 21 créneaux restent enregistrés). **Quartier repris de l'adresse enregistrée** : obligatoire à la création
  d'une adresse (la ville s'en déduit), plus redemandé à la commande (`districtFromAddress`). Une ancienne
  adresse sans quartier le demande une seule fois : l'API l'y ajoute à la commande (`AddressBook::remember`),
  sans jamais remplacer un quartier déjà enregistré. Trois cas vérifiés dans Chrome (390 px, API simulée) ;
  formulaire « Mes adresses de livraison » pas encore testé dans un navigateur.
- **2026-12-23** — **Nouvelle adresse à la commande** : le quartier se choisit juste sous l'adresse
  (`DistrictField`, site et mobile). **Historique de commandes** (site) : toute la carte ouvre les détails
  (`OrderDetailsModal.tsx` : étapes, articles, montants, livraison, paiement, code tant que ce n'est pas
  livré ; jamais de code côté livreur). **Menu du compte** (site) : nom et numéro retirés, déjà sur le bouton.
  Vérifié dans Chrome (390 et 1280 px, API simulée) ; mobile vérifié par les types seulement.
- **2026-12-23** — **En-tête de la boutique** : client connecté avec un panier vide, le bouton devient « Créer un
  panier » (ouvre le composeur) ; « Mon panier » revient dès le premier article. Pour garder la place de la
  recherche, connecté : « Suivi » en écran moyen, « Contact » en haut seulement à partir de 1536 px (reste en bas
  de page). **Console, fournisseurs** : bouton « Capturer » à droite de « Position GPS » (position de l'appareil,
  précision affichée, message si refusée ou imprécise). Vérifié dans Chrome avec une API et des positions simulées.
- **2026-12-23** — **Console, montants en FCFA** : plus de palier imposé (25, 50 ou 500 selon le champ) pour les prix
  d'achat, frais des zones, seuil offert, commande minimum, frais d'une commande et coût d'une course. Prix d'achat :
  champ texte limité aux chiffres, bouton « Ajouter » séparé du champ. Page Fournisseurs vérifiée dans Chrome (390,
  1214 et 1600 px, API simulée) ; les autres montants, par les types seulement.
