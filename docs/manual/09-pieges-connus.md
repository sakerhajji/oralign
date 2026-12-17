# 9. Pièges connus

> **B tounsi :** Hedhom el ghaltat elli sarou 9bal w kalfouna wa9t. A9rahom 9bal ma tbaddel haja, w ki yetla3lek bug ghrib, chouf houni louwel : barcha marrat el sabab howa wa7ed menhom.

Ce chapitre regroupe les pièges **transverses** (poste de travail, Git, backend, frontend, production). Les pièges propres à un module sont à la fin de chaque chapitre `modules/1x-…`.

## Poste de travail (Windows + Docker)

| Symptôme | Cause | Que faire |
|---|---|---|
| La connexion ou tous les appels API « tournent » sans fin en local, alors que `docker ps` montre le backend `healthy`. | Sous Windows, `localhost` pointe d'abord vers l'IPv6 `::1`, et le relais IPv6 de Docker Desktop se bloque. | Dans `oralign-frontend/.env.local`, écrire `NEXT_PUBLIC_API_URL=http://127.0.0.1:3000/api` (pas `localhost`). Redémarrer `npm run dev` (la variable est lue au démarrage) et recharger la page. Test : `curl -m8 http://127.0.0.1:3000/api/health` répond vite, `curl -m8 http://localhost:3000/api/health` bloque. |
| `npx prisma …` dit « not found » quelques minutes après `npm install`. | L'antivirus supprime `node_modules/prisma/build/index.js` sur Windows. | Lancer Prisma dans un conteneur Docker (commandes dans [2. Installation](02-installation-et-outils.md) et [3. Base de données](03-base-de-donnees.md)). |
| Docker Desktop affiche une erreur avec les boutons « Quit » et « Reset to factory defaults », puis se ferme. | Un fichier « socket » resté bloqué après un arrêt brutal du PC (`%LOCALAPPDATA%\Docker\run\…`). | **Ne jamais cliquer « Reset to factory defaults »** : cela remet les réglages à zéro et crée un disque Docker vide sur C:. Fermer Docker, renommer le dossier `%LOCALAPPDATA%\Docker\run` (par ex. `run.stale-AAAAMMJJ`), relancer Docker Desktop. Recette complète dans [2. Installation](02-installation-et-outils.md). |
| Les conteneurs ou les images ont « disparu » après un reset. | Le reset a fait pointer Docker vers un nouveau disque vide ; le vrai disque est sur D: (`D:\DockerWSL`). | Remettre `CustomWslDistroDir` = `D:\DockerWSL` dans `%APPDATA%\Docker\settings-store.json` (Docker fermé), puis relancer. Ne rien supprimer avant d'avoir vérifié. |
| Disque C: plein, Docker plante. | Données Docker ou gros dossiers sur C:. | Garder les données Docker sur D:. Surveiller l'espace libre de C:. |
| Un test d'intégration échoue soudain à la connexion après plusieurs lancements. | Limite anti-abus : 10 connexions par 15 minutes par adresse IP (`oralign-backend/src/auth/controllers/auth.controller.ts`). Les compteurs sont en mémoire du backend. | `docker restart oralign-backend` remet les compteurs à zéro. Ce n'est pas une régression. |

## Git et fichiers

- **Fins de ligne.** Dans Git, les fichiers texte sont enregistrés avec des fins de ligne LF. Sur ce PC Windows, `core.autocrlf=true` les sort en CRLF dans le dossier de travail (la plupart des fichiers), et Git les remet en LF au commit. Le fichier `.gitattributes` force LF pour `*.sh`, `Dockerfile`, `*.yml`, `*.yaml` et `*.conf`, parce qu'ils tournent sur le serveur Linux : un script `.sh` en CRLF casse le déploiement (`$'\r': command not found`). Règles : garder la fin de ligne d'un fichier telle quelle dans l'éditeur, ne jamais mélanger les deux dans un même fichier (`git ls-files --eol | grep mixed` doit rester presque vide), et vérifier un fichier avec `file <fichier>`.
- **Lint du backend sur un fichier CRLF.** Le lint du backend inclut Prettier, qui attend des fins de ligne LF : sur une copie Windows, il signale « Delete ␍ » partout. Passer le fichier sans les `\r` : `tr -d "\r" < f | ./node_modules/.bin/eslint --stdin --stdin-filename f`. Le lint du frontend n'a pas cette règle. Ne pas lancer `eslint --fix` sur tout le projet : il réécrit des centaines de fichiers.
- **Fichiers du dossier `public/` mis en cache un an.** Les grosses vidéos et images de la vitrine ont un nom qui contient une empreinte (hash). Pour remplacer une vidéo, créer un nouveau fichier avec un nouveau nom, jamais écraser l'ancien (voir [16. Site vitrine](modules/16-site-vitrine-blog-marketing.md)).
- **Secrets.** Ne jamais committer un fichier `.env`, une clé, un mot de passe ou une copie de la base.

