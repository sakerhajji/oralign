# 6. Déploiement et production

> **B tounsi :** Houni kifech el site ykhdem 3al serveur (VPS) w kifech t7ot version jdida en ligne. Push 3la `main` ma ybadel chay fel production : lazem todkhol lel serveur b SSH w tlanci `bash scripts/backup.sh` ba3dha `bash scripts/deploy.sh` b idek. 9bal kol déploiement a3mel backup, w ba3dou thabbet elli el site yemchi.

## En bref

- La production tient sur **un seul serveur** (VPS, Linux). On y trouve :
  - **nginx**, installé directement sur le serveur (pas dans Docker). Il reçoit tout le trafic HTTPS et le renvoie vers les conteneurs ;
  - les quatre conteneurs du projet Docker `oralign-app` : `postgres`, `redis`, `backend`, `frontend` ;
  - un autre site, `viewer.oralign.com.tn`, qui ne fait pas partie de ce dépôt : **ne jamais le toucher**.
- Le code est un clone Git dans `/opt/oralign-app`. Les secrets sont dans `/opt/oralign-app/.env.production` (jamais dans Git). Les données sont dans `/var/lib/oralign-app/`.
- **Un push sur `main` ne déploie pas.** On se connecte au serveur en SSH et on lance à la main `bash scripts/backup.sh` puis `bash scripts/deploy.sh`.
- GitHub Actions lance la CI (les vérifications) à chaque push. Le workflow « Deploy to production » existe mais se lance à la main, et son étape SSH échouait au dernier état connu.
- Les migrations de la base s'appliquent toutes seules pendant le déploiement. Elles ne vont que dans un sens : un retour en arrière du code ne les annule pas.
- Les e-mails partent par un serveur SMTP ; les paiements par carte passent par ClicToPay.
- Qui est concerné : le mainteneur, qui a un accès SSH au serveur. Le premier compte `super_admin` de production se crée avec un script (recette plus bas).

## Les adresses

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Site et application | https://oralign.com.tn | tous | Site vitrine, `/login`, `/dashboard`. |
| Ancien nom avec www | https://www.oralign.com.tn | — | Redirige toujours (301) vers https://oralign.com.tn. |
| API | https://api.oralign.com.tn/api | — | Toutes les routes du backend. |
| Santé de l'API | https://api.oralign.com.tn/api/health | — | Doit répondre `{"status":"ok",...}`. |
| Temps réel | https://api.oralign.com.tn/socket.io/ | — | Socket.IO (chat, tableau de bord). |
| Fichiers publics | https://api.oralign.com.tn/uploads/... | — | Avatars, blog, slider… Les fichiers des patients n'y sont **jamais** servis (404) : ils passent par des routes avec connexion. |
| Retour de paiement | https://oralign.com.tn/payment/return et `/payment/fail` | dentist | Pages où ClicToPay renvoie le client. |
| CI | GitHub → onglet *Actions* | mainteneur | État des vérifications de chaque commit. |

Swagger (`/docs`) est **coupé** en production (`ENABLE_SWAGGER` vaut `false` par défaut dans `docker-compose.production.yml`).

## Où est le code

| Fichier / dossier | Rôle |
|---|---|
| `docker-compose.production.yml` | Surcouche de production posée sur `docker-compose.yml` : pas de port public pour la base et Redis, ports 3000/3001 limités à `127.0.0.1`, données dans `/var/lib/oralign-app`, liste des variables passées au backend. |
| `docker-compose.yml` | La base commune (services, images, healthchecks, noms de conteneurs). |
| `.env.production.example` | Modèle de `/opt/oralign-app/.env.production`. |
| `scripts/deploy.sh` | Le déploiement (expliqué étape par étape plus bas). |
| `scripts/rollback.sh` | Retour à un commit précédent (code seulement). |
| `scripts/backup.sh` | Sauvegarde : dump PostgreSQL + archive des fichiers envoyés, avec rotation. |
| `scripts/setup-vps.sh` | Préparation d'un serveur neuf (dossiers, pare-feu, `.env.production`). |
| `scripts/apply-nginx.sh` | Copie la configuration nginx du dépôt vers `/etc/nginx`, teste, recharge, vérifie un en-tête. |
| `scripts/renew-ssl.sh` | Renouvelle les certificats HTTPS et répare le renouvellement automatique. |
| `deploy/nginx/oralign.com.tn.conf` | nginx du site (frontend) : HTTPS, redirection www, en-têtes de sécurité, pages d'erreur. |
| `deploy/nginx/api.oralign.com.tn.conf` | nginx de l'API : gros envois (1 Go), Socket.IO, `/uploads`, erreurs en JSON avec en-têtes CORS. |
| `deploy/nginx/errors/50x.html`, `4xx.html` | Pages d'erreur statiques du site, installées dans `/var/www/oralign-errors/`. |
| `deploy/dns/oralign.com.tn.md` | Ce que la zone DNS (chez TopNet) doit contenir. |
| `.github/workflows/ci.yml` | La CI (vérifications). |
| `.github/workflows/deploy.yml`, `rollback.yml` | Déploiement et retour en arrière par GitHub, **manuels**. |
| `.github/workflows/codeql.yml`, `.github/dependabot.yml` | Analyse de sécurité du code, mises à jour des dépendances. |
| `docs/ci-cd.md` | Mode d'emploi de la CI et des workflows, réglages GitHub à faire. |
| `oralign-backend/scripts/migrate.mjs` | Migrations au démarrage du backend. |
| `oralign-backend/src/common/config/env.ts` | Toutes les variables lues par le backend, avec leurs défauts. |
| `oralign-backend/src/common/config/cors.ts` | Liste des origines autorisées à appeler l'API. |
| `oralign-backend/src/mail/mail.service.ts`, `mail-auth.ts` | Envoi des e-mails, signature DKIM, contrôle DNS au démarrage. |
| `oralign-backend/src/payments/clictopay/clictopay.client.ts` | Appels à ClicToPay, avec trace dans les logs (sans identifiants). |
| `oralign-backend/src/payments/services/clictopay-reconciliation.service.ts` | Revérifie régulièrement les paiements en cours. |
| `oralign-frontend/src/lib/api/error.ts`, `error-copy.ts` | Classement des erreurs réseau et messages affichés (« Impossible de joindre le serveur… »). |

## Les données

Les données de production ne sont pas dans des volumes Docker anonymes mais dans des **dossiers du serveur** montés dans les conteneurs (« bind mounts ») : elles survivent à la reconstruction des images et se sauvegardent avec `tar`.

| Chemin sur le serveur | Contenu |
|---|---|
| `/opt/oralign-app` | Le clone Git, `.env.production` (droits `600`), `.deploy.previous` (commit de retour). |
| `/var/lib/oralign-app/postgres` | Les fichiers de PostgreSQL (`POSTGRES_HOST_DIR`). |
| `/var/lib/oralign-app/uploads` | Tous les fichiers envoyés, monté sur `/app/uploads` du backend (`UPLOADS_HOST_DIR`). Les fichiers des patients sont sous `uploads/orders/`. |
| `/var/lib/oralign-app/backups` | Les sauvegardes `db_<date>.sql.gz` et `uploads_<date>.tar.gz` (`BACKUPS_HOST_DIR`). |
| volume Docker `oralign-app_redis_data` | Le cache Redis (se reconstruit, pas critique). |
| `/etc/nginx/sites-available/oralign.com.tn`, `api.oralign.com.tn` | Les copies **actives** des fichiers `deploy/nginx/*.conf`. |
| `/var/www/oralign-errors/` | Pages d'erreur 50x / 4xx. |
| `/etc/letsencrypt/live/oralign.com.tn/`, `.../api.oralign.com.tn/` | Certificats HTTPS (le premier couvre aussi `www`). |
| `/var/log/nginx/oralign.com.tn.*.log`, `api.oralign.com.tn.*.log` | Journaux nginx. |

Le contenu de la base est décrit dans [3. Base de données](03-base-de-donnees.md).

