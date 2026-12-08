#!/usr/bin/env bash
# Seule commande que la clé SSH de GitHub Actions peut lancer sur le VPS (forced command dans
# /home/deploy/.ssh/authorized_keys). GitHub Actions l'appelle ainsi :
#   ssh deploy@<vps> "deploy <sha-du-commit>" < web.tgz
# L'archive du site (construite par GitHub Actions) arrive sur l'entrée standard.
set -euo pipefail

read -r ACTION SHA EXTRA <<<"${SSH_ORIGINAL_COMMAND:-}"
if [ "$ACTION" != "deploy" ] || [ -n "${EXTRA:-}" ] || ! [[ "${SHA:-}" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Commande refusée. Seule « deploy <sha> » est permise." >&2
  exit 1
fi

ARCHIVE="$(mktemp /tmp/lumoo-web-XXXXXX.tgz)"
trap 'rm -f "$ARCHIVE"' EXIT
cat > "$ARCHIVE"

bash /opt/lumoo/deploy/deploy.sh "$SHA" "$ARCHIVE"
