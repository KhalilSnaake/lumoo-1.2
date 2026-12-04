# API Lumoo (Laravel)

API REST consommée par le site (`apps/web`) et l'application mobile (`apps/mobile`) via `packages/core`.
Contrat des routes : `docs/api/CONTRAT_API.md` (racine du dépôt). Toute route ajoutée ou modifiée doit y être reportée.

- Tout tourne dans Docker (`apps/api/docker-compose.yml`) : lancer les commandes avec
  `docker compose exec php php artisan …` depuis `apps/api`. Pas de PHP/Composer local à installer.
- Réponses en JSON snake_case via les classes de `app/Http/Resources` ; messages d'erreur en français.
- Règle de sécurité : le serveur ne fait jamais confiance au client pour les prix, totaux, statuts,
  rôles et codes de livraison. `role` et `blocked` ne sont jamais remplissables en masse.
- Contrôle d'accès : middlewares `auth:sanctum`, `not_blocked`, `role:admin` (routes/api.php).
- Tests : `docker compose exec php php artisan test`.
- `vendor/` est dans le volume Docker `lumoo_vendor` (performances sous Windows) : Composer se lance
  toujours dans le conteneur. Le `vendor/` éventuellement présent sur l'hôte n'est pas celui utilisé.
- Documents sensibles (pièces d'identité, preuves de paiement) : `App\Support\PrivateFile`
  (disque privé + lien signé de 5 minutes). Jamais sur le disque `public`.
- Droits de `storage/` : `docker compose exec` lance les commandes en root, mais php-fpm écrit en `www-data`.
  À la fin d'une commande artisan lancée en root, `App\Support\StorageOwnership` rend `storage/app` à
  `www-data` (sinon « mkdir(): Permission denied » à l'envoi d'une image). Ne pas retirer ce garde-fou.
- Images publiques : `App\Support\PublicImage`. En base, toujours l'adresse canonique (APP_URL, via les
  mutateurs des modèles) ; en sortie, `PublicImage::forRequest()` dans les Resources (adresse de la requête,
  sinon le téléphone chercherait « localhost »). Tout nouveau champ image doit faire de même.
- Notifications : `App\Support\Notifier` (qui est prévenu, préférences) → `AppNotice` (base + push Expo).
  Le push passe par la file Redis (conteneur `queue`, à redémarrer après une modification du PHP).
  Les tests bloquent toute requête HTTP sortante non simulée (`Http::preventStrayRequests`).
