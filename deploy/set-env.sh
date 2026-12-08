#!/usr/bin/env bash
# Mettre un secret dans le .env de production SANS qu'il apparaisse à l'écran ni dans l'historique.
# À lancer par la personne elle-même, dans SON terminal (pas par Claude) :
#   ssh -t root@<ip-du-vps> bash /opt/lumoo/deploy/set-env.sh GREEN_API_TOKEN
# La valeur est demandée (rien ne s'affiche pendant la frappe ou le collage), puis l'API relit sa
# configuration. Plusieurs noms possibles : set-env.sh NGPAY_LOGIN NGPAY_PASSWORD
set -euo pipefail

ENV_FILE=/opt/lumoo/apps/api/laravel/.env
[ "$#" -ge 1 ] || { echo "usage : set-env.sh NOM [NOM…]   (ex. GREEN_API_TOKEN)"; exit 1; }
[ -w "$ENV_FILE" ] || { echo "Lancer en root : ssh -t root@<ip> bash /opt/lumoo/deploy/set-env.sh $*"; exit 1; }

for NAME in "$@"; do
  [[ "$NAME" =~ ^[A-Z][A-Z0-9_]*$ ]] || { echo "Nom invalide : $NAME"; exit 1; }
  [ "$NAME" != "APP_KEY" ] || { echo "APP_KEY ne se change pas ici (toutes les sessions seraient perdues)."; exit 1; }
  read -r -s -p "Valeur de $NAME (invisible, Entrée pour valider) : " VALUE; echo
  [ -n "$VALUE" ] || { echo "Valeur vide : $NAME inchangé."; continue; }
  # Entre apostrophes : lu tel quel par Laravel ($, #, espaces compris).
  if [[ "$VALUE" == *"'"* ]]; then
    echo "La valeur contient une apostrophe ('), non prise en charge : $NAME inchangé."; unset VALUE; continue
  fi
  VALUE="'$VALUE'"
  TMP="$(mktemp)"
  if grep -q "^$NAME=" "$ENV_FILE"; then
    NAME="$NAME" VALUE="$VALUE" awk 'BEGIN{n=ENVIRON["NAME"]; v=ENVIRON["VALUE"]} index($0, n"=")==1 {print n"="v; next} {print}' "$ENV_FILE" > "$TMP"
  else
    cat "$ENV_FILE" > "$TMP"; printf '%s=%s\n' "$NAME" "$VALUE" >> "$TMP"
  fi
  cat "$TMP" > "$ENV_FILE"; rm -f "$TMP"
  unset VALUE
  echo "$NAME enregistré."
done

cd /opt/lumoo/apps/api
COMPOSE="docker compose -f docker-compose.yml -f docker-compose.prod.yml"
$COMPOSE exec -T php php artisan optimize >/dev/null
$COMPOSE restart queue >/dev/null
echo "Configuration rechargée."