## Comment ça marche

### Le chemin d'une requête

```mermaid
flowchart LR
    B["Navigateur"] -->|"HTTPS 443"| N["nginx<br/>sur le serveur"]
    N -->|"oralign.com.tn"| FE["frontend Next.js<br/>127.0.0.1:3001"]
    N -->|"www.oralign.com.tn"| W["301 vers<br/>oralign.com.tn"]
    N -->|"api.oralign.com.tn<br/>/api, /socket.io, /uploads"| BE["backend NestJS<br/>127.0.0.1:3000"]
    FE -.->|"lectures côté serveur,<br/>proxy /uploads"| BE
    BE --> PG[("PostgreSQL 17<br/>/var/lib/oralign-app/postgres")]
    BE --> RD[("Redis 7<br/>cache")]
    BE --> UP["Fichiers<br/>/var/lib/oralign-app/uploads"]
    BE -->|"SMTP"| M["Serveur e-mail"]
    BE -->|"HTTPS"| C["ClicToPay"]
```

En mots simples :

1. Le navigateur charge les pages sur `oralign.com.tn`. nginx les demande au frontend (`127.0.0.1:3001`).
2. Le JavaScript de la page appelle l'API **directement** sur `api.oralign.com.tn` (adresse `NEXT_PUBLIC_API_URL`, écrite dans le JavaScript au build). nginx transmet au backend (`127.0.0.1:3000`).
3. Le backend lit et écrit dans PostgreSQL, met en cache dans Redis, range les fichiers dans `uploads`, envoie les e-mails et parle à ClicToPay.
4. PostgreSQL et Redis n'ont **aucun port ouvert** sur le serveur : seul le backend les joint, par le réseau interne de Docker. Les ports 3000 et 3001 n'écoutent que sur `127.0.0.1` : seul nginx les joint.
5. Le frontend appelle aussi le backend depuis son propre serveur (rendu côté serveur, proxy `/uploads`) : par `API_INTERNAL_URL` (`http://backend:3000/api`) si cette variable est définie, sinon par l'adresse publique. À vérifier : si `API_INTERNAL_URL` est définie dans le `.env.production` du serveur.

### Les conteneurs

| Service | Conteneur | Image | Port | Données |
|---|---|---|---|---|
| `postgres` | `oralign-postgres` | `postgres:17-alpine` | aucun port publié | `/var/lib/oralign-app/postgres` |
| `redis` | `oralign-redis` | `redis:7-alpine` (mot de passe, persistance AOF) | aucun | volume `oralign-app_redis_data` |
| `backend` | `oralign-backend` | construite depuis `oralign-backend/Dockerfile` (Node 22, Chromium pour les PDF, polices arabes) | `127.0.0.1:3000` | `/var/lib/oralign-app/uploads` |
| `frontend` | `oralign-frontend` | construite depuis `oralign-frontend/Dockerfile` (`next build` standalone) | `127.0.0.1:3001` | — |

Les images sont **construites sur le serveur** à partir du code cloné : il n'y a pas de registre d'images. D'après le commentaire de `docker-compose.production.yml`, le serveur a Docker 29 et Compose v5 (la syntaxe `!override` demande Compose 2.24 ou plus).

### nginx, HTTPS, www et CORS

