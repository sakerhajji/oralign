# 2. Installation et outils

> **B tounsi :** Houni tal9a kifech t7adher PC Windows bech tkhaddem 3la Oralign : chnowa tinstalli, kifech tlanci el application kemla b Docker, w kifech ta3mel les vérifications (TypeScript, lint, tests) 9bal ma tpushi. Ken Docker Desktop yatla3lek erreur, ma tenzelch 3la « Reset to factory defaults » : chouf el recette louta.

## En bref

- En local, tout tourne dans **Docker** : PostgreSQL 17 (la base de données), Redis 7 (un cache en mémoire), le **backend** NestJS (l'API, port 3000) et le **frontend** Next.js (le site et l'application, port 3001). Le fichier qui décrit ce « stack » (l'ensemble des conteneurs) est `docker-compose.yml`.
- Le lanceur `docker.ps1` (PowerShell) ou `docker.sh` (Git Bash) crée le fichier `.env` au premier lancement, construit les images et attend que les quatre conteneurs soient « healthy » (en bonne santé).
- Au démarrage, le backend applique tout seul les **migrations** de la base (les fichiers SQL qui créent et modifient les tables) avec `oralign-backend/scripts/migrate.mjs`.
- Pour vérifier le code (TypeScript, ESLint, tests), on n'installe **pas** `node_modules` sur Windows : on lance les outils dans un conteneur `node:22-alpine` qui garde ses `node_modules` dans un **volume Docker nommé**. C'est la même version de Node que la CI, et l'antivirus Windows ne peut pas y supprimer de fichiers.
- Prisma (l'outil qui gère le schéma de la base) se lance aussi dans un conteneur, pour la même raison.
- Qui est concerné : le développeur / mainteneur. Aucun rôle de l'application n'intervient ici, sauf le premier compte `super_admin`, créé par un script.

## Les adresses en local

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Site vitrine et application | http://127.0.0.1:3001 | PUBLIC | Le site public ; les pages privées sont sous `/dashboard`. |
| Connexion | http://127.0.0.1:3001/login | tous | Se connecter (par exemple avec le `super_admin` créé plus bas). |
| Tableau de bord | http://127.0.0.1:3001/dashboard | connectés | L'application (commandes, devis, paiements…). |
| API | http://127.0.0.1:3000/api | — | Toutes les routes du backend commencent par `/api`. |
| Santé de l'API | http://127.0.0.1:3000/api/health | — | Doit répondre `{"status":"ok",...}`. |
| Swagger (doc de l'API) | http://127.0.0.1:3000/docs | — | Liste des routes. Actif seulement si `ENABLE_SWAGGER=true` (c'est le cas du modèle local). Attention : `/docs`, pas `/api/docs`. |
| Prisma Studio | http://127.0.0.1:5555 | — | Voir et modifier les tables (profil `tools`, voir plus bas). |

On écrit `127.0.0.1` plutôt que `localhost` : sous Windows, `localhost` peut bloquer (voir [Pièges Windows](#pièges-windows)).

## Où est le code

Ce chapitre parle surtout des fichiers d'outillage, à la racine du dépôt.

| Fichier / dossier | Rôle |
|---|---|
| `docker-compose.yml` | Le stack local : `postgres`, `redis`, `backend`, `frontend`, plus `prisma-studio` (profil `tools`). Nom du projet Docker : `oralign-app`. |
| `docker-compose.dev.yml` | Ancien « override » de développement (débogueur, rechargement). Il ne marche plus avec les Dockerfiles actuels : ne pas l'utiliser (voir Pièges). |
| `docker-compose.production.yml` | Surcouche de production, posée par-dessus `docker-compose.yml` (voir [6. Déploiement](06-deploiement.md)). |
| `docker.ps1` / `docker.sh` | Lanceurs : `start`, `rebuild`, `down`, `logs`, `shell`, `ps`, `reset`… |
| `.env.docker.example` | Modèle du fichier `.env` racine utilisé par Docker en local. |
| `oralign-backend/.env.example` | Modèle pour lancer le backend **hors** Docker (rare). |
| `oralign-frontend/.env.example` | Modèle de `oralign-frontend/.env.local`, pour lancer le frontend hors Docker. |
| `oralign-backend/Dockerfile` | Image du backend. La construction lance les tests Jest ; au démarrage : migrations puis serveur. |
| `oralign-frontend/Dockerfile` | Image du frontend (`next build` en mode `standalone`). |
| `oralign-backend/scripts/migrate.mjs` | Applique les migrations au démarrage (`prisma migrate deploy`). |
| `oralign-backend/prisma.config.ts` | Configuration de Prisma 7 (chemin du schéma, des migrations, `DATABASE_URL`). |
| `oralign-backend/src/common/config/env.ts` | Le seul endroit qui lit les variables d'environnement du backend, avec leurs valeurs par défaut. |
| `oralign-backend/src/common/config/required-secret.ts` | Règles des secrets JWT (longueur, valeurs interdites). |
| `oralign-backend/src/scripts/create-super-admin.ts` | Crée ou met à jour le compte `super_admin`. |
| `oralign-backend/src/scripts/create-demo-technician.ts` | Crée un compte `technician` de démonstration. |
| `oralign-backend/prisma/seeds/run-seeds.ts` | Données de départ : catalogue des packs 2026 + programme de fidélité. |
| `oralign-frontend/scripts/run-next.mjs` | Lance `next dev` / `next start` sur le port lu dans l'environnement (3001 par défaut). |
| `scripts/init.sql` | Exécuté une seule fois, à la création de la base : extension `uuid-ossp`. |
| `scripts/ci/lint-changed.sh` | Lint « à cliquet » du backend en CI : seuls les fichiers modifiés doivent être propres. |
| `scripts/test-*.sh` | Tests d'intégration en `bash` + `curl` contre un stack qui tourne (voir le chapitre de chaque module). |
| `.gitattributes` | Règles de fins de ligne (LF obligatoire pour `*.sh`, `Dockerfile`, `*.yml`, `*.conf`). |
| `.github/workflows/ci.yml` | La CI GitHub (ce qu'elle vérifie est rappelé plus bas). |

## Les données

En local, les données vivent dans des **volumes Docker** (des disques virtuels gérés par Docker) :

| Volume | Contenu | Remarque |
|---|---|---|
| `oralign-app_postgres_data` | La base PostgreSQL | Supprimé par `.\docker.ps1 reset` et `docker compose down -v`. |
| `oralign-app_uploads_data` | Les fichiers envoyés (photos, scans, PDF…) monté sur `/app/uploads` du backend | Idem. |
| `oralign-app_redis_data` | Le cache Redis | Sans importance : il se reconstruit. |
| `oralign-fe-nm`, `oralign-be-nm` | Les `node_modules` des conteneurs de vérification (noms choisis dans ce chapitre) | Vous pouvez les supprimer et les recréer avec `npm ci`. |

Le schéma de la base, les modèles et les migrations sont expliqués dans [3. Base de données](03-base-de-donnees.md).

## Comment ça marche : du PC vide à l'application qui tourne

```mermaid
flowchart LR
    B["Navigateur<br/>127.0.0.1:3001"] --> FE["frontend<br/>Next.js :3001"]
    B -->|"appels API<br/>127.0.0.1:3000/api"| BE["backend<br/>NestJS :3000"]
    FE -->|"rendu côté serveur, /uploads"| BE
    BE --> PG[("PostgreSQL 17<br/>:5432")]
    BE --> RD[("Redis 7<br/>réseau interne")]
    BE --> UP["volume uploads"]
```

Le navigateur appelle l'API **directement** (l'adresse `NEXT_PUBLIC_API_URL` est écrite dans le JavaScript au moment du build). Le frontend appelle aussi le backend depuis son propre serveur (pages rendues côté serveur, proxy `/uploads`) par le nom interne `http://backend:3000/api` (`API_INTERNAL_URL`).

### Ce qu'il faut installer sur le PC

| Outil | Pourquoi | À savoir |
|---|---|---|
| **Docker Desktop** (moteur WSL 2) | Fait tourner tout le projet et les vérifications. | Installer WSL d'abord si Windows le demande (`wsl --install`). Mettre les données de Docker sur **D:** (voir juste après). |
| **Git for Windows** | Git + **Git Bash** (un terminal bash sous Windows). | À l'installation, garder l'option « Checkout Windows-style, commit Unix-style ». Sur le poste actuel, `git config core.autocrlf` vaut `true`. |
| **Node.js 22 LTS** | Petits scripts locaux seulement. | Pas utile pour les vérifications (elles tournent dans un conteneur). Le Node du poste actuel est en 22.14 : trop ancien pour `node --test` sur des fichiers `.ts` (il faut 22.18 ou plus), d'où le conteneur. |
| **Un éditeur** (VS Code par exemple) | Écrire le code. | Il doit garder la fin de ligne de chaque fichier (indicateur `CRLF` / `LF` en bas à droite dans VS Code). |
| **PowerShell 7** (`pwsh`) | Conseillé. | Les commandes de ce chapitre marchent aussi dans Windows PowerShell 5.1 ; Git Bash marche partout. |

**Données Docker sur D:.** Le disque de données de Docker grossit vite (environ 58 Go sur le poste actuel). Sur le poste actuel il est rangé dans `D:\DockerWSL` : `D:\DockerWSL\main` (la machine WSL de Docker) et `D:\DockerWSL\disk\docker_data.vhdx` (images et volumes). Le réglage qui pointe vers ce dossier est `CustomWslDistroDir` = `D:\DockerWSL` dans `%APPDATA%\Docker\settings-store.json`. Sur un nouveau PC, le plus simple est d'utiliser *Settings → Resources → Advanced → Disk image location* de Docker Desktop avant de construire quoi que ce soit (À vérifier : l'emplacement exact du réglage dépend de la version de Docker Desktop).

### Récupérer le code

```bash
# Git Bash
cd ~/Desktop
git clone <adresse-du-dépôt-GitHub> oraling
cd oraling
git config core.autocrlf      # doit afficher : true
```

### Les fichiers d'environnement

Aucun de ces fichiers n'est dans Git (`.gitignore` les exclut). On les crée à partir des modèles `*.example`. **Ne jamais committer un `.env`.**

| Fichier | Qui le lit | Quand le créer |
|---|---|---|
| `.env` (racine) | `docker compose` : valeurs du stack local. Le backend local reçoit **tout** ce fichier (`env_file: .env`). | Créé automatiquement par `docker.ps1` / `docker.sh` à partir de `.env.docker.example`. |
| `oralign-frontend/.env.local` | `npm run dev` sur Windows (frontend hors Docker). | Seulement si vous voulez le rechargement à chaud (voir Recettes). |
| `oralign-backend/.env` | Le backend lancé hors Docker, et Prisma lancé dans le dossier backend. | Rarement utile. Attention : le modèle met `FRONTEND_URL` sur le port 5173, c'est faux, le frontend est sur 3001. |
| `.env.production` | Le serveur de production. | Sur le VPS seulement (voir [6. Déploiement](06-deploiement.md)). |

Les variables du `.env` racine (modèle `.env.docker.example`) :

| Variable | Sens |
|---|---|
| `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Compte et nom de la base PostgreSQL. Ils sont appliqués **à la création du volume** : les changer ensuite ne change pas une base existante. |
| `REDIS_PASSWORD` | Mot de passe de Redis. |
| `NODE_ENV` | `production` dans le modèle local : le backend se comporte comme en production (secrets contrôlés, pas d'indices d'e-mail dans les logs). |
| `HTTP_PORT` | Port du backend dans son conteneur (3000). |
| `LOG_LEVEL` | Niveau de détail des logs. |
| `ENABLE_SWAGGER` | `true` = la page `/docs` existe. |
| `JWT_SECRET`, `JWT_REFRESH_SECRET`, `JWT_RESET_SECRET` | Clés qui signent les jetons de connexion, de renouvellement et de réinitialisation du mot de passe. Avec `NODE_ENV=production`, chacune doit faire au moins 32 caractères et ne pas commencer par un mot comme `secret`, `test`, `dev`, `changeme`… sinon le backend refuse de démarrer (`required-secret.ts`). |
| `JWT_EXPIRATION`, `JWT_REFRESH_EXPIRATION` | Durées de vie en secondes (900 = 15 min, 604800 = 7 jours). |
| `FRONTEND_URL` | Adresse du frontend : liens dans les e-mails et liste CORS (les origines autorisées à appeler l'API). |
| `NEXT_PUBLIC_API_URL` | Adresse de l'API vue par le **navigateur**. Écrite dans le JavaScript au build : la changer demande de reconstruire le frontend. |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL` | Nom et adresse publique du site (build aussi). |
| `CLICTOPAY_API_URL`, `CLICTOPAY_USERNAME`, `CLICTOPAY_PASSWORD`, `CLICTOPAY_CURRENCY`, `CLICTOPAY_RETURN_URL`, `CLICTOPAY_FAIL_URL`, `CLICTOPAY_TIMEOUT_MS` | Paiement par carte ClicToPay (environnement de **test** en local). `CLICTOPAY_CURRENCY` 788 = dinar tunisien. Les identifiants ne vont jamais dans Git. |
| `PRODUCTION_NOTICE_DELAY_MINUTES` | Délai avant qu'un avis de livraison du labo parte vers le praticien. |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM` | Serveur SMTP. Vides = e-mails désactivés (le backend écrit `[MAIL DISABLED]` dans ses logs au lieu d'envoyer). |

Le backend lit aussi des variables **optionnelles**, toutes listées avec leur valeur par défaut dans `oralign-backend/src/common/config/env.ts` : `API_PUBLIC_URL`, `CORS_ORIGINS`, `MAIL_FROM_NAME`, `MAIL_REPLY_TO`, `MAIL_LOGO_URL`, `MAIL_EHLO_NAME`, `MAIL_DKIM_DOMAIN`, `MAIL_DKIM_SELECTOR`, `MAIL_DKIM_PRIVATE_KEY`, `CLICTOPAY_SESSION_TTL_MS`, `CLICTOPAY_RECONCILE_INTERVAL_MS`, `PRODUCTION_ADMIN_DIGEST_MINUTES`, `ALLOW_MOCK_PAYMENTS`, `MOCK_PAYMENT_CONTROLLABLE`, `ORALIGN_ARABIC_FONT_PATH`. Les variables `HT_SWITCH_*` sont lues par `oralign-backend/src/quotations/services/ht-switch-followup.service.ts`. Côté frontend, `API_INTERNAL_URL` (adresse interne de l'API) et `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` sont optionnelles.

`oralign-frontend/.env.local` (seulement pour `npm run dev`) contient : `NEXT_PUBLIC_API_URL` (écrire `http://127.0.0.1:3000/api`), `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` (laisser vide) et `PORT` (3001).

### Démarrer l'application en local

Docker Desktop doit être lancé. Depuis la racine du dépôt :

```powershell
# PowerShell
.\docker.ps1            # = .\docker.ps1 start
```

```bash
# Git Bash
bash docker.sh
```

Ce que fait `start` :

1. crée `.env` depuis `.env.docker.example` s'il n'existe pas (un `.env` existant n'est jamais écrasé) ;
2. vérifie que Docker répond ;
3. lance `docker compose up --build --detach --remove-orphans --wait --wait-timeout 240` : construit les images qui ont changé, démarre `postgres` → `redis` → `backend` (quand la base est prête) → `frontend` (quand le backend est « healthy »), et attend au plus 240 secondes ;
4. affiche l'état des conteneurs et les adresses.

La **première** construction est longue (téléchargement des images de base, `npm ci`, tests Jest du backend, `next build`) : comptez plusieurs minutes. Les suivantes réutilisent le cache.

Autres commandes utiles du lanceur : `.\docker.ps1 rebuild` (libère les ports, arrête, reconstruit avec `--pull`, redémarre), `.\docker.ps1 down` (arrête, garde les données), `.\docker.ps1 logs backend`, `.\docker.ps1 shell backend`, `.\docker.ps1 ps`. Les commandes `migrate` et `seed` du lanceur ne servent à rien (voir Pièges).

Sans le lanceur, en direct :

```bash
docker compose up -d --build              # tout
docker compose up -d --build backend      # reconstruire et relancer un seul service
docker compose ps                         # état
docker logs -f --tail 200 oralign-backend # logs d'un conteneur
docker compose down                       # arrêter (les volumes restent)
```

Les noms des conteneurs sont fixes : `oralign-postgres`, `oralign-redis`, `oralign-backend`, `oralign-frontend`. Conséquence : on ne peut pas lancer deux copies de ce stack en même temps avec le même fichier.

### Premier démarrage : base, premier compte, données de départ

1. **La base.** Rien à faire : au démarrage, le backend lance `node ./scripts/migrate.mjs`, qui applique toutes les migrations de `oralign-backend/prisma/migrations/` (78 dossiers au commit 53647c3). Pour le voir : `docker logs oralign-backend | head -50`.
2. **Le premier compte administrateur** (rôle `super_admin`). Le script est déjà compilé dans l'image. Donnez votre e-mail et un mot de passe solide ; sans ces deux variables, le script prend des valeurs par défaut écrites dans le code : ne jamais compter dessus.

   ```bash
   # Git Bash : le mot de passe n'apparaît pas à l'écran ni dans l'historique
   read -rp "E-mail admin : " ADMIN_EMAIL; read -rsp "Mot de passe : " ADMIN_PW; echo
   docker exec -e SUPER_ADMIN_EMAIL="$ADMIN_EMAIL" -e SUPER_ADMIN_PASSWORD="$ADMIN_PW" \
     oralign-backend node dist/src/scripts/create-super-admin
   unset ADMIN_PW
   ```

   ```powershell
   # PowerShell (remplacer les deux REMPLACER entre guillemets)
   docker exec -e "SUPER_ADMIN_EMAIL=REMPLACER" -e "SUPER_ADMIN_PASSWORD=REMPLACER" oralign-backend node dist/src/scripts/create-super-admin
   ```

   Le script est un « upsert » : si le compte existe déjà, il **remplace** son mot de passe et remet son rôle à `super_admin`. Il remplit aussi téléphone et pays pour que l'écran d'accueil (onboarding) ne s'ouvre pas.
3. **Les données de départ** (catalogue des packs 2026 et paliers de fidélité). Utile sur une base vide :

   ```bash
   docker exec oralign-backend node dist/prisma/seeds/run-seeds.js
   ```

   Le seed des packs **désactive** les anciens packs (LITE, ESSENTIAL, SMART, PRO, PRO+) et archive un prix qui a changé : ne pas le lancer en production sans le vouloir (détails dans [12. Devis, packs et fidélité](modules/12-devis-packs-fidelite.md)).
4. **Optionnel : un compte technicien de démonstration.**

   ```bash
   docker exec -e "DEMO_TECHNICIAN_EMAIL=REMPLACER" -e "DEMO_TECHNICIAN_PASSWORD=REMPLACER" \
     oralign-backend node dist/src/scripts/create-demo-technician
   ```

5. **Ouvrir l'application** : http://127.0.0.1:3001/login.

**E-mails en local.** Avec `MAIL_*` vides, aucun e-mail ne part, et comme le modèle local met `NODE_ENV=production`, le code de vérification n'est pas écrit dans les logs. Pour tester une inscription de dentiste, soit mettre dans `.env` les accès SMTP d'une boîte de test puis `docker compose up -d backend`, soit valider le compte à la main dans la base locale (voir Recettes).

### Les ports

| Port (sur le PC) | Service | Remarque |
|---|---|---|
| 3001 | frontend | `127.0.0.1:3001` |
| 3000 | backend | `/api`, `/api/health`, `/docs`, `/uploads`, `/socket.io` |
| 5432 | PostgreSQL | Publié en local pour `psql` et les outils. Jamais en production. |
| 6379 | Redis | **Pas** publié : Redis n'est joignable que depuis le réseau Docker `oralign-app_oralign-network`. |
| 5555 | Prisma Studio | Seulement avec `docker compose --profile tools up -d prisma-studio`. |
| 9229, 9230 | débogueurs | Seulement dans `docker-compose.dev.yml`, qui ne marche plus. |

Ouvrir la base en ligne de commande :

```bash
docker exec -it oralign-postgres psql -U oralign -d oralign_db
```

### Tests et vérifications (sans `node_modules` sur Windows)

Le principe : le dossier du code est **monté** dans un conteneur `node:22-alpine` (le conteneur voit vos fichiers en direct), et `node_modules` vit dans un **volume nommé** (`oralign-fe-nm` pour le frontend, `oralign-be-nm` pour le backend) qui survit d'une commande à l'autre. Le conteneur est supprimé après chaque commande (`--rm`).

En Git Bash, `MSYS_NO_PATHCONV=1` empêche Git Bash de transformer `/app` en chemin Windows (`C:/Program Files/Git/app`). `pwd -W` donne le dossier courant au format `C:/...` que Docker Desktop comprend. Toutes les commandes se lancent **depuis la racine du dépôt**.

**1. Remplir les volumes une première fois** (et de nouveau après chaque changement de `package-lock.json`, par exemple après un `git pull`) :

```bash
# Git Bash — frontend
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npm ci'

# Git Bash — backend (npm ci + génération du client Prisma ; l'URL de base est factice, generate n'a pas besoin de base)
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npm ci --legacy-peer-deps && DATABASE_URL=postgresql://u:p@localhost:5432/db node node_modules/prisma/build/index.js generate'
```

```powershell
# PowerShell — frontend
docker run --rm -v "${PWD}\oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npm ci'

# PowerShell — backend
docker run --rm -v "${PWD}\oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npm ci --legacy-peer-deps && DATABASE_URL=postgresql://u:p@localhost:5432/db node node_modules/prisma/build/index.js generate'
```

`npm ci` télécharge les paquets (il faut Internet) ; le backend télécharge aussi un binaire `ffmpeg-static` depuis GitHub.

**2. Frontend : les trois vérifications de la CI.**

```bash
# Git Bash
# TypeScript
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx tsc --noEmit -p .'
# ESLint sur tout le frontend (comme la CI : aucune erreur tolérée)
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx eslint'
# ESLint sur un seul fichier CRLF (les \r sont retirés avant le lint)
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'f=src/lib/api/error.ts; tr -d "\r" < "$f" | ./node_modules/.bin/eslint --stdin --stdin-filename "$f"'
# Tests unitaires (node:test)
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'node --test $(find src -name "*.test.mjs" -o -name "*.test.ts")'
```

```powershell
# PowerShell (aucun guillemet double dans les commandes sh : elles passent aussi dans PowerShell 5.1)
docker run --rm -v "${PWD}\oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx tsc --noEmit -p .'
docker run --rm -v "${PWD}\oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx eslint'
docker run --rm -v "${PWD}\oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'f=src/lib/api/error.ts; tr -d \\r < $f | ./node_modules/.bin/eslint --stdin --stdin-filename $f'
docker run --rm -v "${PWD}\oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'node --test $(find src -name \*.test.mjs -o -name \*.test.ts)'
```

Au commit 53647c3, le frontend a 49 fichiers `*.test.mjs` et aucun `*.test.ts`. Ces tests importent des fichiers `.ts` : Node 22.18 ou plus les lit directement, ce que fournit l'image `node:22-alpine`.

**3. Backend : TypeScript, Jest et ESLint.**

```bash
# Git Bash
# TypeScript
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx tsc --noEmit -p tsconfig.json'
# Tous les tests Jest (fichiers *.spec.ts sous src/)
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx jest --ci'
# Un seul fichier de test
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx jest src/common/config/cors.spec.ts'
# ESLint sur un fichier (indispensable : Prettier signale chaque \r d'un fichier CRLF)
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'f=src/common/config/cors.ts; tr -d "\r" < "$f" | ./node_modules/.bin/eslint --stdin --stdin-filename "$f"'
```

```powershell
# PowerShell
docker run --rm -v "${PWD}\oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx tsc --noEmit -p tsconfig.json'
docker run --rm -v "${PWD}\oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx jest --ci'
docker run --rm -v "${PWD}\oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'npx jest src/common/config/cors.spec.ts'
docker run --rm -v "${PWD}\oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c 'f=src/common/config/cors.ts; tr -d \\r < $f | ./node_modules/.bin/eslint --stdin --stdin-filename $f'
```

Le backend a une dette de lint ancienne (environ 2 700 erreurs dans 120 fichiers, selon `docs/ci-cd.md`) : la CI ne lint que les fichiers `.ts` **ajoutés ou modifiés**, qui doivent être sans erreur. Faites pareil : lintez chaque fichier backend que vous touchez. Ne lancez jamais `eslint --fix` sur tout le projet.

**Raccourcis** (à coller dans le terminal, ou dans votre profil) :

```bash
# Git Bash
fe() { MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c "$1"; }
be() { MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c "$1"; }
fe 'npx tsc --noEmit -p .'
be 'npx jest --ci'
```

```powershell
# PowerShell
function Invoke-FrontCheck { param([string]$Cmd) docker run --rm -v "${PWD}\oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c $Cmd }
function Invoke-BackCheck  { param([string]$Cmd) docker run --rm -v "${PWD}\oralign-backend:/app"  -v oralign-be-nm:/app/node_modules -w /app node:22-alpine sh -c $Cmd }
Invoke-FrontCheck 'npx tsc --noEmit -p .'
Invoke-BackCheck 'npx jest --ci'
```

**Ce que la CI vérifie en plus** (`.github/workflows/ci.yml`, à chaque push sur `main` et chaque pull request) : backend = `prisma validate`, toutes les migrations sur un PostgreSQL 17 vide, contrôle « schéma et migrations identiques », `tsc`, lint des fichiers modifiés, Jest, `nest build` ; frontend = `tsc`, ESLint, `node --test`, `next build` ; puis le stack complet `docker compose up --build` avec la santé de l'API et du site ; enfin un scan de secrets (gitleaks) et `npm audit`. Pour reproduire le build complet en local : `docker compose build` (la construction du backend relance Jest, celle du frontend lance `next build`).

### Prisma dans un conteneur

L'antivirus du poste supprime `oralign-backend/node_modules/prisma/build/index.js` quelques minutes après un `npm install` sur Windows, et `npx prisma` répond alors « not found ». On lance donc Prisma dans le conteneur, avec le volume `oralign-be-nm` rempli plus haut. Pour parler à la base locale, le conteneur rejoint le réseau Docker du stack (`oralign-app_oralign-network`) et vise l'hôte `postgres`.

```bash
# Git Bash — lire le mot de passe dans .env sans l'afficher (le tr enlève un éventuel \r)
DBPW="$(grep '^DB_PASSWORD=' .env | cut -d= -f2- | tr -d '\r')"
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app \
  --network oralign-app_oralign-network \
  -e DATABASE_URL="postgresql://oralign:${DBPW}@postgres:5432/oralign_db" \
  node:22-alpine sh -c 'node node_modules/prisma/build/index.js migrate status'
```

```powershell
# PowerShell
$dbpw = ((Get-Content .env | Where-Object { $_ -match '^DB_PASSWORD=' }) -replace '^DB_PASSWORD=', '').Trim()
docker run --rm -v "${PWD}\oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app --network oralign-app_oralign-network -e "DATABASE_URL=postgresql://oralign:$dbpw@postgres:5432/oralign_db" node:22-alpine sh -c 'node node_modules/prisma/build/index.js migrate status'
```

(Si `DB_USER` ou `DB_NAME` ne sont pas les valeurs du modèle, adaptez l'URL. Un mot de passe avec `@`, `:` ou `/` doit être encodé dans l'URL.)

Remplacez `migrate status` par la commande voulue :

| Commande Prisma | À quoi elle sert |
|---|---|
| `validate` | Le fichier `prisma/schema.prisma` est-il correct ? (pas besoin de base) |
| `generate` | Régénère le client Prisma dans le volume (après un changement de schéma). |
| `migrate status` | Quelles migrations sont appliquées sur la base locale. |
| `migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` | Affiche le SQL qui manque pour passer de la base actuelle au schéma : c'est le point de départ d'une nouvelle migration. |
| `migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | Contrôle de la CI : code de sortie 0 si la base et le schéma sont identiques. |
| `migrate deploy` | Applique les migrations en attente (le backend le fait déjà à chaque démarrage). |

La procédure complète pour créer une migration (nom du dossier, contenu, test) est dans [3. Base de données](03-base-de-donnees.md). Retenez ici : une nouvelle migration est **copiée dans l'image** du backend au build. Pour l'appliquer en local, reconstruisez le backend : `docker compose up -d --build backend`. Un simple `docker restart oralign-backend` ne la voit pas.

**Prisma Studio** (interface web sur les tables) : `docker compose --profile tools up -d prisma-studio`, puis http://127.0.0.1:5555. Cette image passe par l'étape `builder` du Dockerfile (donc `npm ci` et Jest) : la première fois est lente. Arrêt : `docker compose --profile tools stop prisma-studio`.

### Travailler avec Git

La branche `main` est la source de la production : **tout ce qui est sur `main` partira au prochain déploiement**. Mais un push sur `main` ne déploie pas tout seul (voir [6. Déploiement](06-deploiement.md)).

Le rythme habituel :

```bash
git switch main && git pull --ff-only
git switch -c fix/formulaire-commande       # une branche par sujet
# ... modifications, vérifications (section précédente) ...
git status
git diff --stat                             # seules les lignes voulues doivent changer
git add oralign-frontend/src/...            # ajouter les fichiers un par un, jamais tout à l'aveugle
git commit -m "fix(orders): each step of the order form opens at its top"
git switch main && git merge --ff-only fix/formulaire-commande
git push origin main
```

- **Petits commits**, un sujet par commit, message au format `type(module): description` comme dans l'historique : `fix(orders): …`, `feat(production): …`, `docs(mail): …`.
- **Ne jamais ajouter** les fichiers `.env*` (sauf les `*.example`), des fichiers parasites (`a.out`, `*.stackdump`, scripts de test locaux), des copies de base ou des données de patients. La CI lance un scan de secrets (gitleaks, réglages dans `.gitleaks.toml`) sur chaque push.
- **Worktrees.** Le propriétaire utilise parfois `git worktree` (plusieurs dossiers de travail sur le même dépôt). Le stack Docker local est construit depuis le dossier où vous lancez `docker compose` : changer de branche dans un autre dossier ne change pas ce qui tourne.

**Fins de ligne.** Dans Git, presque tous les fichiers sont stockés en LF. Sur ce Windows (`core.autocrlf=true`), ils apparaissent en CRLF dans le dossier de travail. Règles :

- `*.sh`, `Dockerfile`, `*.yml`, `*.yaml`, `*.conf` sont forcés en **LF** par `.gitattributes` : ils tournent sur le serveur Linux, et un `\r` casse un script bash (`$'\r': command not found`).
- Deux fichiers sont stockés **tels quels**, avec des fins de ligne mélangées : `oralign-backend/src/orders/services/order-pdf.service.ts` et `oralign-frontend/src/components/orders/zip-upload-dialog.tsx`. Un outil qui « normalise » les fins de ligne y crée des centaines de lignes de diff : vérifiez `git diff --stat` après chaque modification.
- Gardez la fin de ligne de chaque fichier. N'utilisez pas `sed -i` de Git Bash sur un fichier CRLF.

**`npm audit`.** En CI, l'étape `npm audit --omit=dev --audit-level=high` est seulement **rapportée** (`continue-on-error: true` dans `ci.yml`). Un script plus strict, `scripts/ci/npm-audit-gate.mjs`, avec une liste d'exceptions datées `scripts/ci/npm-audit-allowlist.json` (paquet, identifiant GHSA, raison, date d'expiration), a été préparé, mais il n'est **pas** dans `main` au commit 53647c3 (À vérifier : il existe seulement dans une copie de travail locale non commitée). Pour regarder l'audit vous-même :

```bash
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W)/oralign-frontend:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npm audit --omit=dev --audit-level=high'
```

**Dependabot** ouvre chaque mois des pull requests de mises à jour groupées (`.github/dependabot.yml`). `eslint-config-next` est volontairement bloqué en 16.2.6 et `eslint-plugin-react-hooks` en 7.0.1 (`overrides` de `oralign-frontend/package.json`) : la version suivante ajoute environ 17 erreurs de lint dans des composants existants. Ne fusionnez pas une PR Dependabot dont la CI est rouge.

### Pièges Windows

#### `localhost` qui bloque (IPv6)

> **B tounsi :** Ken el login y9a3ed ydour w ma yjewebch, el mochkla mouch fel code : badel `localhost` b `127.0.0.1` fel fichier `.env`, w a3awed lanci el frontend.

Symptôme : la connexion et tous les appels API tournent sans fin, alors que `docker ps` montre le backend `healthy`. Cause : sous Windows, `localhost` est d'abord résolu en IPv6 (`::1`), et le relais IPv6 de Docker Desktop accepte la connexion mais ne transmet rien.

Test (PowerShell, `curl.exe` et pas l'alias `curl`) :

```powershell
curl.exe -m 8 http://127.0.0.1:3000/api/health    # répond tout de suite
curl.exe -m 8 http://localhost:3000/api/health    # bloque 8 s si le problème est là
```

Correction :

- frontend lancé avec `npm run dev` : dans `oralign-frontend/.env.local`, `NEXT_PUBLIC_API_URL=http://127.0.0.1:3000/api`, puis **arrêter et relancer** `npm run dev` (la variable est lue au démarrage) et recharger la page avec Ctrl+F5 ;
- frontend dans Docker : dans le `.env` racine, `NEXT_PUBLIC_API_URL=http://127.0.0.1:3000/api`, puis `docker compose up -d --build frontend` (la variable est écrite au build).

Ouvrez aussi le site par `http://127.0.0.1:3001`. Le backend accepte indifféremment `localhost`, `127.0.0.1` et `[::1]` comme origine (`oralign-backend/src/common/config/cors.ts`).

#### Docker Desktop plante au démarrage : ne jamais cliquer « Reset to factory defaults »

Symptôme : après un arrêt brutal du PC (ou un disque C: plein), Docker Desktop affiche une erreur avec les boutons **Quit** et **Reset to factory defaults**, puis se ferme. Le journal `%LOCALAPPDATA%\Docker\log\host\com.docker.backend.exe.log` parle de `dockerInference` ou de `docker-secrets-engine\engine.sock` (« The file cannot be accessed by the system »). Ce sont des fichiers « socket » bloqués qu'on ne peut pas supprimer.

**Ne cliquez jamais « Reset to factory defaults ».** Ce bouton remet les réglages à zéro, refait pointer Docker vers un **nouveau disque vide sur C:**, et tout semble perdu (conteneurs, images, base locale). Les vraies données restent dans `D:\DockerWSL\disk\docker_data.vhdx`, mais la réparation est longue.

La réparation qui a marché (PowerShell) :

```powershell
# 1. Fermer Docker Desktop et tout ce qui reste (y compris des commandes docker bloquées)
Get-Process -Name "Docker Desktop", "com.docker.*", "docker" -ErrorAction SilentlyContinue | Stop-Process -Force
wsl --shutdown

# 2. Mettre de côté les dossiers bloqués, les DEUX dans le même passage (renommer, pas supprimer)
$stamp = Get-Date -Format "yyyyMMdd-HHmm"
Rename-Item "$env:LOCALAPPDATA\Docker\run" "run.stale-$stamp"
if (Test-Path "$env:LOCALAPPDATA\docker-secrets-engine") {
    Rename-Item "$env:LOCALAPPDATA\docker-secrets-engine" "docker-secrets-engine.stale-$stamp"
}

# 3. Relancer Docker Desktop, puis vérifier que les volumes sont là
Start-Process "$env:ProgramFiles\Docker\Docker\Docker Desktop.exe"
docker volume ls     # doit lister oralign-app_postgres_data, oralign-app_uploads_data...
```

Renommer seulement `run` ne suffit pas toujours : Docker a déjà replanté sur le socket de `docker-secrets-engine`. Les dossiers `*.stale-*` peuvent être supprimés après un redémarrage du PC.

Si quelqu'un a **déjà** cliqué « Reset » :

1. Fermer Docker comme à l'étape 1 ci-dessus.
2. Faire d'abord les renommages de l'étape 2 : tant que la fenêtre d'erreur revient, elle réécrit les réglages à chaque démarrage.
3. Déplacer (ne pas supprimer) le nouveau disque vide `%LOCALAPPDATA%\Docker\wsl\disk\docker_data.vhdx` vers un dossier comme `D:\DockerWSL\orphan-<date>`.
4. Vérifier que la machine WSL de Docker pointe toujours sur D: :

   ```powershell
   Get-ChildItem HKCU:\Software\Microsoft\Windows\CurrentVersion\Lxss | ForEach-Object { Get-ItemProperty $_.PSPath } | Select-Object DistributionName, BasePath
   ```

   La ligne `docker-desktop` doit montrer `D:\DockerWSL\main`. Ne déplacez pas ce dossier tant qu'il est enregistré là.
5. Docker fermé, dans `%APPDATA%\Docker\settings-store.json`, remettre `"CustomWslDistroDir": "D:\\DockerWSL"` (et `"DisplayedOnboarding": true` pour sauter l'écran d'accueil).
6. Relancer Docker Desktop et vérifier `docker volume ls`.

Si vous avez la place, copiez d'abord `D:\DockerWSL\disk\docker_data.vhdx` ailleurs (`robocopy`), Docker fermé.

#### Espace disque

Un disque C: plein a déjà fait planter Docker et abîmé une image. Surveillez l'espace libre :

```powershell
Get-PSDrive C, D        # colonne Free
docker system df        # place prise par les images, conteneurs, volumes, cache de build
```

Pour libérer de la place sans risque :

```bash
docker builder prune -f           # cache de construction (le prochain build sera plus lent)
docker image prune -f             # images sans nom (« dangling »)
docker volume ls                  # repérer les vieux volumes *-nm des vérifications
docker volume rm <nom-du-volume>  # un par un, en lisant le nom
```

**Jamais** `docker volume prune`, `docker system prune --volumes` ou `docker compose down -v` sans réfléchir : si le stack est arrêté, ces commandes suppriment `oralign-app_postgres_data` et `oralign-app_uploads_data` (base et fichiers locaux). Si C: se remplit sans raison apparente, cherchez les gros dossiers (WinDirStat par exemple) : un dépôt Git du dossier personnel a déjà pris 42 Go d'objets inutiles en deux jours.

#### L'antivirus

Il supprime des fichiers de `node_modules` sur Windows (au moins le CLI Prisma). C'est la raison des conteneurs ci-dessus : les `node_modules` des volumes Docker ne sont pas des fichiers Windows. Si un outil installé sur Windows dit soudain « not found » ou « Cannot find module », pensez d'abord à l'antivirus.

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Ne jamais committer `.env`, `.env.local`, `.env.production`. | Ils contiennent des secrets. | `.gitignore` |
| Garder LF pour `*.sh`, `Dockerfile`, `*.yml`, `*.yaml`, `*.conf`. | Ils tournent sur Linux. | `.gitattributes` |
| Une nouvelle variable du backend se déclare dans `env.ts` avec une valeur par défaut, et s'ajoute aux modèles `.env*.example` **et** au bloc `environment:` de `docker-compose.production.yml`. | En production, une variable absente de ce bloc est ignorée en silence. | `oralign-backend/src/common/config/env.ts`, `docker-compose.production.yml` |
| Une nouvelle variable `NEXT_PUBLIC_*` doit être un `ARG`/`ENV` du Dockerfile frontend et un `build.args` des deux fichiers compose. | Elle est écrite au build ; sinon elle reste vide dans l'image. | `oralign-frontend/Dockerfile`, `docker-compose.yml`, `docker-compose.production.yml` |
| Ne pas modifier une migration déjà appliquée : en créer une nouvelle. | `migrate deploy` ne rejoue pas une migration déjà enregistrée et refuse les incohérences. | `oralign-backend/prisma/migrations/` |
| Les secrets JWT de production : 32 caractères minimum, pas de mot d'exemple. | Sinon le backend refuse de démarrer. | `oralign-backend/src/common/config/required-secret.ts` |

## Modifier ce module : recettes pas à pas

### Je veux mettre mon PC à jour après un `git pull`

1. `git switch main && git pull --ff-only`.
2. `.\docker.ps1` (ou `bash docker.sh`) : seules les images qui ont changé sont reconstruites ; les nouvelles migrations s'appliquent au démarrage du backend.
3. Si `oralign-frontend/package-lock.json` ou `oralign-backend/package-lock.json` a changé, refaire `npm ci` dans le volume correspondant (section « Tests et vérifications », étape 1).
4. Vérifier : `docker compose ps` (tout `healthy`) et http://127.0.0.1:3000/api/health.

### Je veux vérifier mon changement avant de pousser

1. Frontend touché : `tsc`, `eslint`, `node --test` (commandes ci-dessus).
2. Backend touché : `tsc`, `jest` (au moins le fichier `*.spec.ts` du module, puis tout), lint de chaque fichier modifié.
3. Schéma Prisma touché : nouvelle migration + `migrate diff ... --exit-code` qui renvoie 0 (voir [3. Base de données](03-base-de-donnees.md)).
4. Écran touché : le regarder à 375 px de large d'abord (téléphone), puis sur PC.
5. `git diff --stat` : seules les lignes voulues ont changé.
6. Commit, push, puis regarder la CI dans l'onglet *Actions* de GitHub.

### Je veux ajouter une variable d'environnement au backend

1. `oralign-backend/src/common/config/env.ts` : la lire avec `str()`, `int()`, `bool()` ou `url()` et une valeur par défaut sûre. Ne pas lire `process.env` ailleurs.
2. L'utiliser via `env.<nom>` dans le service.
3. L'ajouter, avec un commentaire, à `.env.docker.example`, `oralign-backend/.env.example` et `.env.production.example`.
4. L'ajouter au bloc `environment:` du service `backend` dans `docker-compose.production.yml` (`MA_VARIABLE: ${MA_VARIABLE:-valeur}`).
5. Local : l'écrire dans `.env`, puis `docker compose up -d backend` (recréer le conteneur ; `restart` garde l'ancien environnement).
6. Production : l'écrire dans `/opt/oralign-app/.env.production` avant le déploiement (voir [6. Déploiement](06-deploiement.md)).

### Je veux ajouter une variable `NEXT_PUBLIC_*` au frontend

1. `oralign-frontend/Dockerfile` : `ARG NOM=...` puis `ENV NOM=$NOM` dans l'étape `builder`.
2. `docker-compose.yml` : sous `frontend.build.args` (et `environment` si elle sert aussi à l'exécution).
3. `docker-compose.production.yml` : sous `frontend.build.args`.
4. `oralign-frontend/.env.example` et `.env.production.example`.
5. Reconstruire : `docker compose up -d --build frontend`.

### Je veux repartir d'une base locale vide

1. **Cela efface la base et les fichiers locaux.** Ne concerne que votre PC.
2. `.\docker.ps1 reset` puis taper `yes` (équivaut à `docker compose down -v`).
3. `.\docker.ps1` : migrations appliquées sur la base neuve.
4. Recréer le `super_admin` et relancer les seeds (« Premier démarrage »).

### Je veux tester une inscription sans serveur SMTP

1. S'inscrire comme dentiste sur http://127.0.0.1:3001.
2. Marquer l'e-mail comme vérifié dans la base **locale** :

   ```bash
   docker exec -it oralign-postgres psql -U oralign -d oralign_db \
     -c "UPDATE \"User\" SET \"isEmailVerified\" = true WHERE email = '<email-de-test>';"
   ```

3. La validation du compte par l'administrateur (`verificationStatus`) se fait ensuite dans l'application (voir [15. Comptes, patients, utilisateurs](modules/15-comptes-patients-utilisateurs.md)).

### Je veux voir mes changements d'écran tout de suite (rechargement à chaud)

1. Libérer le port 3001 : `docker stop oralign-frontend`.
2. Dans `oralign-frontend` : `npm ci` (sur Windows, une fois), puis créer `.env.local` depuis `.env.example` avec `NEXT_PUBLIC_API_URL=http://127.0.0.1:3000/api`.
3. `npm run dev` (lance `next dev -p 3001`). Next.js 16 refuse un second `next dev` dans le même dossier : un seul à la fois.
4. Quand c'est fini : Ctrl+C, puis `docker start oralign-frontend`.

## Demander à une IA

```text
Contexte : je travaille sur Oralign (monorepo : oralign-backend NestJS 11 + Prisma 7 + PostgreSQL 17,
oralign-frontend Next.js 16 + React 19). Poste Windows, Docker Desktop (moteur WSL 2), Git Bash et PowerShell.
Je joins le chapitre « 2. Installation et outils » du manuel du projet, et la sortie complète de l'erreur.

Règles du projet à respecter dans ta réponse :
- tout tourne dans Docker ; on n'installe pas node_modules sur Windows pour vérifier le code :
  les commandes passent par `docker run --rm` avec node:22-alpine et un volume nommé pour node_modules ;
- Prisma se lance dans un conteneur (l'antivirus supprime le CLI Prisma installé sur Windows) ;
- sous Windows, utiliser 127.0.0.1 et pas localhost pour l'API ;
- ne jamais proposer « Reset to factory defaults » de Docker Desktop, ni `docker volume prune`,
  `docker system prune --volumes` ou `docker compose down -v` sans prévenir que cela efface la base locale ;
- garder les fins de ligne de chaque fichier ; ne jamais committer de fichier .env.

Ma situation : <ce que j'ai lancé, dans quel terminal (Git Bash ou PowerShell), depuis quel dossier>.
L'erreur : <coller ici>.
Donne-moi d'abord la cause la plus probable, puis les commandes exactes à lancer une par une,
et comment vérifier que c'est réglé.
```

Fichiers utiles à joindre selon le cas : `docker-compose.yml`, `.env.docker.example` (jamais votre `.env`), `oralign-backend/Dockerfile` ou `oralign-frontend/Dockerfile`, `docker.ps1`, et la sortie de `docker compose ps` et `docker logs --tail 100 oralign-backend` (relisez-la avant : pas de mot de passe dedans).

## Pièges connus

- **Le bouton « Reset to factory defaults » de Docker Desktop.** Jamais. Suivre la recette des sockets bloqués ci-dessus.
- **`localhost` qui bloque sous Windows.** Utiliser `127.0.0.1` (voir plus haut).
- **`.\docker.ps1` affiche en rouge « Cannot overwrite variable Error »** au début. C'est le script qui essaie d'écrire dans la variable réservée `$Error` de PowerShell ; c'est sans conséquence, la suite fonctionne.
- **`.\docker.ps1 status` dit toujours « healthy » pour PostgreSQL et Redis.** Il utilise un ancien mot de passe Redis et n'arrête pas sur une erreur. Se fier à `docker compose ps` à la place.
- **`.\docker.ps1 seed` ne fait rien d'utile** : aucun seed n'est déclaré pour `prisma db seed` dans `prisma.config.ts`. Utiliser `docker exec oralign-backend node dist/prisma/seeds/run-seeds.js`.
- **`.\docker.ps1 migrate` est inutile** : le backend applique les migrations à chaque démarrage.
- **`docker-compose.dev.yml` ne marche plus.** Il lance `npm run start:debug` (qui a besoin de `@nestjs/cli`, absent de l'image de production) et `npm run dev` dans le frontend (le dossier `scripts/` n'est pas dans l'image). Pour le rechargement à chaud, lancer le frontend hors Docker (Recettes).
- **Une nouvelle migration n'est pas appliquée après `docker restart oralign-backend`.** Les migrations sont copiées dans l'image : `docker compose up -d --build backend`.
- **Une variable changée dans `.env` ne change rien.** `docker restart` garde l'ancien environnement : `docker compose up -d <service>`. Pour `NEXT_PUBLIC_*`, il faut `--build`.
- **Changer `DB_PASSWORD` casse la connexion à une base existante.** Le mot de passe est fixé à la création du volume.
- **Une connexion échoue après plusieurs tests d'intégration** (`scripts/test-*.sh`) : la limite anti-abus du backend (10 connexions par 15 minutes par adresse IP) est atteinte. Elle est en mémoire : `docker restart oralign-backend` la remet à zéro.
- **Les anciens guides Docker de la racine** (`DOCKER_CHECKLIST.md`, `DOCKER_INDEX.md`, `DOCKER_SETUP.md`, `QUICK_DOCKER_GUIDE.md`, `SETUP_COMPLETE.md`) disent `cp .env.docker .env` (ce fichier n'existe plus), placent Swagger sur `/api/docs` (c'est `/docs`) et Redis sur le port 6379 du PC (il n'est pas publié). Se fier à ce chapitre. `README_DOCKER.md` est plus récent et en grande partie juste. Détail dans [6. Déploiement](06-deploiement.md#les-anciens-documents--à-jour-ou-pas-).
- **`oralign-backend/.env.example` met `FRONTEND_URL` sur le port 5173.** C'est un reste : le frontend est sur 3001.
- **`node --test` avec le Node de Windows** échoue sur les imports `.ts` si Node est plus ancien que 22.18 : passer par le conteneur.
- **Volumes `node_modules` périmés.** Après un `git pull` qui change un `package-lock.json`, une erreur « Cannot find module » dans le conteneur veut dire : refaire `npm ci` dans le volume.

## Tests

Les commandes exactes sont dans la section [Tests et vérifications](#tests-et-vérifications-sans-node_modules-sur-windows). En résumé, avant chaque push :

| Partie | Vérification | Commande dans le conteneur |
|---|---|---|
| Frontend | TypeScript | `npx tsc --noEmit -p .` |
| Frontend | ESLint | `npx eslint` |
| Frontend | Tests unitaires | `node --test $(find src -name "*.test.mjs" -o -name "*.test.ts")` |
| Backend | TypeScript | `npx tsc --noEmit -p tsconfig.json` |
| Backend | Tests Jest | `npx jest --ci` |
| Backend | Lint d'un fichier modifié | `tr -d "\r" < f \| ./node_modules/.bin/eslint --stdin --stdin-filename f` |
| Tout | Images de production | `docker compose build` (relance Jest et `next build`) |