## Backend

- **Booléens dans l'URL ou un formulaire multipart.** Avec la conversion automatique du `ValidationPipe`, la chaîne `"false"` devient `true` avant le `@Transform`. Pour tout nouveau champ booléen lu dans une query string ou un formulaire `multipart/form-data`, utiliser `@IsOptional() @Transform(rawBoolean) @IsBoolean()` (`rawBoolean` est dans `oralign-backend/src/common/dto/query-transforms.ts`). Les booléens envoyés en JSON ne sont pas touchés. Attention : plusieurs anciens DTO n'utilisent pas encore `rawBoolean` (par exemple `patients/dto/patient.dto.ts` pour `includeDeleted`, et `community/dto/community-submission.dto.ts` pour les cases de consentement) ; voir [4. Backend](04-backend.md).
- **Migrations.** Au démarrage, le conteneur backend lance `node ./scripts/migrate.mjs` puis l'application (`oralign-backend/Dockerfile`). Ce script applique les migrations Prisma (`migrate deploy`). Ne jamais modifier une migration déjà appliquée : en créer une nouvelle. D'anciennes notes parlent de `prisma db push` : c'est l'ancien fonctionnement.
- **Nouvelle variable d'environnement en production.** `docker-compose.production.yml` ne charge pas tout le fichier `.env` dans le backend : seules les variables listées dans son bloc `environment:` arrivent au conteneur. Une nouvelle variable doit être ajoutée là, sinon elle est ignorée en silence. Les valeurs de `.env.production` sont lues par bash dans `scripts/deploy.sh` : pas d'espaces ni de `$` non protégés.
- **PDF en arabe.** Les PDF (devis, factures, rapports) sont faits par Chromium dans le conteneur. L'arabe a besoin d'une police arabe installée dans l'image (voir [4. Backend](04-backend.md)).
- **Limites anti-abus en mémoire.** Les compteurs du throttler sont dans la mémoire du processus : ils repartent à zéro à chaque redémarrage du backend.

## Frontend

- **Il n'y a pas de `middleware.ts`.** Avec Next.js 16, le fichier s'appelle `oralign-frontend/src/proxy.ts`. C'est lui qui renvoie vers `/login` les visiteurs non connectés sur `/dashboard`, `/account` et `/onboarding/password`. Tout le reste (site vitrine) est public.
- **Les grandes fenêtres (dialogs) restent étroites sur PC.** Le composant de base `components/ui/dialog.tsx` impose `sm:max-w-sm` (384 px). Écrire seulement `max-w-4xl` ne suffit pas : il faut surcharger au même point de rupture, par exemple `sm:max-w-[600px] lg:max-w-[920px]`.
- **Polices.** Ne jamais utiliser `next/font/google` : la construction de l'image sur le serveur a déjà échoué à cause de Google Fonts. Les polices sont dans `oralign-frontend/src/fonts/` et chargées avec `next/font/local`. Avec Turbopack, le nom de la police est le nom de la constante : nommer la constante comme la police (`jost`, `dmSans`), jamais `sans` ou `serif`.
- **Graisse 500 (medium).** La police système Segoe UI n'a pas de graisse 500 sur Windows : `font-medium` s'affiche comme du normal. Utiliser `font-semibold` pour un texte qui doit ressortir.
- **Tailles tactiles.** Sur téléphone, les boutons font au moins 44 px de haut. Le code utilise des constantes locales du type `TAP = 'h-11 sm:h-9 pointer-coarse:h-12'` dans le composant, jamais dans `components/ui/*`.
- **Champs de saisie sur iPhone.** Un champ dont le texte fait moins de 16 px déclenche un zoom automatique sur iPhone : garder 16 px sur téléphone.
- **Barre latérale lente.** Ne jamais faire dépendre un style de page de l'état de la barre latérale avec `:has()` : chaque ouverture recalculait toute la page. Avec Tailwind 4, les variantes `group-data-[…]` sont émises dans un ordre qui peut faire gagner la mauvaise classe : choisir la classe en JavaScript quand deux variantes se battent.
- **Un seul serveur de dev par dossier.** Next.js 16 refuse un second `next dev` dans le même dossier (« Another next dev server is already running »). Arrêter le premier avant d'en lancer un autre.
- **Champ caché ou absolu dans une fenêtre fixe.** Un `input` en `sr-only` ou `absolute` dans un dialog à `overflow-hidden` doit avoir un parent `relative`, sinon le dialog « saute » quand le champ reçoit le focus.
- **Menu déroulant dans une liste qui défile (téléphone).** Radix ouvre le menu au toucher ; un défilement qui commence sur le bouton ouvre le menu. Le menu « Encaisser » contrôle l'ouverture au clic pour le toucher : reprendre ce modèle.
- **« Cannot reach the server ».** Ce message s'affiche pour toute erreur réseau sans réponse. En production, il venait (1) de `www.oralign.com.tn` refusé par CORS (corrigé par une redirection nginx vers le domaine sans www et une règle CORS) et (2) des erreurs nginx 502/504 sans en-têtes CORS pendant un déploiement. Les erreurs sont classées dans `oralign-frontend/src/lib/api/error.ts`.

