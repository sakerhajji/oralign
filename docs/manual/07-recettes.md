# 7. Recettes transverses

> **B tounsi :** Houni tal9a el khotowat mta3 el changements elli yetklebou barcha : tbaddel texte, tzid champ men el base 7atta lel écran, tzid page, tzid route API, t9ayyed bug. Kol recette 9olna fi anou fichiers w b anou tartib.

Chaque module a ses propres recettes (fin des chapitres 10 à 16). Ici, les gestes qui reviennent partout.

Avant chaque recette :

1. Partir d'une copie à jour : `git pull`.
2. Lire le chapitre du module concerné.
3. Après le changement : lancer les vérifications de [2. Installation et outils](02-installation-et-outils.md) (tsc, eslint, tests), tester à 375 px puis sur PC, et seulement ensuite commit + push.

## Recette 1 — Changer un texte de l'interface

Les textes de l'espace connecté sont dans `oralign-frontend/src/lib/i18n/` : le gros fichier `dict.ts` et des fichiers par domaine `dict.<domaine>-domain.ts`. Chaque texte existe en anglais et en français : `{ en: '…', fr: '…' } as T`.

1. Chercher le texte tel qu'on le voit à l'écran :
   ```bash
   git grep -n "Texte exact vu à l'écran" -- oralign-frontend/src
   ```
2. Si le texte est dans un `dict.*.ts` : changer **les deux langues** (`en` et `fr`). Garder les marqueurs `{count}`, `{date}`… tels quels.
3. Si le texte est écrit directement dans un composant `.tsx` (cas du site vitrine, qui a ses propres textes FR/EN/AR) : le changer là, dans chaque langue. Voir [16. Site vitrine](modules/16-site-vitrine-blog-marketing.md).
4. Vérifier : `tsc`, et regarder l'écran en français et en anglais.

Règles : « aligneurs transparents », jamais « invisible braces » ni la marque Invisalign. Pas de promesse médicale sans validation.

## Recette 2 — Ajouter un champ, de la base jusqu'à l'écran

Exemple : ajouter une note interne `internalNote` sur un patient. Le même chemin sert pour presque tous les champs.

| # | Fichier | Ce qu'on fait |
|---|---|---|
| 1 | `oralign-backend/prisma/schema.prisma` | Ajouter `internalNote String?` au `model Patient`. Un champ nouveau doit être facultatif (`?`) ou avoir une valeur par défaut, sinon les lignes existantes bloquent la migration. |
| 2 | `oralign-backend/prisma/migrations/<date>_<nom>/migration.sql` | Créer la migration avec Prisma (commande dans [3. Base de données](03-base-de-donnees.md)). Relire le SQL produit. |
| 3 | `oralign-backend/src/patients/dto/*.dto.ts` | Ajouter le champ aux DTO de création et de modification, avec sa validation (`@IsOptional() @IsString() @MaxLength(…)`). |
| 4 | `oralign-backend/src/patients/services/*.service.ts` | Écrire le champ à la création et à la modification ; l'ajouter aux `select` si le service choisit les colonnes renvoyées. |
| 5 | `oralign-backend/src/patients/controllers/*.ts` | En général rien à faire. Vérifier les rôles (`@Roles(...)`) si le champ ne doit pas être vu par tous. |
| 6 | Tests backend `*.spec.ts` du module | Ajouter un cas. |
| 7 | `oralign-frontend/src/lib/types/*` | Ajouter le champ au type TypeScript du patient. |
| 8 | `oralign-frontend/src/lib/api/patients.service.ts` et `src/lib/hooks/use-patients.ts` | Rien si l'objet est envoyé tel quel ; sinon ajouter le champ à l'appel. |
| 9 | Le composant du formulaire et celui de l'affichage (`oralign-frontend/src/components/patients/…`) | Ajouter le champ, avec une hauteur tactile correcte sur téléphone. |
| 10 | `oralign-frontend/src/lib/i18n/dict.patient-desk-domain.ts` | Ajouter le libellé en `en` et `fr`. |
| 11 | Vérifications | tsc + eslint + tests (frontend et backend), écran à 375 px puis PC. |
| 12 | Production | Sauvegarder la base, déployer : la migration s'applique au démarrage du backend ([6. Déploiement](06-deploiement.md)). |

> Un champ qui touche à l'argent (prix, remise, TVA, échéances) n'est jamais « juste un champ » : lire d'abord [12. Devis](modules/12-devis-packs-fidelite.md) et [13. Factures et paiements](modules/13-factures-paiements.md).

## Recette 3 — Ajouter une page dans l'espace connecté

1. Créer le dossier et la page : `oralign-frontend/src/app/dashboard/<nom>/page.tsx` (l'URL sera `/dashboard/<nom>`). Le contrôle de connexion est déjà fait par `src/proxy.ts` pour tout `/dashboard`.
2. Construire l'écran avec les composants existants (`src/components/…`, base `src/components/ui/*` sans la modifier). Penser téléphone d'abord.
3. Ajouter l'entrée de menu dans `oralign-frontend/src/components/app-sidebar.tsx` : un objet avec `titleKey`, `url`, `icon` et `roles` (liste des rôles qui voient l'entrée).
4. Ajouter le titre du menu et les textes de la page dans un `dict.<domaine>-domain.ts` (en + fr).
5. Côté backend, chaque donnée affichée doit venir d'une route protégée par les mêmes rôles (recette 4). Cacher une entrée de menu ne protège rien : seul le backend protège.
6. Vérifier avec chaque rôle concerné et avec un rôle qui ne doit pas voir la page.