- **Fichiers.** La source de vérité est `deploy/nginx/*.conf` dans le dépôt. nginx lit des **copies** dans `/etc/nginx/sites-available/`. `sudo bash scripts/apply-nginx.sh` installe d'abord les pages d'erreur, puis copie les deux fichiers, crée les liens dans `sites-enabled`, lance `nginx -t` (test de syntaxe), recharge nginx, et vérifie que l'en-tête `Permissions-Policy` contient `geolocation=(self)` (nécessaire au bouton « Utiliser ma position »). Modifier le dépôt sans lancer ce script ne change rien en production.
- **HTTPS.** Certificats Let's Encrypt obtenus avec `certbot --nginx`. TLS 1.2 et 1.3, en-tête HSTS d'un an (`includeSubDomains`). Le port 80 ne sert qu'aux défis Let's Encrypt et à rediriger vers HTTPS.
- **www.** `www.oralign.com.tn` répond par une redirection 301 vers `https://oralign.com.tn`. Raison : l'API n'accepte que l'origine écrite dans `FRONTEND_URL` ; un médecin qui tapait `www.` voyait toutes ses requêtes refusées. En plus, le backend accepte automatiquement le jumeau www / sans www de chaque origine (`expandOriginEquivalents` dans `cors.ts`).
- **CORS** (la liste des sites autorisés à appeler l'API depuis un navigateur). Elle est décidée par le backend (`FRONTEND_URL` + `CORS_ORIGINS`). nginx a sa propre petite liste (`map $http_origin` en haut de `api.oralign.com.tn.conf`) pour les réponses qu'il fabrique lui-même : erreurs 502/503/504/405/413 et requêtes `OPTIONS` (pré-vérifications du navigateur), auxquelles il répond seul pour qu'un redémarrage du backend ne se transforme pas en « erreur réseau ». **Les deux listes doivent rester identiques.**
- **Pages d'erreur.** Sur le site, nginx sert `50x.html` quand le frontend est arrêté (502/503/504) et `4xx.html` pour les requêtes qu'il refuse lui-même. Les 404 et 500 viennent de Next.js, qui a ses propres pages. Sur l'API, nginx répond en JSON (`{"statusCode":502,"errorCode":"UPSTREAM_UNAVAILABLE",...}`).
- **Tailles et délais.** Site : 10 Mo par requête. API : 1 Go par requête et 15 minutes de délai (gros fichiers CBCT ; les envois de CBCT sont aussi découpés en morceaux).

### Déployer : ce que fait `scripts/deploy.sh`

```mermaid
flowchart TD
    A["PC : commit + push sur main"] --> B["GitHub : CI verte ?"]
    B --> C["SSH sur le serveur"]
    C --> D["bash scripts/backup.sh"]
    D --> E["bash scripts/deploy.sh"]
    E --> E1["vérifie .env.production"]
    E1 --> E2["git pull de main"]
    E2 --> E3["construit les images<br/>(Jest + builds)"]
    E3 --> E4["migrations dans un<br/>conteneur jetable"]
    E4 --> E5["remplace les conteneurs"]
    E5 --> E6["attend /api/health<br/>et le site"]
    E6 --> F["vérifications après déploiement"]
```

Le script s'arrête à la **première** erreur (`set -euo pipefail`). Étape par étape :

| Étape | Ce que fait le script | Si ça s'arrête là |
|---|---|---|
| 1. Environnement | Vérifie que `.env.production` existe, qu'il ne reste aucune valeur `__A_REMPLIR__`, puis le charge avec bash (`source`) et vérifie que 9 variables sont remplies : `COMPOSE_PROJECT_NAME`, `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_RESET_SECRET`, `FRONTEND_URL`, `NEXT_PUBLIC_API_URL`, `POSTGRES_HOST_DIR`, `UPLOADS_HOST_DIR`. | Rien n'a changé. Corriger le fichier et relancer. |
| 2. Point de retour | Écrit le commit actuel dans `.deploy.previous`. | — |
| 3. Code | `git fetch --prune origin`, `git checkout main`, `git pull --ff-only origin main`. Si la variable `DEPLOY_SHA` est donnée, vérifie que ce commit est dans `main` et se place dessus. | Le pull refuse si un fichier suivi par Git a été modifié sur le serveur. Le site tourne toujours. |
| 4. Images | `docker compose ... build` (avec `PULL=1` : `build --pull`, images de base à jour) : `npm ci`, **tests Jest du backend** en parallèle de `nest build`, `next build`. Affiche la durée du build. Le site en place continue de tourner pendant ce temps. | Un test rouge ou une erreur de build arrête tout : le site tourne encore sur l'ancienne version, mais le code sur le disque est déjà le nouveau. Corriger sur `main` et relancer. |
| 5. Migrations | Démarre `postgres` si besoin, puis lance `prisma migrate deploy` avec la **nouvelle** image dans un conteneur jetable (`run --rm --no-deps backend`). | L'application en place n'est pas touchée. La migration en échec est notée dans la table `_prisma_migrations` ; Prisma refusera d'aller plus loin tant qu'elle n'est pas réglée (voir [3. Base de données](03-base-de-donnees.md)). |
| 6. Démarrage | `up -d --remove-orphans` : remplace les conteneurs qui ont changé. Le backend relance `migrate.mjs` (plus rien à faire) puis démarre ; le frontend démarre quand le backend est « healthy ». | Pendant ces secondes, nginx affiche sa page 50x sur le site et un JSON 502 sur l'API. |
| 7. Santé | Attend 5 s, puis interroge `http://127.0.0.1:3000/api/health` (jusqu'à 18 fois, toutes les 5 s) et `http://127.0.0.1:3001` (jusqu'à 12 fois). | Le site est probablement cassé : lire les logs, puis rollback. |
| 8. Ménage | Supprime les images inutilisées de **ce projet seulement** (`label=com.docker.compose.project=oralign-app`). | — |
| Fin | Affiche le commit déployé, le commit de retour et la commande pour lire les logs. | — |

**Durée.** Surtout la construction des images ; le script affiche « Images built in N s ». Environ 4 minutes ont été observées une fois ; beaucoup plus si les images de base changent (À vérifier à chaque fois, notez-la).

**Ce qui rend le build plus court** (commit « build speed ») :

- `--pull` n'est plus systématique. Une nouvelle `node:22-alpine` invalide tout le cache Docker (les trois `npm ci`, Chromium, les builds). Lancer `PULL=1 bash scripts/deploy.sh` environ une fois par mois pour les correctifs de sécurité des images de base. `rollback.sh` ne fait jamais `--pull`.
- Les `npm ci` gardent le cache de téléchargement de npm dans un cache BuildKit (`--mount=type=cache`), plus le binaire ffmpeg (~80 Mo, GitHub) de `ffmpeg-static` dans `/root/.cache` : un `package-lock.json` modifié se réinstalle depuis le disque.
- `next build` garde le cache Turbopack (`.next/cache`) dans un cache BuildKit : seules les pages modifiées sont recompilées.
- Les tests Jest du backend ont leur propre étape (`tests`), en parallèle de `nest build`. L'image finale copie le fichier `/tmp/unit-tests-passed` de cette étape : un test rouge bloque toujours le déploiement.
- `docker builder prune` vide ces caches : le build suivant redevient lent une fois. La coupure réelle du site (étape 6) dure de quelques secondes à environ une minute.

**Le build a besoin d'Internet** : Docker Hub (images de base), le registre npm, GitHub (binaire `ffmpeg-static` téléchargé par `npm ci` du backend).

## Déployer, pas à pas

1. Sur votre PC : tout est commité et poussé sur `main`, et la CI est **verte** pour ce commit (GitHub → *Actions* → *CI*).
2. Faire la [check-list avant déploiement](#check-list-avant-un-déploiement).
3. Se connecter au serveur et lancer :

   ```bash
   ssh <utilisateur>@<serveur>
   tmux new -s deploy            # conseillé : la session survit à une coupure SSH (si tmux est installé, À vérifier)
   cd /opt/oralign-app
   git fetch origin
   git log --oneline HEAD..origin/main      # ce qui va partir
   bash scripts/backup.sh                   # sauvegarde AVANT
   bash scripts/deploy.sh
   ```

   Pour déployer un commit précis de `main` (et pas le dernier) : `DEPLOY_SHA=<sha-complet> bash scripts/deploy.sh`.
4. Si des fichiers `deploy/nginx/` ont changé dans cette version : `sudo bash scripts/apply-nginx.sh`.
5. Faire la [check-list après déploiement](#check-list-après-un-déploiement).

Si la connexion SSH coupe pendant `deploy.sh` sans `tmux`, le script est tué. Reconnectez-vous, regardez `docker compose ... ps` et relancez `bash scripts/deploy.sh` : il est fait pour être relancé.

### Vérifier qu'un déploiement a marché

```bash
cd /opt/oralign-app
git log -1 --format='%h %ad %s' --date=iso           # commit en ligne
docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml -p oralign-app ps
curl -fsS https://api.oralign.com.tn/api/health; echo
curl -sI https://oralign.com.tn | head -1                # HTTP/2 200 attendu
docker logs --since 10m oralign-backend 2>&1 | grep -iE "error|warn" | tail -30
docker logs --since 10m oralign-backend 2>&1 | grep -E "Listening on|Mail authentication|DKIM"
```

Dans les logs du backend, on doit voir `Listening on :3000 (NODE_ENV=production)`.

### Revenir en arrière (rollback)

> **B tounsi :** Rollback yrajja3 el code barka, ma yrajja3ch el base de données. Ken migration kasret data, el 7al el wa7id howa restauration mel backup elli 3malt'ha 9bal el déploiement.

```bash
cd /opt/oralign-app
cat .deploy.previous                 # le commit visé par défaut
bash scripts/rollback.sh             # revient au commit d'avant le dernier déploiement
bash scripts/rollback.sh <sha>       # ou à un commit précis
```

`scripts/rollback.sh` : lit `.env.production`, choisit le commit (argument, sinon `.deploy.previous`), écrit le commit qu'il quitte dans `.deploy.previous` (pour pouvoir revenir en avant), fait `git checkout <commit>` (Git est alors « détaché » de `main`), reconstruit les images, redémarre, et attend la santé du backend.

À savoir :

- **Les migrations ne sont pas annulées.** L'ancien code tourne sur la base déjà migrée. Si la migration ajoutait seulement des tables ou des colonnes, ça marche en général. Si elle supprimait ou renommait des données, il faut restaurer la sauvegarde faite juste avant le déploiement (section suivante). À vérifier au premier vrai rollback : au démarrage, l'ancien code lance `prisma migrate deploy` avec moins de migrations que la base n'en a enregistré ; Prisma est censé simplement n'avoir rien à appliquer.
- **Le prochain `deploy.sh` repartira de `main`** (il fait `git checkout main` puis `git pull`). Corrigez donc `main` d'abord (par exemple `git revert` du mauvais commit sur votre PC, puis push), sinon le prochain déploiement remettra le problème.

## Ce que fait GitHub Actions

| Workflow | Quand | Ce qu'il fait |
|---|---|---|
| **CI** (`ci.yml`) | Chaque push sur `main` et chaque pull request | Backend : `prisma validate`, toutes les migrations sur un PostgreSQL 17 vide, contrôle « schéma = migrations », TypeScript, lint des fichiers modifiés, Jest, build. Frontend : TypeScript, ESLint, `node --test`, `next build`. Stack : `docker compose up --build` sur une base vide, vérifie que chaque migration est appliquée, que l'API et le site répondent. Sécurité : scan de secrets (gitleaks) et `npm audit` (seulement rapporté). **La CI ne déploie jamais.** |
| **CodeQL** (`codeql.yml`) | Push et PR sur `main`, et chaque lundi | Analyse de sécurité du code (résultats dans *Security → Code scanning*). |
| **Deploy to production** (`deploy.yml`) | **Manuel** (*Actions → Run workflow*) | Refuse un commit absent de `main` ou dont la CI n'est pas verte ; attend l'approbation de l'environnement GitHub `production` ; puis, en SSH sur le serveur : `scripts/backup.sh` et `DEPLOY_SHA=<sha> scripts/deploy.sh` ; enfin vérifie le site et `/api/health`. |
| **Rollback production** (`rollback.yml`) | **Manuel** | `scripts/rollback.sh` en SSH, puis la même vérification. |
| **Dependabot** (`dependabot.yml`) | Mensuel (npm), hebdomadaire (actions) | Pull requests de mises à jour groupées. |

**Pourquoi on déploie à la main.** Le job de déploiement se connecte au serveur avec `appleboy/ssh-action` et les secrets GitHub `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (et `VPS_PORT`, optionnel). Depuis au moins août 2026, cette étape SSH échoue en quelques secondes, ce qui indique un problème d'identifiants, pas de réseau. Au dernier état connu, ce n'était pas réparé : le déploiement se fait donc à la main sur le serveur (À vérifier : regarder le dernier run de *Deploy to production* dans l'onglet *Actions*). Le workflow vérifie maintenant les secrets avant de se connecter et dit lequel manque ou est mal formé. Pour le réparer, suivre `docs/ci-cd.md`, section *One-time setup in GitHub* : créer l'environnement `production`, générer une clé SSH **sans phrase de passe**, la mettre dans `authorized_keys` de l'utilisateur de déploiement sur le serveur et dans le secret `VPS_SSH_KEY`.

## Migrations en production

- Les fichiers sont dans `oralign-backend/prisma/migrations/` (un dossier par migration, avec un `migration.sql`). Ils sont copiés dans l'image du backend au build.
- Ils sont appliqués **deux fois sans risque** : par `deploy.sh` (étape 5, conteneur jetable, avant de toucher l'application) puis au démarrage du backend par `oralign-backend/scripts/migrate.mjs`. Ce script sait aussi « adopter » une ancienne base créée avec `prisma db push` (il marque les anciennes migrations comme appliquées) et réparer un échec connu d'une migration ClicToPay de septembre 2026 ; ensuite il lance `prisma migrate deploy`.
- `prisma migrate deploy` n'applique que les migrations absentes de la table `_prisma_migrations`, dans l'ordre, et **ne supprime jamais rien de lui-même**. Mais une migration peut contenir un `DROP` ou un `UPDATE` : lisez le SQL avant de déployer.
- **Il n'y a pas de retour arrière automatique.** Une erreur se corrige par une nouvelle migration, ou par la restauration d'une sauvegarde.
- Voir l'état en production :

  ```bash
  cd /opt/oralign-app
  set -a; source .env.production; set +a
  docker exec oralign-postgres psql -U "$DB_USER" -d "$DB_NAME" \
    -c 'SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at DESC LIMIT 5;'
  ```

  Une ligne avec `finished_at` vide et `rolled_back_at` vide = une migration en échec : ne pas redéployer avant de l'avoir comprise.

D'anciennes notes et un commentaire de `docker-compose.production.yml` parlent de `prisma db push --accept-data-loss` dans le Dockerfile : c'est l'ancien fonctionnement. Le Dockerfile actuel lance `migrate.mjs`.

## Sauvegardes et restauration

### Faire une sauvegarde

```bash
cd /opt/oralign-app
bash scripts/backup.sh
ls -lht /var/lib/oralign-app/backups | head
```

`scripts/backup.sh` :

1. charge `.env.production` ;
2. fait un `pg_dump` de la base **à travers Docker Compose** (le conteneur s'appelle `oralign-postgres`), compressé en `db_<AAAAMMJJ>T<HHMMSS>Z.sql.gz` (heure UTC), avec `--clean --if-exists` (la restauration remplace les tables existantes) ;
3. vérifie que le fichier n'est ni corrompu ni vide, sinon s'arrête en erreur ;
4. archive tout `/var/lib/oralign-app/uploads` en `uploads_<date>.tar.gz` ;
5. garde les `BACKUP_KEEP_LAST` dernières sauvegardes de chaque type (14 par défaut) et supprime les plus anciennes.

Le dossier `/var/lib/oralign-app/backups` est créé par `setup-vps.sh` avec les droits de `root` (`0750`). Si le script dit « Permission denied », lancez-le avec `sudo` (À vérifier selon l'utilisateur utilisé sur le serveur).

À savoir :

- **Chaque sauvegarde contient une copie complète des fichiers envoyés**, scans CBCT compris, et on en garde 14 : surveillez la place (`df -h`, `du -sh /var/lib/oralign-app/backups`).
- **Les sauvegardes restent sur le même serveur.** Si le serveur est perdu, elles le sont aussi. Copiez régulièrement la dernière sauvegarde ailleurs, sur un support protégé (ce sont des données de santé) :

  ```bash
  # depuis votre PC
  scp <utilisateur>@<serveur>:/var/lib/oralign-app/backups/db_<date>.sql.gz .
  ```

- Une sauvegarde automatique chaque nuit est prévue par un `cron` (ligne proposée dans l'en-tête de `backup.sh` : tous les jours à 3 h). À vérifier sur le serveur avec `crontab -l` et `sudo crontab -l`.

### Restaurer une sauvegarde

**Cela remplace les données actuelles.** Faites d'abord une sauvegarde de l'état actuel (même cassé), pour pouvoir revenir.

```bash
cd /opt/oralign-app
set -a; source .env.production; set +a
dcp() { docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml -p "$COMPOSE_PROJECT_NAME" "$@"; }

bash scripts/backup.sh                       # état actuel, au cas où
ls -lt "$BACKUPS_HOST_DIR" | head            # choisir le fichier db_<date>.sql.gz

# 1. Arrêter l'application (plus d'écritures pendant la restauration)
dcp stop frontend backend

# 2. Base de données
gunzip -c "$BACKUPS_HOST_DIR/db_<date>.sql.gz" \
  | dcp exec -T -e PGPASSWORD="$DB_PASSWORD" postgres psql -U "$DB_USER" -d "$DB_NAME"
#    Lire la sortie : des lignes « ERROR » sont à comprendre avant de redémarrer.

# 3. Fichiers envoyés (seulement si nécessaire) : mettre l'actuel de côté, puis extraire
sudo mv "$UPLOADS_HOST_DIR" "${UPLOADS_HOST_DIR}.avant-restauration-$(date +%Y%m%d%H%M)"
sudo tar -xzf "$BACKUPS_HOST_DIR/uploads_<date>.tar.gz" -C "$(dirname "$UPLOADS_HOST_DIR")"
sudo chown -R 1001:1001 "$UPLOADS_HOST_DIR"   # l'utilisateur du conteneur backend

# 4. Redémarrer et vérifier
dcp up -d
curl -fsS https://api.oralign.com.tn/api/health; echo
```

La table `_prisma_migrations` fait partie du dump : après la restauration, la base est revenue au niveau de migrations de la sauvegarde. Si le code en place est plus récent, le backend réappliquera les migrations manquantes en démarrant. Fermez le terminal après : `source` a chargé des secrets dans la session.

Entraînez-vous à restaurer de temps en temps, sans attendre une panne. Ne copiez pas la base de production sur un PC sans raison : elle contient des données de patients.

## E-mails en production

**Comment le backend envoie.** Avec `nodemailer`, par le serveur SMTP défini par `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`. Port 465 = connexion chiffrée directe ; sinon (587) chiffrement négocié (STARTTLS). L'adresse d'expédition est `MAIL_FROM` (une adresse nue ; le nom affiché vient de `MAIL_FROM_NAME`). S'il manque `MAIL_HOST`, `MAIL_USER` ou `MAIL_PASSWORD`, rien n'est envoyé et le backend écrit `SMTP transporter is not configured but app is running in production`.

Au démarrage, le backend :

- avertit si le domaine de `MAIL_FROM` n'est pas celui du compte SMTP (cause classique d'e-mails en spam) ;
- lit le DNS public du domaine d'expédition et écrit dans ses logs si SPF et DMARC existent, et si la clé DKIM publiée correspond (`checkDomainAuth` dans `mail-auth.ts`). Cela ne bloque jamais l'envoi.

**Dernier état connu** (relevé sur le serveur le 2026-12-12, À vérifier avec `docker exec oralign-backend printenv | grep -E '^MAIL_(HOST|PORT|FROM)='` ; ne jamais afficher `MAIL_PASSWORD`) :

| Point | État |
|---|---|
| Fournisseur SMTP | Hostinger (`smtp.hostinger.com`), port 465. |
| Domaine d'expédition | `aura-aligners.com` (pas `oralign.com.tn`). |
| SPF / DKIM de `aura-aligners.com` | En place (DKIM géré par Hostinger). |
| DMARC de `aura-aligners.com` | `p=none` depuis le 2026-12-12 (on observe seulement). Prévu : passer à `p=quarantine` après environ une semaine de rapports propres et un message Gmail qui montre SPF, DKIM et DMARC à PASS (« Afficher l'original »). |
| `oralign.com.tn` | Zone DNS chez TopNet : SPF seulement, **ni DKIM ni DMARC** (`deploy/dns/oralign.com.tn.md`). Ne pas l'utiliser comme expéditeur avant de corriger le DNS. |

Pour envoyer un jour depuis une adresse `@oralign.com.tn` : soit un fournisseur d'e-mails transactionnels qui signe pour ce domaine, soit la signature DKIM faite par l'application (`MAIL_DKIM_DOMAIN`, `MAIL_DKIM_SELECTOR`, `MAIL_DKIM_PRIVATE_KEY` = la clé PEM encodée en base64). La procédure est dans `DEPLOYMENT.md` §5.9 D. Le modèle `.env.production.example` propose encore `MAIL_FROM=no-reply@oralign.com.tn` et le port 587 : ce n'est pas la configuration réelle.

**Le piège des variables.** `docker-compose.production.yml` vide `env_file` (`env_file: !override []`) : le backend ne reçoit **que** les variables écrites dans son bloc `environment:`. Toutes les `MAIL_*` y sont. Une nouvelle variable mise seulement dans `.env.production` est **ignorée sans message**. Au commit 53647c3, ces variables lues par le backend ne sont pas transmises en production (leur valeur par défaut s'applique toujours) : `CORS_ORIGINS`, `CLICTOPAY_SESSION_TTL_MS`, `CLICTOPAY_RECONCILE_INTERVAL_MS`, `PRODUCTION_ADMIN_DIGEST_MINUTES`, `ALLOW_MOCK_PAYMENTS`, `MOCK_PAYMENT_CONTROLLABLE`, `ORALIGN_ARABIC_FONT_PATH`. Les trois premières (et `ALLOW_MOCK_PAYMENTS`) figurent pourtant dans `.env.production.example`.

**Le piège du shell.** `deploy.sh`, `backup.sh` et `rollback.sh` lisent `.env.production` avec bash (`source`). Une valeur avec espace, `$`, guillemet ou backtick casse la lecture ou change la valeur. Mettre entre guillemets simples les valeurs qui contiennent des espaces (par exemple `MAIL_FROM_NAME='Mon Nom'`), et éviter `$` dans les mots de passe. C'est pour cela que la clé DKIM est en base64.

## Exploitation au quotidien

Préparer la session (une fois par connexion) :

```bash
cd /opt/oralign-app
dcp() { docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml -p oralign-app "$@"; }
```

Toujours passer par ces **trois fichiers** et le nom de projet `oralign-app`. Un `docker compose up` « nu » sur le serveur utiliserait seulement `docker-compose.yml` : nouveaux volumes vides (le site paraîtrait vide, même si les vraies données restent dans `/var/lib/oralign-app`), et ports 3000, 3001 et 5432 ouverts sur Internet (Docker contourne le pare-feu `ufw`).

### Lire les logs

```bash
dcp ps                                           # état et santé des conteneurs
docker logs -f --tail 200 oralign-backend        # backend en direct (Ctrl+C pour sortir)
docker logs --since 1h oralign-frontend
docker logs --since 30m oralign-backend 2>&1 | grep -iE "error|warn"
sudo tail -n 100 /var/log/nginx/api.oralign.com.tn.error.log
sudo tail -n 100 /var/log/nginx/oralign.com.tn.access.log
```

### Redémarrer un service

```bash
dcp restart backend          # redémarre avec la MÊME configuration
dcp up -d backend            # recrée le conteneur : à utiliser après un changement de .env.production
dcp up -d                    # remet tout le stack dans l'état décrit par les fichiers
```

Redémarrer le backend relance `migrate.mjs` (sans effet s'il n'y a rien de nouveau) et remet à zéro les compteurs anti-abus (ils sont en mémoire).

### Changer une variable de `.env.production`

```bash
cd /opt/oralign-app
cp -p .env.production .env.production.bak.$(date +%Y%m%d-%H%M)   # -p garde les droits 600
nano .env.production
chmod 600 .env.production
bash -n .env.production && echo "syntaxe bash OK"       # repère une erreur de syntaxe (guillemet oublié…)
```

Puis appliquer selon le cas :

| Variable changée | Commande |
|---|---|
| Variable du backend (`JWT_*`, `MAIL_*`, `CLICTOPAY_*`, `FRONTEND_URL`, `API_PUBLIC_URL`, `LOG_LEVEL`…) | `dcp up -d backend` — et vérifier qu'elle figure dans le bloc `environment:` de `docker-compose.production.yml`. |
| `NEXT_PUBLIC_*` ou `API_INTERNAL_URL` | Reconstruction : `bash scripts/deploy.sh` (ou `dcp up -d --build frontend`). |
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Fixés à la création de la base : les changer ici ne suffit pas. Il faut aussi changer l'utilisateur dans PostgreSQL (`ALTER USER`). À faire avec prudence. |
| `BACKUP_KEEP_LAST` | Rien : lu par `backup.sh` à son prochain lancement. |

Changer un `JWT_*` déconnecte tout le monde : c'est voulu lors d'une rotation de secret.

### Espace disque

```bash
df -h /                                   # place libre
docker system df                          # images, conteneurs, cache de build
sudo du -sh /var/lib/oralign-app/*        # base, fichiers, sauvegardes
docker builder prune -f                   # vide le cache de build (prochain build plus lent)
docker image prune -f                     # images sans nom
```

Un disque plein arrête les écritures de PostgreSQL et fait échouer les builds. **Jamais** `docker volume prune`, `docker system prune -a --volumes` ou `dcp down -v` sur le serveur sans savoir exactement ce qui sera supprimé (d'autres projets du serveur peuvent avoir des volumes).

### Certificats HTTPS

Les certificats Let's Encrypt durent 90 jours ; un minuteur `certbot` les renouvelle. Le 2026-08-08, les deux certificats ont expiré (le site et l'API sont devenus inaccessibles) : le renouvellement échouait en silence depuis un mois car les certificats avaient été émis en mode `--standalone`. `scripts/renew-ssl.sh` corrige cela.

```bash
sudo certbot certificates            # dates d'expiration
sudo bash scripts/renew-ssl.sh       # renouvelle si besoin, recharge nginx, répare le minuteur, teste le prochain renouvellement, vérifie ce que voient les visiteurs
```

Lancer `renew-ssl.sh` après tout changement de nginx ou de certbot, et si un certificat expire dans moins de 30 jours.

### Le site affiche une erreur 502 ou « Impossible de joindre le serveur »

Ce message du frontend (`oralign-frontend/src/lib/api/error-copy.ts`) apparaît pour **toute** requête restée sans réponse : il ne dit pas où est le problème. Dans l'ordre :

1. **Tout le monde ou une seule personne ?** Ouvrir https://oralign.com.tn et https://api.oralign.com.tn/api/health depuis un téléphone en 4G.
2. **Les conteneurs** : `dcp ps`. Un backend qui redémarre en boucle : `docker logs --tail 100 oralign-backend`. Causes fréquentes : variable manquante (`[config] FRONTEND_URL is required in production`, `CLICTOPAY_API_URL not set` affiché par Compose), secret JWT trop court (`[security] JWT_SECRET ...`), base injoignable, migration en échec.
3. **nginx** : `sudo nginx -t`, `sudo systemctl status nginx`, `sudo tail -n 50 /var/log/nginx/api.oralign.com.tn.error.log`. Les ports doivent écouter : `ss -tlnp | grep -E ':3000|:3001'`.
4. **Le disque** : `df -h /`.
5. **Le certificat** : `echo | openssl s_client -connect api.oralign.com.tn:443 -servername api.oralign.com.tn 2>/dev/null | openssl x509 -noout -enddate`.
6. **CORS** (une adresse précise du site échoue, les autres marchent) : `docker logs oralign-backend 2>&1 | grep "Origin refused by CORS allowlist"` montre l'origine refusée. Corriger `FRONTEND_URL` (et la liste `map` de nginx), puis `dcp up -d backend`.
7. **Pendant ou juste après un déploiement** : un 502 de quelques secondes est normal (étape 6). S'il dure : logs, puis rollback.
8. Relancer : `dcp up -d`. Si le problème vient du dernier déploiement : `bash scripts/rollback.sh`.

### Les e-mails ne partent plus

1. `docker logs --since 2h oralign-backend 2>&1 | grep -iE "mail|smtp|dkim"`. Messages à chercher : `Mail configuration is incomplete`, `SMTP transporter is not configured`, `MAIL_SEND_FAILED`, erreurs d'authentification SMTP (`535`), refus de l'adresse d'expédition (`553`).
2. Vérifier que les variables sont bien arrivées dans le conteneur, **sans afficher le mot de passe** : `docker exec oralign-backend printenv | grep -E '^MAIL_(HOST|PORT|USER|FROM)='`.
3. Côté fournisseur : mot de passe de la boîte changé ou expiré, quota d'envoi, boîte suspendue (se connecter à l'espace Hostinger).
4. Les e-mails partent mais arrivent en spam : c'est un problème d'authentification du domaine (SPF, DKIM, DMARC), pas de code. Regarder l'en-tête d'un message reçu dans Gmail (« Afficher l'original »).
5. Après une correction de `.env.production` : `dcp up -d backend` (pas `restart`).

### Les paiements par carte (ClicToPay) échouent

Le détail métier est dans [13. Factures et paiements](modules/13-factures-paiements.md). Côté exploitation :

1. **Configuration.** `docker exec oralign-backend printenv | grep -E '^CLICTOPAY_(API_URL|RETURN_URL|FAIL_URL|CURRENCY)='` (jamais `USERNAME` ni `PASSWORD`). En production : `https://ipay.clictopay.com/payment/rest` (l'adresse `test.clictopay.com` est celle du bac à sable), retour sur `https://oralign.com.tn/payment/return` et `/payment/fail`, devise 788. Compose refuse de démarrer si une variable `CLICTOPAY_*` obligatoire manque.
2. **Les échanges.** Chaque appel est écrit dans les logs, identifiants retirés : `docker logs --since 1h oralign-backend 2>&1 | grep "ClicToPay"`. On y voit la requête et la réponse brute (`errorCode`, `orderStatus`). `request ended without a definitive response` = ClicToPay injoignable : le statut du paiement est **inconnu**, pas refusé.
3. **Paiement fait, commande pas payée.** Le client a payé puis fermé la page avant le retour. Une tâche de fond (`clictopay-reconciliation.service.ts`) redemande l'état de chaque paiement en cours à ClicToPay : 30 secondes après le démarrage, puis toutes les 5 minutes. Attendre un passage avant d'agir.
4. Une session de paiement ClicToPay vit environ 15 minutes côté Oralign (la limite de ClicToPay est d'environ 20 minutes). Un client qui revient plus tard doit recommencer.
5. Ne jamais marquer un paiement carte comme payé à la main sans l'avoir vu dans l'espace marchand ClicToPay.

## Check-list avant un déploiement

- [ ] La CI est verte sur le commit à déployer (GitHub → *Actions* → *CI*).
- [ ] Les vérifications locales sont passées ([2. Installation et outils](02-installation-et-outils.md#tests)).
- [ ] Je sais ce qui part : sur le serveur, `git fetch origin && git log --oneline HEAD..origin/main`.
- [ ] Nouvelles migrations ? `git diff --stat HEAD origin/main -- oralign-backend/prisma/migrations`. J'ai lu le SQL : pas de `DROP`, de changement de type ou d'`UPDATE` massif imprévu.
- [ ] Nouvelles variables ? `git diff HEAD origin/main -- .env.production.example docker-compose.production.yml`. Je les ai ajoutées à `.env.production`, et elles sont dans le bloc `environment:`.
- [ ] Interrupteurs à décider avant le démarrage ? (exemple : `HT_SWITCH_DISABLED`, `HT_SWITCH_BELLS_DISABLED`, voir [12. Devis, packs et fidélité](modules/12-devis-packs-fidelite.md)).
- [ ] nginx modifié ? `git diff --stat HEAD origin/main -- deploy/nginx` (prévoir `apply-nginx.sh` après).
- [ ] Place disque suffisante : `df -h /` (plusieurs Go libres pour le build).
- [ ] Moment calme (pas en pleine journée de travail des cabinets) ; personne n'est en train de payer.
- [ ] Sauvegarde faite : `bash scripts/backup.sh` a fini sans erreur.

## Check-list après un déploiement

- [ ] `deploy.sh` a fini par « Done » ; j'ai noté le commit déployé et le commit de retour.
- [ ] `dcp ps` : les quatre conteneurs sont `healthy`.
- [ ] `curl -fsS https://api.oralign.com.tn/api/health` répond `"status":"ok"`.
- [ ] https://oralign.com.tn s'ouvre, sur téléphone (375 px) et sur PC.
- [ ] Connexion admin, puis : tableau de bord, une commande, un PDF (devis ou facture).
- [ ] L'écran ou la fonction changé dans cette version marche.
- [ ] Logs du backend sur 10–15 minutes : pas d'erreur nouvelle (`grep -iE "error|warn"`).
- [ ] Si nginx a changé : `sudo bash scripts/apply-nginx.sh` a fini par « OK ».
- [ ] L'autre site du serveur répond toujours : `curl -sI https://viewer.oralign.com.tn | head -1`.
- [ ] Si quelque chose est cassé et ne se corrige pas en quelques minutes : `bash scripts/rollback.sh`.

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Sur le serveur, toujours `--env-file .env.production -f docker-compose.yml -f docker-compose.production.yml -p oralign-app` (ou les scripts). | Sans la surcouche : base vide dans un nouveau volume, ports ouverts sur Internet. | `docker-compose.production.yml`, `scripts/*.sh` |
| Ne jamais modifier un fichier suivi par Git sur le serveur. | `git pull --ff-only` refuserait de déployer. Tout passe par un commit sur `main`. | `scripts/deploy.sh` |
| `.env.production` : droits `600`, jamais dans Git, valeurs compatibles avec bash. | Il contient tous les secrets et il est lu par `source`. | `.gitignore`, `scripts/deploy.sh` |
| Toute variable du backend utilisée en production doit être dans le bloc `environment:` du backend. | `env_file` est vidé en production. | `docker-compose.production.yml` |
| Une sauvegarde avant chaque déploiement qui contient une migration. | Les migrations ne s'annulent pas ; le rollback ne touche que le code. | `scripts/backup.sh`, `scripts/rollback.sh` |
| Ne jamais modifier une migration déjà déployée. | Prisma la considère comme appliquée et ne la relira pas ; un renommage la ferait rejouer et échouer. | `oralign-backend/prisma/migrations/` |
| La configuration nginx se change dans le dépôt, puis `apply-nginx.sh`. Pages d'erreur et configuration partent ensemble. | `nginx -t` ne vérifie pas que les pages d'erreur existent ; sans elles un 502 devient une erreur nue. | `scripts/apply-nginx.sh` |
| La liste `map $http_origin` de nginx suit `FRONTEND_URL` / `CORS_ORIGINS`. | Sinon les erreurs de l'API pendant un redémarrage redeviennent des « erreurs réseau ». | `deploy/nginx/api.oralign.com.tn.conf`, `oralign-backend/src/common/config/cors.ts` |
| Un nouvel en-tête HTTP envoyé par le frontend doit être ajouté à `Access-Control-Allow-Headers` du bloc `OPTIONS` de nginx. | nginx répond seul aux pré-vérifications ; aujourd'hui il autorise `Content-Type`, `Authorization`, `Accept-Language`, `X-Requested-With`, `Idempotency-Key`. | `deploy/nginx/api.oralign.com.tn.conf` |
| Ne pas toucher à `viewer.oralign.com.tn`. | Autre application sur le même nginx. | `scripts/setup-vps.sh` |
| Ne pas lancer les seeds en production sans le vouloir. | Le seed des packs désactive les anciens packs et archive des prix. | `oralign-backend/prisma/seeds/` |
| Jamais d'adresse IP, de mot de passe, de clé ou de contenu de `.env.production` dans un chat, une capture d'écran ou un commit. | Sécurité. | — |

## Modifier ce module : recettes pas à pas

### Je veux déployer la dernière version de `main`

Suivre [Déployer, pas à pas](#déployer-pas-à-pas), avec les deux check-lists.

### Je veux changer la configuration nginx

1. Sur le PC : modifier `deploy/nginx/oralign.com.tn.conf` ou `deploy/nginx/api.oralign.com.tn.conf` (fin de ligne LF). Si vous ajoutez un `add_header` dans un bloc `location`, redéclarez-y **tous** les en-têtes de sécurité : nginx n'hérite plus de ceux du niveau `server` dès qu'un bloc en déclare un.
2. Commit, push sur `main`.
3. Sur le serveur : `bash scripts/deploy.sh` (ou au minimum `git pull --ff-only origin main`).
4. Copie de secours puis application :

   ```bash
   sudo cp -a /etc/nginx/sites-available /root/nginx-sites-available.bak-$(date +%Y%m%d%H%M)
   sudo bash scripts/apply-nginx.sh
   ```

5. Si `nginx -t` échoue, le script s'arrête **avant** de recharger : nginx tourne encore avec l'ancienne configuration, mais les fichiers cassés sont déjà dans `/etc/nginx/sites-available`. Corriger tout de suite (ou remettre la copie de secours) : au prochain rechargement ou redémarrage du serveur, nginx ne démarrerait pas.
6. Vérifier : `curl -sI https://oralign.com.tn | grep -i permissions-policy` et https://api.oralign.com.tn/api/health.

### Je veux changer une variable de production

Voir [Changer une variable de .env.production](#changer-une-variable-de-envproduction). Si c'est une variable nouvelle pour le backend : l'ajouter d'abord au bloc `environment:` de `docker-compose.production.yml` (commit + déploiement), sinon elle sera ignorée.

### Je veux autoriser une nouvelle adresse de site à appeler l'API

1. Ajouter la variable `CORS_ORIGINS` au bloc `environment:` du backend dans `docker-compose.production.yml` (`CORS_ORIGINS: ${CORS_ORIGINS:-}`) : elle n'y est pas au commit 53647c3.
2. Ajouter l'origine à la `map $http_origin` de `deploy/nginx/api.oralign.com.tn.conf`.
3. Commit, push, déploiement, `sudo bash scripts/apply-nginx.sh`.
4. Dans `.env.production` : `CORS_ORIGINS=https://nouvelle-adresse` (plusieurs adresses séparées par des virgules), puis `dcp up -d backend`.

### Je veux créer le premier compte administrateur en production

```bash
cd /opt/oralign-app
read -rp "E-mail admin : " ADMIN_EMAIL; read -rsp "Mot de passe : " ADMIN_PW; echo
docker exec -e SUPER_ADMIN_EMAIL="$ADMIN_EMAIL" -e SUPER_ADMIN_PASSWORD="$ADMIN_PW" \
  oralign-backend node dist/src/scripts/create-super-admin
unset ADMIN_PW
```

Attention : si l'e-mail existe déjà, le script **remplace** le mot de passe du compte et lui donne le rôle `super_admin`.

### Je veux réparer le déploiement automatique par GitHub

1. Suivre `docs/ci-cd.md`, *One-time setup in GitHub* : environnement `production` avec vous comme approbateur ; nouvelle clé `ed25519` sans phrase de passe ; clé publique dans `~/.ssh/authorized_keys` de l'utilisateur qui possède `/opt/oralign-app` ; secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY` (le fichier entier, lignes `BEGIN`/`END` comprises), `VPS_PORT` si le port n'est pas 22.
2. Lancer *Actions → Deploy to production → Run workflow* avec un commit déjà déployé (rien ne changera), et lire l'étape *Check the deploy secrets* puis l'étape SSH.
3. Tant que ce n'est pas vert, continuer à déployer à la main.

### Je veux préparer un nouveau serveur

1. Installer Docker (avec le plugin Compose), nginx, certbot et son plugin nginx (`python3-certbot-nginx`), git.
2. Cloner le dépôt dans `/opt/oralign-app`.
3. `sudo bash scripts/setup-vps.sh` : crée `/var/lib/oralign-app/{postgres,uploads,backups}` avec les bons propriétaires (70 pour PostgreSQL, 1001 pour le backend), ouvre 22/80/443 dans `ufw`, copie `.env.production.example` en `.env.production` (droits `600`).
4. Remplir `.env.production` (secrets générés avec `openssl rand -base64 48`).
5. Installer nginx avec `sudo bash scripts/apply-nginx.sh` plutôt qu'avec les commandes affichées par `setup-vps.sh` (elles copient `oralign.com.tn.conf` mais créent un lien vers `oralign.com.tn`, qui n'existe pas). Pour le tout premier passage, les certificats n'existent pas encore : À vérifier, il faudra peut-être émettre les certificats (`certbot --nginx -d oralign.com.tn -d www.oralign.com.tn` puis `-d api.oralign.com.tn`) avec une configuration HTTP seule d'abord.
6. Pointer le DNS chez TopNet (`deploy/dns/oralign.com.tn.md`).
7. `bash scripts/deploy.sh`, puis créer le `super_admin`, puis restaurer une sauvegarde si l'on migre depuis un ancien serveur.

## Demander à une IA

```text
Contexte : Oralign tourne en production sur un seul VPS Linux. nginx est installé sur le serveur
(pas dans Docker) et proxifie oralign.com.tn -> 127.0.0.1:3001 (Next.js) et
api.oralign.com.tn -> 127.0.0.1:3000 (NestJS). PostgreSQL 17 et Redis 7 tournent dans Docker
sans port publié. Code dans /opt/oralign-app, données dans /var/lib/oralign-app.
Je joins le chapitre « 6. Déploiement et production » du manuel, et les fichiers :
docker-compose.yml, docker-compose.production.yml, scripts/deploy.sh <et selon le cas :
deploy/nginx/api.oralign.com.tn.conf, scripts/backup.sh, scripts/rollback.sh>.

Règles à respecter dans ta réponse :
- toujours passer par `docker compose --env-file .env.production -f docker-compose.yml
  -f docker-compose.production.yml -p oralign-app` ou par les scripts du dossier scripts/ ;
- ne jamais proposer `down -v`, `volume prune` ou `system prune --volumes` ;
- ne jamais modifier un fichier suivi par Git sur le serveur ; toute correction passe par un commit sur main ;
- une variable du backend n'arrive au conteneur que si elle est dans le bloc environment:
  de docker-compose.production.yml ;
- les migrations Prisma ne s'annulent pas : avant toute action risquée, faire `bash scripts/backup.sh` ;
- ne pas toucher à viewer.oralign.com.tn ;
- je ne te donnerai ni adresse IP, ni mot de passe, ni contenu de .env.production.

Symptôme : <ce que voient les utilisateurs, depuis quand, après quel déploiement>.
Ce que j'ai déjà regardé : <sortie de `dcp ps`, des 100 dernières lignes de `docker logs oralign-backend`
et de /var/log/nginx/api.oralign.com.tn.error.log, relues pour retirer tout secret>.
Donne-moi la cause la plus probable, puis des commandes à lancer une par une, en me disant
lesquelles changent quelque chose et comment revenir en arrière.
```

## Pièges connus

- **Croire qu'un push a mis le site à jour.** Un push sur `main` ne déploie rien. Après un push, il faut lancer `deploy.sh` sur le serveur, puis vérifier.
- **Variable ignorée en production.** Elle est dans `.env.production` mais pas dans le bloc `environment:` de `docker-compose.production.yml`. Exemples au commit 53647c3 : `CORS_ORIGINS`, `CLICTOPAY_SESSION_TTL_MS`, `CLICTOPAY_RECONCILE_INTERVAL_MS`, `PRODUCTION_ADMIN_DIGEST_MINUTES`, `ALLOW_MOCK_PAYMENTS`.
- **`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` n'arrive pas dans l'image du frontend** : elle n'est ni un `ARG` du Dockerfile ni un `build.args` des fichiers compose. La balise de vérification Google n'est donc pas publiée par le build Docker ; la vérification tient par les fichiers HTML de `oralign-frontend/public/` et l'enregistrement DNS (`deploy/dns/oralign.com.tn.md`).
- **`restart` après un changement de variable.** Il garde l'ancien environnement : utiliser `dcp up -d <service>`.
- **Une valeur de `.env.production` avec espace ou `$`** casse `deploy.sh` (lu par bash). Guillemets simples, ou base64 pour les clés.
- **Rollback sans corriger `main`.** Le déploiement suivant remet le même commit.
- **Migration destructive et rollback.** Le rollback ne restaure pas la base. Seule la sauvegarde d'avant le déploiement le peut.
- **Fichiers nginx modifiés dans le dépôt mais pas appliqués.** C'est arrivé : l'ancien en-tête `Permissions-Policy: geolocation=()` est resté des semaines en production et bloquait la géolocalisation. Toujours `sudo bash scripts/apply-nginx.sh` après un changement de `deploy/nginx/`.
- **`apply-nginx.sh` qui échoue à `nginx -t`** laisse des fichiers cassés dans `/etc/nginx/sites-available` : corriger tout de suite.
- **`www.` refusé.** Avant la redirection, `www.oralign.com.tn` donnait « Impossible de joindre le serveur » à cause de CORS. Garder la redirection 301 et la règle www / sans www de `cors.ts`.
- **Erreurs pendant le déploiement vues comme des pannes réseau.** Corrigé par les réponses JSON de nginx avec en-têtes CORS ; ne pas les retirer de `api.oralign.com.tn.conf`.
- **Certificats expirés** (2026-08-08). Le renouvellement automatique peut échouer en silence : `sudo certbot certificates` de temps en temps, et `renew-ssl.sh`.
- **Mauvais nom de conteneur dans les vieilles docs** (`oralign-app-postgres-1`, `oralign-app-backend-1`). Les vrais noms sont fixes : `oralign-postgres`, `oralign-backend`, `oralign-frontend`, `oralign-redis`.
- **Prisma Studio par tunnel SSH vers le port 5432** (`DEPLOYMENT.md` §5.3) ne peut pas marcher : PostgreSQL n'a aucun port sur le serveur. Pour lire la base : `docker exec -it oralign-postgres psql -U <DB_USER> -d <DB_NAME>`, avec prudence.
- **Commentaires trompeurs** : `.env.production.example` dit que PostgreSQL écoute sur `127.0.0.1:5432` (il n'écoute sur aucun port du serveur) ; `docker-compose.production.yml` parle d'un `db push --accept-data-loss` dans le Dockerfile (ce n'est plus le cas).
- **Les sauvegardes prennent de la place** (14 copies complètes des fichiers envoyés) et restent sur le même serveur.
- **Le build sur le serveur a besoin d'Internet** (Docker Hub, npm, GitHub). Une panne d'un de ces services bloque le déploiement, pas le site en place.
- **Un test Jest rouge bloque le déploiement** (il tourne dans la construction de l'image du backend). C'est voulu : corriger le test ou le code sur `main`.

## Les anciens documents : à jour ou pas ?

Vérifiés le 2026-12-17 sur le commit 53647c3, en contrôlant quelques affirmations de chacun :

| Document | État | Ce qui a été contrôlé |
|---|---|---|
| `docs/ci-cd.md` | **À jour** | Correspond aux workflows `ci.yml`, `deploy.yml`, `rollback.yml`, `codeql.yml`, `dependabot.yml`. Dans sa commande de restauration, `$DB_USER` et `$DB_NAME` doivent d'abord être chargés (`set -a; source .env.production; set +a`). Les réglages GitHub qu'il décrit ne sont peut-être pas faits (À vérifier). |
| `DEPLOYMENT.md` | **En partie à jour** | Utiles et justes : §3 (préparation du serveur), §5.4 (SSL avec `renew-ssl.sh`), §5.8 (modifier `.env.production`), §5.9 (délivrabilité des e-mails, configuration Hostinger). Faux : §2 et §4 disent que `deploy.yml` déploie à chaque push (il est manuel) ; §5.3 tunnel SSH vers le port 5432 (aucun port) ; §5.5 restauration avec `oralign-app-postgres-1` (nom faux) ; §6 `oralign-app-backend-1` (nom faux) ; §7 annonce `client_max_body_size 256m` (c'est `1024m`) et PostgreSQL/Redis « liés à 127.0.0.1 » (ils n'ont aucun port). La tâche « faire tourner les identifiants SMTP commités dans `.env.docker` » de §7 : ce fichier n'apparaît pas dans l'historique Git accessible (À vérifier). |
| `README_DOCKER.md` | **Plutôt à jour** (2026-09-21) | Juste : lanceur `docker.ps1` / `docker.sh`, création de `.env` depuis `.env.docker.example`, Swagger sur `/docs`, Redis non publié. Faux ou inutile : `docker compose exec backend npx prisma studio` (aucun port publié pour Studio : utiliser le profil `tools`), `migrate` (déjà fait au démarrage), mots de passe d'exemple anciens. |
| `DOCKER_CHECKLIST.md` | **Obsolète** (2026-05-10) | `cp .env.docker .env` (fichier disparu), Swagger sur `/api/docs` (c'est `/docs`), `docker.ps1 seed` (ne seed rien). |
| `DOCKER_INDEX.md` | **Obsolète** (2026-05-10) | Mêmes erreurs, plus Redis sur `localhost:6379` (non publié). |
| `DOCKER_SETUP.md` | **Obsolète** (2026-05-10) | Mêmes erreurs, commandes `docker-compose` (ancienne version), `prisma db seed`. |
| `QUICK_DOCKER_GUIDE.md` | **Obsolète** (2026-05-10) | Anciens mots de passe par défaut, Redis 6379, `/api/docs`. |
| `SETUP_COMPLETE.md` | **Obsolète** (2026-05-10) | Photo de mai 2026 : `cp .env.docker`, `/api/docs`, anciens mots de passe. |

Pour l'installation locale, se fier à [2. Installation et outils](02-installation-et-outils.md) ; pour la production, à ce chapitre et à `docs/ci-cd.md`.

## Tests

Il n'y a pas de test automatique de la production en dehors du « smoke test » (test de fumée : le site et l'API répondent-ils ?) du workflow de déploiement. À faire à la main après chaque déploiement :

```bash
curl -fsS https://api.oralign.com.tn/api/health; echo     # {"status":"ok",...}
curl -sI https://oralign.com.tn | head -1                  # HTTP/2 200
curl -sI https://www.oralign.com.tn | grep -iE "^(HTTP|location)"   # 301 vers https://oralign.com.tn
curl -sI https://oralign.com.tn | grep -i permissions-policy        # geolocation=(self)
```

Puis le parcours de la [check-list après un déploiement](#check-list-après-un-déploiement). Les vérifications du code (TypeScript, ESLint, tests Jest et `node --test`) se font avant, sur le PC et dans la CI : voir [2. Installation et outils](02-installation-et-outils.md#tests).