## Production

- **Un push sur `main` ne déploie pas.** Le job « Deploy on VPS » de GitHub Actions échoue à l'étape SSH. Le déploiement se fait à la main sur le serveur avec `bash scripts/deploy.sh` (voir [6. Déploiement](06-deploiement.md)). Toujours vérifier le site après.
- **Sauvegarder la base avant un déploiement qui contient une migration.** `scripts/deploy.sh` ne fait **aucune** sauvegarde : seul le workflow GitHub `deploy.yml` lance `scripts/backup.sh`, et ce workflow échoue à l'étape SSH. Sur le serveur, lancer `bash scripts/backup.sh` à la main avant `scripts/deploy.sh`. La commande de restauration de l'ancien `DEPLOYMENT.md` vise un conteneur qui n'existe pas : utiliser celle de [3. Base de données](03-base-de-donnees.md).
- **Variables d'environnement qui n'arrivent pas en production.** Le bloc `environment:` de `docker-compose.production.yml` ne passe que les variables qu'il liste. `CORS_ORIGINS`, `CLICTOPAY_SESSION_TTL_MS`, `CLICTOPAY_RECONCILE_INTERVAL_MS`, `PRODUCTION_ADMIN_DIGEST_MINUTES`, `ALLOW_MOCK_PAYMENTS`, `MOCK_PAYMENT_CONTROLLABLE` et `ORALIGN_ARABIC_FONT_PATH` n'y sont pas (liste complète dans [6. Déploiement](06-deploiement.md)) : en production, le code prend toujours leur valeur par défaut, même si elles sont dans le `.env`. Pour en régler une, l'ajouter aussi dans ce bloc.
- **E-mails.** Les e-mails de production partent par le SMTP de Hostinger avec une adresse du domaine `aura-aligners.com` (SPF et DKIM en place, DMARC en `p=none`). Le domaine `oralign.com.tn` n'a pas de DKIM ni de DMARC : ne pas l'utiliser comme expéditeur sans configurer le DNS d'abord.

## Données et métier

Ces règles sont expliquées dans les chapitres des modules. Les casser donne des montants faux ou des historiques incohérents :

- Les **montants** suivent des règles précises (TTC avec TVA 19 % incluse, timbre ajouté par paiement, retenue à la source au paiement, remise, fidélité, déduction de l'étude). Toujours passer par les fonctions de calcul existantes : [12. Devis](modules/12-devis-packs-fidelite.md), [13. Factures et paiements](modules/13-factures-paiements.md).
- Les **prix sont copiés** (« snapshot ») dans le devis et la commande au moment où ils sont choisis : changer un prix du catalogue ne change pas les anciens devis.
- Les **journaux** de production et de livraison sont en ajout seul : on annule une ligne, on ne la modifie pas. Voir [14. Production](modules/14-production-labo.md).
- Les **clôtures de fidélité** figent la grille des paliers du trimestre, mais le nombre de cas d'un trimestre clos est recalculé à chaque passage : le pourcentage d'un trimestre passé peut encore monter. Voir [12. Devis](modules/12-devis-packs-fidelite.md).
- Les **données de test** ne doivent jamais aller en production, et les vraies données de patients ne doivent jamais servir de données de test.
