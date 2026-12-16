#!/usr/bin/env bash
# Mise à jour de la production (API + boutique). Lancé par GitHub Actions via ci-entry.sh, ou à la
# main sur le serveur (utilisateur deploy ou root) :
#   bash /opt/lumoo/deploy/deploy.sh                     # dernier commit de main, API seulement
#   bash /opt/lumoo/deploy/deploy.sh <sha> <web.tgz>     # un commit précis + une archive du site
set -euo pipefail

APP_DIR=/opt/lumoo
SHA="${1:-}"
WEB_ARCHIVE="${2:-}"
cd "$APP_DIR"

say() { printf '\n==> %s\n' "$*"; }

# Une seule mise à jour à la fois.
exec 9>/tmp/lumoo-deploy.lock
flock -n 9 || { echo "Une mise à jour est déjà en cours." >&2; exit 1; }

say "Code : ${SHA:-dernier commit de main}"
CADDY_BEFORE="$(sha1sum deploy/Caddyfile 2>/dev/null || true)"
NGINX_BEFORE="$(sha1sum apps/api/docker/nginx/default.conf 2>/dev/null || true)"
git fetch --quiet origin main
git reset --quiet --hard "${SHA:-origin/main}"
git log -1 --format='    %h %s (%an)'

cd apps/api
# shellcheck disable=SC1091
. ./.env   # LUMOO_DOMAIN, WEB_ROOT
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"

say "API : conteneurs, dépendances, base de données"
$COMPOSE up -d --build --remove-orphans
$COMPOSE exec -T php composer install --no-dev --no-interaction --prefer-dist --optimize-autoloader --quiet
$COMPOSE exec -T php php artisan migrate --force
$COMPOSE exec -T php php artisan optimize
# La file d'attente garde l'ancien code en mémoire : on la redémarre.
$COMPOSE restart queue
# Caddyfile modifié (nouveau sous-domaine…) : git le remplace par un nouveau fichier, que le conteneur
# ne voit qu'après un redémarrage. Quelques secondes de coupure, seulement dans ce cas.
# Même chose pour la configuration de nginx (devant l'API).
if [ "$NGINX_BEFORE" != "$(cd "$APP_DIR" && sha1sum apps/api/docker/nginx/default.conf)" ]; then
  say "API : nouveaux réglages de nginx"
  $COMPOSE restart nginx
fi
if [ "$CADDY_BEFORE" != "$(cd "$APP_DIR" && sha1sum deploy/Caddyfile)" ]; then
  say "HTTPS : nouveaux réglages de Caddy"
  $COMPOSE restart caddy
fi

if [ -n "$WEB_ARCHIVE" ] && [ -s "$WEB_ARCHIVE" ]; then
  say "Boutique et console d'administration : nouvelle version"
  WEB_ROOT="${WEB_ROOT:-/opt/lumoo-web}"
  RELEASE="$(date +%Y%m%d-%H%M%S)"
  mkdir -p "$WEB_ROOT/releases/$RELEASE"
  tar xzf "$WEB_ARCHIVE" -C "$WEB_ROOT/releases/$RELEASE"
  [ -f "$WEB_ROOT/releases/$RELEASE/index.html" ] || { echo "Archive du site sans index.html : abandon." >&2; exit 1; }
  [ -f "$WEB_ROOT/releases/$RELEASE/_console/index.html" ] || { echo "Archive sans la console d'administration (_console) : abandon." >&2; exit 1; }
  # Bascule d'un coup (aucun visiteur ne voit un site à moitié copié).
  ln -sfn "releases/$RELEASE" "$WEB_ROOT/current.tmp"
  mv -Tf "$WEB_ROOT/current.tmp" "$WEB_ROOT/current"
  # On garde les 3 dernières versions (retour arrière possible, voir le skill lumoo-vps).
  ls -1dt "$WEB_ROOT"/releases/2* 2>/dev/null | tail -n +4 | xargs -r rm -rf
fi

say "Vérification"
ok=0
for _ in 1 2 3 4 5 6; do
  if curl -fsS --max-time 10 "https://api.$LUMOO_DOMAIN/up" >/dev/null 2>&1; then ok=1; break; fi
  sleep 5
done
if [ "$ok" = 1 ]; then
  echo "    API en ligne : https://api.$LUMOO_DOMAIN"
else
  echo "    L'API ne répond pas sur https://api.$LUMOO_DOMAIN/up" >&2
  $COMPOSE ps >&2
  $COMPOSE logs --tail=40 php nginx caddy >&2 || true
  exit 1
fi
echo "Mise à jour terminée."
