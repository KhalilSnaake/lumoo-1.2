# Lumoo — Standards de design & UI/UX

Monorepo npm workspaces : `packages/core` (logique partagée), `apps/web` (boutique, Vite + Tailwind), `apps/admin` (console d'administration, application séparée, http://localhost:5174, `npm run dev:admin`), `apps/mobile` (Expo Router + NativeWind). UI séparée par plateforme, logique partagée. E-commerce Mali ; la commande passe par **WhatsApp**.

## État du projet

Où on en est, installation chez un collègue et sprints prévus : `docs/ETAT_PROJET.md`.
L'agent `darlie` (`.claude/agents/`) le lit et le tient à jour : l'utiliser en début de session
et après un commit, un push ou une décision.

## Production (VPS) et déploiement automatique

Tout ce qui touche au VPS (78.24.249.88), au domaine, au HTTPS, à GitHub Actions ou aux sauvegardes :
**invoquer le skill `lumoo-vps`** (`.claude/skills/lumoo-vps/`). Fichiers : `deploy/`,
`apps/api/docker-compose.prod.yml`, `.github/workflows/deploy.yml`.
Un push sur `main` met en production (après les tests) : ne jamais proposer de « déployer » après un
push, dire de suivre l'onglet **Actions** de GitHub. Secrets de production : jamais vus par Claude
(`deploy/set-env.sh`, lancé par la personne elle-même).

## Équipe d'agents (`.claude/agents/`)

La conversation principale joue le rôle de chef d'orchestre : un agent n'en appelle pas un autre.

| Agent | Rôle | Écrit dans |
|---|---|---|
| `darlie` | installation, mémoire, sprints | `docs/ETAT_PROJET.md`, `.env` |
| `khalil` | code web, mobile et API | le code (sans commit) |
| `sarah` | parcours dans le navigateur, retours de test | « Retours de test » d'ETAT_PROJET |
| `seydou` | audit et failles, en local seulement | rien : il rend un rapport |
| `zeynab` | contenus, fiche Play Store, scénarios vidéo | `docs/marketing/` |

Cycle type d'une correction :
1. Sarah ou Seydou trouve le problème.
2. Khalil corrige.
3. Sarah ou Seydou revérifie.
4. `darlie` met à jour l'état.

Commit et push seulement sur demande de la personne.

## Règle d'or : utiliser le skill `ui-ux-pro-max` pour TOUT travail UI

Avant de concevoir/coder un écran ou un composant, ou de revoir du design :

1. **Invoquer le skill** `ui-ux-pro-max` (installé dans `.claude/skills/`).
2. **Lancer son CLI** pour obtenir le design system + les bonnes pratiques :
   ```bash
   # Windows : TOUJOURS préfixer par -X utf8 (sinon UnicodeEncodeError sur la console)
   python -X utf8 .claude/skills/ui-ux-pro-max/scripts/search.py "<type produit> <mots-clés>" --design-system -f markdown
   python -X utf8 .claude/skills/ui-ux-pro-max/scripts/search.py "<sujet>" --stack react-native
   ```
3. **Suivre sa pre-delivery checklist** : contraste 4.5:1, touch targets ≥ 44px, focus states, `prefers-reduced-motion`, responsive, transitions 150–300 ms.

⚠️ Le skill propose des couleurs/polices **génériques** (souvent bleu/orange, Rubik…). **On les ignore** : l'identité Lumoo ci-dessous prime toujours. Le skill sert pour la **méthode et la rigueur UX**, pas pour la marque.

## Identité Lumoo (verrouillée — cohérence web/mobile)

- **Couleur principale** : vert émeraude — `#16a34a` (DEFAULT) / `#059669` (dark). Dégradés `green-500 → emerald-600`.
- **Vert WhatsApp** `#25D366` : réservé aux CTA de commande / contact WhatsApp.
- **Bleu** (`blue-600`) : accent secondaire, **espace admin uniquement**.
- **Accents Mali** (drapeau) : vert `#14B53A`, jaune `#FCD116`, rouge `#CE1126` — usage ponctuel / culturel.
- **Polices** : Spline Sans / Inter (display), SF Pro Rounded.
- **Style** : très arrondi (`rounded-2xl/3xl/full`), typo grasse (`font-bold/black`), dégradés, ombres colorées, micro-interactions (`active:scale-95`). Correspond au style « Vibrant & Block-based ».

## Icônes : politique hybride

- **Actions / boutons fonctionnels** → **icônes SVG** (Lucide), taille cohérente 24×24, `aria-label` si l'icône est seule.
- **Marketing / catégories / contenu éditorial** → emojis autorisés (identité Lumoo).
- ❌ Pas d'emoji comme icône d'**action** (ex. bouton « ✏️ Modifier » → icône SVG crayon + label texte).

## Contraintes marché Mali (toujours les prendre en compte)

- **Android bas de gamme** : animations légères, privilégier `transform`/`opacity` (jamais animer `width`/`height`).
- **Data chère / réseau lent** : images optimisées et **mises en cache**, lazy loading, réserver l'espace (zéro saut de contenu).
- **Langue** : interface en **français**.
- **Offline-friendly** quand c'est possible : états de chargement (skeletons), messages d'erreur clairs près du problème.

## Accessibilité (CRITIQUE — non négociable)

- Contraste texte ≥ 4.5:1 ; texte body ≥ 16px sur mobile.
- Touch targets ≥ 44×44px, avec feedback visuel au tap.
- `aria-label` sur les boutons icône-seule ; labels sur tous les champs de formulaire.
- Respecter `prefers-reduced-motion`.

> Spécificités React Native / Expo : voir `apps/mobile/CLAUDE.md`.
