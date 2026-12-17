#!/usr/bin/env bash
# Installation du VPS Lumoo, à lancer UNE fois, en root, sur un serveur Debian ou Ubuntu neuf.
#
#   bash server-setup.sh <domaine> <email-pour-les-certificats> [branche]
#   ex. : bash server-setup.sh lumoo.ml contact@lumoo.ml main
#
# Relancer le script ne casse rien : chaque étape vérifie si elle est déjà faite.
# Ce qu'il fait :
#   1. mises à jour, fuseau horaire Bamako, mémoire d'appoint (swap) ;
#   2. pare-feu (22, 80, 443), fail2ban, mises à jour de sécurité automatiques ;
#   3. connexion SSH par clé seulement ;
#   4. Docker ;
#   5. utilisateur « deploy » + code Lumoo dans /opt/lumoo ;
#   6. fichiers .env de production (mot de passe de base de données tiré au hasard) ;
#   7. premier démarrage (API, base, Caddy/HTTPS, page d'attente pour la boutique) ;
#   8. clé de déploiement pour GitHub Actions (limitée à la mise à jour de Lumoo) ;
#   9. sauvegarde quotidienne de la base et des fichiers envoyés.
set -euo pipefail

DOMAIN="${1:-}"
ACME_EMAIL="${2:-}"
BRANCH="${3:-main}"
REPO_URL="https://github.com/KhalilSnaake/lumoo-1.2.git"
APP_DIR=/opt/lumoo
WEB_ROOT=/opt/lumoo-web
CI_KEY=/root/lumoo-ci-key

say() { printf '\n\033[1;32m==> %s\033[0m\n' "$*"; }
fail() { printf '\n\033[1;31mERREUR : %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "lancer ce script en root."
[ -n "$DOMAIN" ] && [ -n "$ACME_EMAIL" ] || fail "usage : bash server-setup.sh <domaine> <email> [branche]"
echo "$DOMAIN" | grep -Eq '^[a-z0-9.-]+\.[a-z]{2,}$' || fail "domaine invalide : $DOMAIN (sans http://, sans www)"
. /etc/os-release
case "$ID" in debian|ubuntu) ;; *) fail "système non prévu : $ID (Debian ou Ubuntu attendu)";; esac

say "1/9 Mises à jour du système"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get -y -q -o Dpkg::Options::=--force-confold upgrade
# cron : absent par défaut sur Debian 13, indispensable pour la sauvegarde de nuit (/etc/cron.d/lumoo-backup).
apt-get -y -q install ca-certificates curl git ufw fail2ban unattended-upgrades openssl cron
systemctl enable --now cron
timedatectl set-timezone Africa/Bamako || true

if ! swapon --show | grep -q .; then
  say "Mémoire d'appoint : fichier swap de 2 Go"
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

say "2/9 Pare-feu, fail2ban, mises à jour de sécurité automatiques"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
systemctl enable --now fail2ban
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
EOF

say "3/9 SSH : connexion par clé seulement"
if [ -s /root/.ssh/authorized_keys ]; then
  cat > /etc/ssh/sshd_config.d/99-lumoo.conf <<'EOF'
# Lumoo : pas de mot de passe, root seulement avec une clé.
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
EOF
  (sshd -t && (systemctl reload ssh 2>/dev/null || systemctl reload sshd)) || fail "configuration SSH refusée"
else
  echo "ATTENTION : aucune clé dans /root/.ssh/authorized_keys, le mot de passe SSH reste autorisé."
fi

say "4/9 Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker
docker compose version >/dev/null || fail "docker compose absent"

say "5/9 Utilisateur deploy et code Lumoo ($BRANCH)"
id deploy >/dev/null 2>&1 || useradd -m -s /bin/bash deploy
usermod -aG docker deploy
if [ ! -d "$APP_DIR/.git" ]; then
  git clone --branch "$BRANCH" "$REPO_URL" "$APP_DIR"
fi
chown -R deploy:deploy "$APP_DIR"
sudo -u deploy git -C "$APP_DIR" config pull.ff only

say "6/9 Fichiers .env de production"
COMPOSE_ENV="$APP_DIR/apps/api/.env"
LARAVEL_ENV="$APP_DIR/apps/api/laravel/.env"
if [ ! -f "$COMPOSE_ENV" ]; then
  DB_PASSWORD="$(openssl rand -hex 24)"
  cat > "$COMPOSE_ENV" <<EOF
