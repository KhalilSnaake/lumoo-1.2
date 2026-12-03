FROM php:8.4-fpm

# Dépendances système et extensions PHP (PostgreSQL, images, Redis)
RUN apt-get update && apt-get install -y --no-install-recommends \
        git unzip zip curl \
        libpq-dev libicu-dev libzip-dev libonig-dev \
        libpng-dev libjpeg62-turbo-dev libfreetype6-dev libwebp-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg --with-webp \
    && docker-php-ext-install pdo pdo_pgsql intl zip gd opcache bcmath pcntl exif \
    && pecl install redis \
    && docker-php-ext-enable redis \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Durcissement PHP (comme SO-MOTO) : pas de progression d'upload de session, version masquée.
# Taille des envois alignée sur nginx (preuves de paiement, pièces d'identité : 5 Mo max côté API).
RUN { \
      echo "session.upload_progress.enabled = 0"; \
      echo "expose_php = Off"; \
      echo "upload_max_filesize = 10M"; \
      echo "post_max_size = 12M"; \
      echo "memory_limit = 256M"; \
    } > "$PHP_INI_DIR/conf.d/zz-lumoo.ini"

WORKDIR /var/www/html

# Droits d'écriture de storage/ et bootstrap/cache remis à chaque démarrage (voir entrypoint.sh).
COPY docker/php/entrypoint.sh /usr/local/bin/lumoo-entrypoint
RUN sed -i 's/\r$//' /usr/local/bin/lumoo-entrypoint && chmod +x /usr/local/bin/lumoo-entrypoint
ENTRYPOINT ["lumoo-entrypoint"]
CMD ["php-fpm"]
