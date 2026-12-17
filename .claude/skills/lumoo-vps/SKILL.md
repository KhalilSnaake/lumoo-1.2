---
name: lumoo-vps
description: Guide pas à pas pour installer, mettre en ligne et entretenir Lumoo sur son VPS (78.24.249.88, vps127779.serveur-vps.net, LWS) avec déploiement automatique GitHub Actions — clé SSH, DNS du domaine, installation du serveur, secrets GitHub, secrets du .env de production, première mise en ligne, import des données, vérifications, retour arrière, sauvegardes, journaux. À utiliser dès qu'on parle de VPS, serveur, mise en ligne, production, déploiement, CI/CD, nom de domaine, HTTPS, GitHub Actions ou sauvegarde de Lumoo.
---

# Lumoo sur le VPS : procédure complète

## À qui tu parles, et comment

Khalil (ou Yacouba) n'est **pas technicien**. Donc :
- **Toujours en français**, phrases courtes, **une étape à la fois**. Attends qu'elle soit faite (ou
  vérifie toi-même) avant la suivante.
- Avant chaque commande, dis **où** elle se lance : « sur ton PC » (terminal de VS Code) ou « sur le
  serveur ». Quand c'est toi qui la lances, fais-le toi-même par SSH au lieu de la lui donner.
- Explique en une phrase **pourquoi** on fait l'étape, pas comment ça marche en détail.
- Quand il doit cliquer dans un site (LWS, registrar du domaine, GitHub), donne le chemin exact
  des menus et ce qu'il doit voir à l'écran. S'il est perdu, demande une capture d'écran.
