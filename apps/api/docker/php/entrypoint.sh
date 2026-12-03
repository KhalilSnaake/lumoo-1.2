#!/bin/sh
# Démarrage du conteneur PHP.
# php-fpm tourne en www-data, mais le code est monté depuis l'hôte (sous Windows, les fichiers
# apparaissent comme appartenant à root). Sans ces droits, Laravel ne peut écrire ni ses logs,
# ni le cache, ni les fichiers envoyés (images produit, pièces d'identité, preuves de paiement).
set -e

cd /var/www/html

if [ -f artisan ]; then
  mkdir -p storage/app/private storage/app/public \
           storage/framework/cache storage/framework/sessions storage/framework/views \
           storage/logs bootstrap/cache
  chown -R www-data:www-data storage bootstrap/cache 2>/dev/null || true
  chmod -R ug+rwX,o+rwX storage bootstrap/cache 2>/dev/null || true
fi

exec "$@"
