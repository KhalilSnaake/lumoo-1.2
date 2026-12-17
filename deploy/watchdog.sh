#!/usr/bin/env bash
# Gardien de Lumoo (lancé toutes les 2 minutes par /etc/cron.d/lumoo-watchdog, en root).
# Vérifie depuis le serveur lui-même que la boutique et l'API répondent (en passant par Caddy).
# Après 2 échecs de suite (~4 min), il relance les conteneurs ; s'il a déjà relancé il y a moins
# de 15 min sans succès, il relance Docker entier. Il n'agit jamais pendant une mise en ligne.
# Journal : /var/log/lumoo-watchdog.log (seulement les pannes et les relances).
#
# Ce gardien ne peut rien si le serveur entier est éteint : c'est le rôle de la surveillance
# extérieure (UptimeRobot), qui prévient par e-mail / téléphone, puis du bouton « Redémarrer » de LWS.
set -uo pipefail

APP_DIR=/opt/lumoo
STATE=/var/lib/lumoo-watchdog
mkdir -p "$STATE"
cd "$APP_DIR/apps/api" || exit 0
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"

log() { echo "$(date '+%F %T') $*"; }

# Pendant une mise en ligne, les conteneurs redémarrent : ce n'est pas une panne.
if pgrep -f "deploy/deploy.sh" >/dev/null; then
  exit 0
fi

DOMAIN="$(grep -oP '^LUMOO_DOMAIN=\K.*' .env 2>/dev/null | tr -d '"' || true)"
[ -n "$DOMAIN" ] || exit 0

# Code HTTP renvoyé par Caddy sur ce serveur (sans passer par Internet ni le DNS).
check() {
  curl -s -o /dev/null -w '%{http_code}' -m 15 --resolve "$1:443:127.0.0.1" "https://$1$2" || true
}

API="$(check "api.$DOMAIN" /up)"
SHOP="$(check "$DOMAIN" /)"

if [ "$API" = 200 ] && [ "$SHOP" = 200 ]; then
  if [ -s "$STATE/fails" ]; then
    log "Rétabli : boutique et API répondent de nouveau."
  fi
  : > "$STATE/fails"
  exit 0
fi

FAILS=$(( $(cat "$STATE/fails" 2>/dev/null || echo 0) + 1 ))
echo "$FAILS" > "$STATE/fails"
log "Échec $FAILS : API=$API boutique=$SHOP"
[ "$FAILS" -ge 2 ] || exit 0

LAST=$(cat "$STATE/last_restart" 2>/dev/null || echo 0)
NOW=$(date +%s)
date +%s > "$STATE/last_restart"

if [ $(( NOW - LAST )) -lt 900 ]; then
  log "Toujours en panne après une relance : redémarrage de Docker entier."
  systemctl restart docker
  sleep 20
  $COMPOSE up -d 2>&1 | tail -n 3
else
  log "Relance des conteneurs."
  # Démarre ceux qui sont arrêtés, puis relance la chaîne web (nginx garde parfois une vieille adresse de php).
  $COMPOSE up -d 2>&1 | tail -n 3
  $COMPOSE restart php nginx caddy 2>&1 | tail -n 3
fi