- **Demande son accord** avant toute action difficile à défaire sur le serveur (relancer
  l'installation, supprimer, restaurer une sauvegarde, changer le pare-feu ou SSH).
- Tiens à jour `docs/ETAT_PROJET.md` (journal) après chaque étape importante.

### Les secrets : règle absolue
Tu ne dois **jamais voir ni afficher** : jeton Green API, identifiants NG Pay, mot de passe admin,
clé privée de déploiement, `APP_KEY`, mot de passe de la base. Donc :
- les secrets du serveur se mettent **par Khalil lui-même**, dans **son** terminal, avec
  `deploy/set-env.sh` (la saisie est invisible) ;
- ne lance jamais `cat` sur un `.env` de production ni sur `/root/lumoo-ci-key` ; pour vérifier
  qu'une valeur est remplie : `grep -c '^GREEN_API_TOKEN=.\+' fichier` (affiche 1 ou 0) ;
- s'il colle un secret dans la conversation, dis-lui de le changer chez le fournisseur.

## La carte (ce qui est en place une fois installé)

| Élément | Où |
|---|---|
| VPS | LWS, `vps127779.serveur-vps.net`, IP **78.24.249.88**, connexion `root` par clé SSH seulement |
| Code | `/opt/lumoo` (clone de github.com/KhalilSnaake/lumoo-1.2, branche **main**), propriétaire `deploy` |
| Conteneurs | `apps/api/docker-compose.yml` + `docker-compose.prod.yml` : php, queue, nginx, database (PostgreSQL), redis, **caddy** |
| HTTPS | Caddy (`deploy/Caddyfile`) : certificats Let's Encrypt automatiques. Boutique sur `<domaine>`, API sur `api.<domaine>`, console d'administration sur `office.<domaine>` (application à part `apps/admin`, dossier `_console` de la livraison, noindex, CSP ; `ADMIN_ORIGINS` sinon l'adresse `office.` de `CORS_ALLOWED_ORIGINS` dans `laravel/.env`), `www` redirigé. Caddy est redémarré par `deploy.sh` quand le Caddyfile change |
| Boutique | `/opt/lumoo-web/current` → `releases/<date>` (3 dernières versions gardées) |
| Réglages | `apps/api/.env` (Docker : mot de passe base, domaine) et `apps/api/laravel/.env` (Laravel) — **jamais dans git** |
| Mise en ligne | GitHub Actions `.github/workflows/deploy.yml` : push sur `main` → tests → `ssh deploy@VPS "deploy <sha>"` |
| Sauvegardes | chaque nuit à 3 h, `/var/backups/lumoo` (base + fichiers envoyés), 14 jours |
| Pare-feu | ufw : 22, 80, 443 seulement ; fail2ban ; mises à jour de sécurité automatiques |

Le dépôt `/opt/lumoo` appartient à `deploy` : en root, `git` refuse (« propriétaire douteux »), utiliser
`sudo -u deploy git -C /opt/lumoo log -1`.

**Nouveau sous-domaine** : enregistrement A dans les DNS Vercel → 78.24.249.88, bloc dans `deploy/Caddyfile`,
et s'il appelle l'API depuis le navigateur, l'ajouter à `CORS_ALLOWED_ORIGINS` (avec https://) et à
`SANCTUM_STATEFUL_DOMAINS` (sans) dans `laravel/.env`, puis `optimize`.

Raccourci utilisé partout ci-dessous (sur le serveur) :
```bash
cd /opt/lumoo/apps/api && C="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
```

## Mise en place (une seule fois), dans l'ordre

Avant de commencer, lis `docs/ETAT_PROJET.md` : une partie a peut-être déjà été faite.
Vérifie aussi où en est le serveur : `ssh -o BatchMode=yes root@78.24.249.88 "ls /opt; docker ps"`.

### Étape 1 — La clé SSH de son PC (sur son PC)
But : pouvoir se connecter au serveur sans mot de passe (le serveur n'accepte que les clés).
1. Regarde s'il a déjà une clé : `ls ~/.ssh/id_ed25519.pub`. Sinon :
   `ssh-keygen -t ed25519 -C "khalil"` (Entrée à toutes les questions).
2. Affiche la clé **publique** (`cat ~/.ssh/id_ed25519.pub`) : elle se partage sans risque.
3. Il l'ajoute dans l'espace client LWS : *Mes services › le VPS vps127779 › rubrique Clés SSH*
   (le nom exact peut varier : « SSH », « Accès », « Sécurité »). Si la rubrique n'existe pas, une
   personne qui a déjà accès (Yacouba) l'ajoute à `/root/.ssh/authorized_keys` sur le serveur.
4. Test (tu le lances) : `ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new root@78.24.249.88 "echo ok"`.
   « Permission denied (publickey) » = la clé n'est pas encore installée.

### Étape 2 — Le nom de domaine (chez le vendeur du domaine)
But : que `<domaine>`, `www.<domaine>` et `api.<domaine>` mènent au VPS (obligatoire pour le HTTPS).
Le domaine est **lumoo.ml**. Ses DNS sont gérés par **Vercel** (serveurs de noms `ns1/ns2.vercel-dns.com`,
constaté le 2026-12-09) : les enregistrements se changent dans **vercel.com › le projet ou le compte ›
Domains › lumoo.ml › DNS Records**, pas chez le vendeur du domaine. Le 2026-12-09, `lumoo.ml`, `www` et
`api` pointaient tous vers Vercel : **l'ancien site en ligne y tourne encore** (vrais clients).

On bascule donc **en deux temps**, pour ne jamais couper l'ancien site trop tôt :
1. **Tout de suite : `api` seulement.** Dans Vercel, ajouter un enregistrement **A** `api` →
   `78.24.249.88` (TTL 60). S'il existe une entrée « * » (joker) ou un ancien `api`, l'enregistrement
   précis `api` passe devant le joker. Ne pas toucher `@` ni `www`.
   Vérifie : `Resolve-DnsName api.lumoo.ml -Type A -Server 8.8.8.8` → 78.24.249.88 seulement.
   Pendant ce temps, Caddy n'obtient pas les certificats de `lumoo.ml` / `www` (ils pointent encore
   vers Vercel) : il réessaie tout seul, sans gêner l'API. Normal.
2. **Le jour de la bascule** (serveur installé, données importées, parcours testés par l'équipe sur
   `https://api.lumoo.ml` et l'appli) : remplacer dans Vercel les enregistrements de `@` et `www` par
   des **A** vers `78.24.249.88` (supprimer les anciens ALIAS/A/CNAME Vercel de `@` et `www`). Puis
   `$C restart caddy` sur le serveur et vérifier `https://lumoo.ml`. Prévenir l'équipe : à partir de là,
   les commandes passent sur la nouvelle base (l'ancienne Supabase ne reçoit plus rien).
   Retour arrière possible : remettre les anciens enregistrements Vercel (noter leurs valeurs avant).

**Ne lance pas l'étape 4 avant que `api.lumoo.ml` donne 78.24.249.88** : Let's Encrypt refuserait le
certificat, et trop d'échecs bloquent le nom une heure.

### Étape 3 — Le code sur main
Le serveur et GitHub Actions utilisent la branche **main**. Les fichiers de déploiement (`deploy/`,
`.github/workflows/deploy.yml`, `docker-compose.prod.yml`) doivent être sur main.
- Vérifie : `git fetch origin && git ls-tree origin/main deploy/server-setup.sh`.
- S'ils n'y sont pas : la fusion de `feat/api-laravel` dans `main` est une **décision de l'équipe**
  (tout ce qui est sur main part en production). Demande l'accord, puis fusionne et pousse.
- Tant que la variable `LUMOO_DOMAIN` n'existe pas (étape 5), GitHub Actions lance seulement les
  tests : la construction de la boutique et la mise en production sont « sautées » (grisées). Normal.

### Étape 4 — Installer le serveur (tu le fais, par SSH)
But : pare-feu, Docker, code, base de données, HTTPS, sauvegardes, en une fois (10 à 15 min).
1. Propose à Khalil un **snapshot LWS** d'abord (*le VPS › Snapshot*), surtout si le serveur n'est plus vide.
2. Demande l'e-mail à utiliser pour les certificats (avis d'expiration de Let's Encrypt).
3. Lance l'installation en arrière-plan et suis le journal :
   ```bash
   ssh root@78.24.249.88 "curl -fsSL https://raw.githubusercontent.com/KhalilSnaake/lumoo-1.2/main/deploy/server-setup.sh -o /root/server-setup.sh && nohup bash /root/server-setup.sh <domaine> <email> main > /root/setup.log 2>&1 &"
   ssh root@78.24.249.88 "tail -n 30 /root/setup.log"
   ```
   Récupère le script depuis GitHub (pas une copie de son PC Windows : fins de ligne CRLF).
   Il se relance sans danger s'il s'arrête (chaque étape vérifie si elle est déjà faite).
4. À la fin : `curl -s https://api.lumoo.ml/up` répond (le premier certificat peut prendre 1 à 2 min).
   `https://lumoo.ml` reste l'ancien site Vercel jusqu'à la bascule (étape 2, second temps) ; après,
   il montre la page « Lumoo arrive bientôt » puis la vraie boutique dès la première mise en ligne.

### Étape 5 — Les réglages GitHub (Khalil, propriétaire du dépôt)
Dans github.com/KhalilSnaake/lumoo-1.2 › **Settings › Secrets and variables › Actions**.
Les secrets **d'abord**, la variable **en dernier** : c'est elle qui allume la mise en production.
- onglet **Secrets** › *New repository secret* :
  - `VPS_HOST` = `78.24.249.88`
  - `VPS_KNOWN_HOSTS` = la ligne que tu obtiens avec `ssh-keyscan -t ed25519 78.24.249.88` (publique, tu peux la lui donner) ;
  - `VPS_SSH_KEY` = la clé privée de déploiement. **Il la copie lui-même**, dans son terminal :
    `ssh root@78.24.249.88 cat /root/lumoo-ci-key` → tout copier, lignes `-----BEGIN…` et `-----END…`
    comprises. Puis, une fois le secret enregistré : `ssh root@78.24.249.88 shred -u /root/lumoo-ci-key`.
- puis onglet **Variables** › *New repository variable* : `LUMOO_DOMAIN` = le domaine (sans https ni www).

Cette clé ne peut **que** lancer la mise à jour (`deploy/ci-entry.sh`) : pas de terminal sur le serveur.

### Étape 6 — Les secrets du serveur (Khalil, dans son terminal)
Une commande par groupe ; il colle chaque valeur quand c'est demandé (rien ne s'affiche, c'est normal) :
```bash
ssh -t root@78.24.249.88 bash /opt/lumoo/deploy/set-env.sh GREEN_API_URL GREEN_API_ID_INSTANCE GREEN_API_TOKEN
ssh -t root@78.24.249.88 bash /opt/lumoo/deploy/set-env.sh NGPAY_LOGIN NGPAY_PASSWORD
ssh -t root@78.24.249.88 bash /opt/lumoo/deploy/set-env.sh ADMIN_EMAIL ADMIN_PASSWORD
```
- Green API : valeurs dans console.green-api.com (l'URL propre à l'instance, ex. `https://7107.api.greenapi.com`).
  Rappel : l'offre gratuite n'envoie qu'à 3 numéros ; il faut l'offre payante pour les vrais clients.
- Vérifie sans voir (tu le lances) :
  `ssh root@78.24.249.88 "grep -cE '^(GREEN_API_TOKEN|NGPAY_LOGIN|ADMIN_PASSWORD)=.+' /opt/lumoo/apps/api/laravel/.env"` → 3.
- Compte admin (tu le lances, puis tu effaces le mot de passe du fichier) :
  ```bash
  ssh root@78.24.249.88 'cd /opt/lumoo/apps/api && C="docker compose -f docker-compose.yml -f docker-compose.prod.yml" && $C exec -T php php artisan config:clear && $C exec -T php php artisan db:seed --class=AdminSeeder --force && sed -i "s/^ADMIN_PASSWORD=.*/ADMIN_PASSWORD=/" laravel/.env && $C exec -T php php artisan optimize'
  ```
  (`AdminSeeder` lit le `.env` directement : sans `config:clear` il ne voit rien.)

### Étape 7 — Première vraie mise en ligne
GitHub › onglet **Actions** › « Tests et mise en production » › **Run workflow** (branche main).
Trois cases : Tests de l'API, Tests et construction de la boutique, Mise en production. Tout vert =
`https://<domaine>` montre la vraie boutique. Rouge : ouvre la case rouge, lis les dernières lignes,
explique simplement et corrige (voir « Pannes connues »).

### Étape 8 — Les données (catalogue et comptes de l'ancien site Supabase)
Même procédure que `docs/ETAT_PROJET.md` § 2 étapes 5 et 6, mais sur le serveur et avec `$C` :
1. Khalil met `SUPABASE_URL` + `SUPABASE_KEY` (puis plus tard `SUPABASE_DB_URL`) avec `set-env.sh`.
2. Tu lances : `$C exec -T php php artisan config:clear`, puis
   `$C exec -T php php artisan supabase:import-images --create-missing`,
   `$C exec -T php php artisan supabase:import-users --dry-run` (aperçu), puis sans `--dry-run`,
   puis **une fois** `$C exec -T php php artisan images:thumbnails`.
3. Vider les `SUPABASE_*` (`sed -i 's/^SUPABASE_\(URL\|KEY\|DB_URL\)=.*/SUPABASE_\1=/' laravel/.env`), puis `$C exec -T php php artisan optimize`.
Ne lance **jamais** `db:seed` sans `--class` en production : il créerait les produits de démonstration.

### Étape 9 — Vérifications (tu les fais depuis l'extérieur)
- `curl -sI http://<domaine>` → redirection 301/308 vers https ;
- `curl -sI https://<domaine>` → 200, en-têtes `strict-transport-security`, `x-frame-options` ;
- `curl -s https://api.<domaine>/api/v1/payment-methods` → JSON ;
- ports fermés : `Test-NetConnection 78.24.249.88 -Port 5432` et `-Port 6379` → échec attendu ;
- Khalil teste sur son téléphone : connexion par code WhatsApp, une commande, l'espace admin.

### Étape 10 — Ce qui reste après la mise en ligne (à rappeler, pas à faire seul)
- **NG Pay** : écrire à NG SYSTEM pour autoriser l'IP **78.24.249.88** (en plus de celle du PC de test),
  puis activer « Payer en ligne » dans l'admin (onglet Paiements). Le rappel est
  `https://api.<domaine>/api/v1/payments/ngpay/callback` (automatique).
- **E-mails** : faits le 2026-12-09 avec **Brevo** (gratuit, 300/jour). `MAIL_MAILER=smtp`,
  `MAIL_HOST=smtp-relay.brevo.com`, `MAIL_PORT=587`, `MAIL_FROM_ADDRESS="noreply@lumoo.ml"` ;
  `MAIL_USERNAME` / `MAIL_PASSWORD` (clé SMTP `xsmtpsib-…`) par `set-env.sh`. Domaine authentifié chez
  Brevo (DKIM `brevo1/brevo2._domainkey`, une seule ligne `_dmarc`). Test de connexion sans envoyer :
  `$C exec -T php php artisan tinker --execute='app("mail.manager")->mailer()->getSymfonyTransport()->start(); echo "OK";'`.
  **Piège** : « 535 Authentication failed » avec une clé correcte = IP du serveur non autorisée dans
  Brevo › Settings › Sécurité › IP autorisées (ajouter 78.24.249.88). En cas de panne de Brevo, remettre
  `MAIL_MAILER=log` puis `optimize` pour que « mot de passe oublié » ne plante pas.
- **Appli mobile** : build EAS avec `https://api.<domaine>` (Sprint 5).
- **Copie des sauvegardes hors du VPS** (voir plus bas).

## Au quotidien

### Mettre en ligne une modification
Pousser sur `main` (ou fusionner une branche dans main). Rien d'autre : GitHub Actions teste et met
en ligne. Ne propose **jamais** de « déployer à la main » après un push : dis de suivre l'onglet
**Actions** de GitHub. Une mise à jour à la main (dépannage seulement) :
`ssh root@78.24.249.88 "sudo -u deploy bash /opt/lumoo/deploy/deploy.sh"` (API seule, dernier main).

### Revenir en arrière
- **Boutique** (instantané) : `ls -1t /opt/lumoo-web/releases` puis
  `ln -sfn releases/<version-précédente> /opt/lumoo-web/current`.
- **Code de l'API** : sur son PC, `git revert <commit>` puis push sur main (la mise en ligne repasse
  par les tests). Une migration de base ne se défait pas toute seule : demande avant tout `migrate:rollback`.

### Regarder ce qui se passe
```bash
$C ps                                   # tous les conteneurs doivent être « Up »
$C logs --tail=100 php nginx caddy queue
tail -n 50 laravel/storage/logs/laravel-$(date +%F).log
df -h / ; free -h                       # place disque et mémoire
tail /var/log/lumoo-backup.log ; ls -lh /var/backups/lumoo
tail /var/log/lumoo-watchdog.log           # gardien : pannes vues et relances (vide = rien à signaler)
```

### Sauvegardes
- Automatiques chaque nuit (`deploy/backup.sh`), sur le **même** serveur : elles ne protègent pas si le
  VPS est perdu. À organiser : copie régulière ailleurs (ex. sur son PC :
  `scp root@78.24.249.88:/var/backups/lumoo/db-<date>.dump .`), ou sauvegarde automatique LWS si l'offre l'a.
- **Restaurer la base** (seulement avec son accord, après une sauvegarde du moment) :
  ```bash
  $C exec -T database pg_restore -U lumoo -d lumoo --clean --if-exists < /var/backups/lumoo/db-<date>.dump
  ```
- Snapshot LWS avant toute opération risquée (gardé 48 h, même infrastructure : ce n'est pas une sauvegarde).

## Pannes connues
- **« Permission denied (publickey) »** : la clé de ce PC n'est pas sur le serveur (étape 1).
- **Certificat non obtenu** (journal caddy : « challenge failed », « NXDOMAIN ») : DNS pas encore à jour
  ou mauvais enregistrement (étape 2). Corriger le DNS, puis `$C restart caddy`.
- **Job « Mise en production » : « Secret … manquant »** : étape 5 pas faite.
- **« Host key verification failed »** dans Actions : `VPS_KNOWN_HOSTS` faux ou serveur réinstallé
  (refaire `ssh-keyscan`).
- **« Commande refusée »** : la clé de déploiement n'accepte que `deploy <sha>` ; c'est voulu.
- **Erreur 500 juste après avoir changé le .env** : `$C exec -T php php artisan optimize` puis `$C restart queue`
  (`set-env.sh` le fait tout seul).
- **« mkdir(): Permission denied »** : `$C exec -T php chown -R www-data:www-data storage`.
- **Disque plein** : `docker system prune -f` (images inutilisées), vérifier `/var/backups/lumoo`.
- **Tests verts en local mais rouges dans Actions** : souvent `package-lock.json` pas à jour
  (`npm install` sur le PC puis commit du lock), ou une extension PHP manquante dans le workflow.
- Docker ouvre lui-même ses ports sans passer par ufw : **ne jamais ajouter de `ports:`** à `database`,
  `redis` ou `nginx` dans `docker-compose.prod.yml`. Seul `caddy` publie 80 et 443.
- Ne jamais changer `APP_KEY` en production (toutes les sessions et données chiffrées seraient perdues).