Détails et exemples : [5. Frontend](05-frontend.md).

## Recette 4 — Ajouter une route API réservée à certains rôles

1. Dans le contrôleur du module (`oralign-backend/src/<module>/controllers/*.controller.ts`), ajouter la méthode avec son verbe (`@Get`, `@Post`, `@Patch`, `@Delete`).
2. Protéger : la classe ou la méthode porte `@UseGuards(JwtAuthGuard, RolesGuard)` et `@Roles(UserRole.admin, UserRole.super_admin)` (décorateur dans `oralign-backend/src/common/decorators/roles.decorator.ts`).
3. Si un dentiste appelle la route : vérifier dans le service que l'objet lui appartient (ses commandes, ses patients). Un dentiste ne doit jamais lire les données d'un autre.
4. Valider le corps de la requête avec un DTO (`class-validator`). Pour un booléen lu dans l'URL ou un formulaire multipart, utiliser `rawBoolean` ([9. Pièges](09-pieges-connus.md)).
5. Mettre la logique dans le service, pas dans le contrôleur.
6. Ajouter un test `*.spec.ts` : rôle autorisé, rôle refusé (403), objet d'un autre dentiste (403 ou 404).
7. Côté frontend : une fonction dans `src/lib/api/<module>.service.ts`, un hook TanStack Query dans `src/lib/hooks/use-<module>.ts`.

Détails : [4. Backend](04-backend.md).

## Recette 5 — Corriger un bug

1. **Reproduire** : quel rôle, quel écran, quelles données, téléphone ou PC. Noter les étapes exactes.
2. **Lire les erreurs** : console du navigateur (F12), puis logs du backend : `docker logs --tail 200 oralign-backend` (en local) ou sur le serveur ([6. Déploiement](06-deploiement.md)).
3. **Trouver le code** : chercher le texte affiché (`git grep -n "texte"`), puis remonter au hook, au service API, au contrôleur et au service backend.
4. **Chercher quand c'est arrivé** :
   ```bash
   git log --oneline -15 -- <fichier>      # derniers changements du fichier
   git log -S "morceauDeCode" --oneline    # quel commit a ajouté ou retiré ce code
   ```
5. **Écrire un test qui échoue** avant de corriger, quand c'est possible (surtout pour les montants et les droits).
6. **Corriger le plus petit endroit possible**, relancer les vérifications, retester l'écran.
7. **Commit** avec un message qui dit le symptôme et la cause.

Pour se faire aider : le message « Corriger un bug » de [8. Travailler avec une IA](08-travailler-avec-une-ia.md).

## Recette 6 — Changer un e-mail envoyé par la plateforme

1. Trouver l'e-mail par son sujet ou une phrase : `git grep -n "phrase de l'e-mail" -- oralign-backend/src`.
2. Les e-mails passent par le module `oralign-backend/src/mail/` (voir [4. Backend](04-backend.md) pour les modèles et le SMTP).
3. Changer le texte dans toutes les langues prévues, garder les variables (nom, lien, montant).
4. Tester en local : le backend de développement envoie avec les réglages SMTP du `.env` local.
5. Ne jamais mettre de vrai e-mail de patient dans un test.

## Recette 7 — Mettre à jour une dépendance npm

1. Une dépendance à la fois. Lire ses notes de version (changements cassants).
2. Mettre à jour dans le bon dossier (`oralign-frontend` ou `oralign-backend`), dans un conteneur `node:22-alpine` ([2. Installation](02-installation-et-outils.md)), puis committer `package.json` **et** `package-lock.json`.
3. Lancer toutes les vérifications et le script d'audit npm du projet (voir [2. Installation](02-installation-et-outils.md)).
4. Pour Next.js, Prisma ou NestJS (versions majeures) : prévoir une demi-journée, tester tout le parcours d'un cas.

## Recette 8 — Revenir en arrière

- **Annuler un commit déjà poussé** : `git revert <commit>` crée un commit inverse. Ne jamais réécrire l'historique de `main` (`push --force`).
- **Annuler en production** : redéployer le commit précédent, voir [6. Déploiement](06-deploiement.md). Attention aux migrations : une migration déjà appliquée ne s'annule pas toute seule ; il faut une nouvelle migration qui défait le changement.

## Recette 9 — Avant chaque mise en production

1. `git log origin/main --oneline -20` : savoir ce qui part.
2. Y a-t-il une migration (`oralign-backend/prisma/migrations/` modifié) ? Si oui : sauvegarde de la base avant.
3. Y a-t-il une nouvelle variable d'environnement ? Si oui : l'ajouter dans `.env.production` **et** dans `docker-compose.production.yml` ([9. Pièges](09-pieges-connus.md)).
4. Déployer avec `scripts/deploy.sh`, puis vérifier la page d'accueil, la connexion, une page admin et les logs.

Détails : [6. Déploiement](06-deploiement.md).
