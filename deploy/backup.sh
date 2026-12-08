#!/usr/bin/env bash
# Sauvegarde de Lumoo (lancée chaque nuit à 3 h par /etc/cron.d/lumoo-backup, en root) :
#   - base PostgreSQL (pg_dump, format compressé) ;
#   - fichiers envoyés (photos produits, pièces d'identité, preuves de paiement : storage/app).
# Gardées 14 jours dans /var/backups/lumoo. ATTENTION : c'est sur le même serveur ; une copie
# ailleurs (PC, autre stockage) reste à organiser (voir le skill lumoo-vps).
set -euo pipefail

APP_DIR=/opt/lumoo
DEST=/var/backups/lumoo
DAY="$(date +%F)"
umask 077
mkdir -p "$DEST"

# shellcheck disable=SC1091
. "$APP_DIR/apps/api/.env"   # POSTGRES_USER, POSTGRES_DB

docker exec lumoo_database pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$DEST/db-$DAY.dump.tmp"
mv "$DEST/db-$DAY.dump.tmp" "$DEST/db-$DAY.dump"
tar czf "$DEST/fichiers-$DAY.tgz" -C "$APP_DIR/apps/api/laravel/storage" app

find "$DEST" -type f -mtime +14 -delete
echo "$(date '+%F %T') sauvegarde OK : $(du -sh "$DEST" | cut -f1) au total"