# Lu par docker compose (production). Créé par deploy/server-setup.sh — jamais dans git.
POSTGRES_DB=lumoo
POSTGRES_USER=lumoo
POSTGRES_PASSWORD=$DB_PASSWORD
LUMOO_DOMAIN=$DOMAIN
ACME_EMAIL=$ACME_EMAIL
WEB_ROOT=$WEB_ROOT
EOF
  sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__DB_PASSWORD__/$DB_PASSWORD/g" \
    "$APP_DIR/deploy/env.production.example" > "$LARAVEL_ENV"
  unset DB_PASSWORD
else
  echo "Déjà présents : on n'y touche pas."
fi
chown deploy:deploy "$COMPOSE_ENV" "$LARAVEL_ENV"
chmod 600 "$COMPOSE_ENV"
# Lisible par le conteneur PHP (www-data) mais par personne d'autre sur le serveur.
chmod 640 "$LARAVEL_ENV"
chgrp 33 "$LARAVEL_ENV" 2>/dev/null || true

say "7/9 Premier démarrage"
mkdir -p "$WEB_ROOT/releases/attente"
if [ ! -e "$WEB_ROOT/current" ]; then
  cat > "$WEB_ROOT/releases/attente/index.html" <<'EOF'
<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Lumoo arrive bientôt</title></head>
<body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f0fdf4;color:#14532d">
<main style="text-align:center;padding:24px"><h1 style="font-size:2rem">Lumoo arrive bientôt</h1>
<p style="font-size:1.1rem">Votre marché de proximité au Mali. Revenez dans quelques instants.</p></main></body></html>
EOF
  ln -sfn releases/attente "$WEB_ROOT/current"
fi
chown -R deploy:deploy "$WEB_ROOT"

cd "$APP_DIR/apps/api"
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$COMPOSE up -d --build
$COMPOSE exec -T php composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader
if ! grep -q '^APP_KEY=base64:' "$LARAVEL_ENV"; then
  $COMPOSE exec -T php php artisan key:generate --force
fi
$COMPOSE exec -T php php artisan migrate --force
$COMPOSE exec -T php php artisan db:seed --class=PaymentMethodSeeder --force
$COMPOSE exec -T php php artisan optimize
$COMPOSE restart queue

say "8/9 Clé de déploiement pour GitHub Actions"
# Déjà installée (la clé privée a pu être copiée dans GitHub puis effacée) : on n'y touche plus.
# Pour en refaire une : supprimer /home/deploy/.ssh/authorized_keys, relancer ce script, puis
# remettre la nouvelle clé privée dans le secret GitHub VPS_SSH_KEY.
if [ -s /home/deploy/.ssh/authorized_keys ]; then
  echo "Déjà en place."
else
  [ -f "$CI_KEY" ] || ssh-keygen -q -t ed25519 -N '' -C 'github-actions-lumoo' -f "$CI_KEY"
  install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
  # La clé ne peut QUE lancer deploy/ci-entry.sh (mise à jour de Lumoo) : ni terminal, ni tunnel.
  echo "command=\"bash $APP_DIR/deploy/ci-entry.sh\",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty $(cat "$CI_KEY.pub")" \
    > /home/deploy/.ssh/authorized_keys
  chown deploy:deploy /home/deploy/.ssh/authorized_keys
  chmod 600 /home/deploy/.ssh/authorized_keys
fi

say "9/9 Sauvegarde quotidienne (3 h du matin, 14 jours gardés, dans /var/backups/lumoo)"
cat > /etc/cron.d/lumoo-backup <<EOF
0 3 * * * root bash $APP_DIR/deploy/backup.sh >> /var/log/lumoo-backup.log 2>&1
EOF
chmod 644 /etc/cron.d/lumoo-backup

# Gardien : relance les conteneurs si la boutique ou l'API ne répondent plus (deploy/watchdog.sh).
cat > /etc/cron.d/lumoo-watchdog <<EOF
*/2 * * * * root bash $APP_DIR/deploy/watchdog.sh >> /var/log/lumoo-watchdog.log 2>&1
EOF
chmod 644 /etc/cron.d/lumoo-watchdog

say "Terminé."
cat <<EOF

Prochaines étapes (voir le skill lumoo-vps) :
  - copier la clé privée $CI_KEY dans le secret GitHub VPS_SSH_KEY, puis l'effacer du serveur ;
  - mettre les secrets (Green API, NG Pay, admin) avec : bash $APP_DIR/deploy/set-env.sh NOM ;
  - vérifier https://$DOMAIN et https://api.$DOMAIN/up
EOF
