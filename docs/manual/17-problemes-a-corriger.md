# 17. Problèmes trouvés en écrivant ce manuel

> **B tounsi :** Ki ktebna el manuel, 9rina el code el kol, w l9ina chwaya machakel. Hedhi el lista mte3hom, mratba : louwla el amen (sécurité), ba3d el production, ba3d el bugs elli yechoufhom el user, w fel ekher el docs el 9dom. Hatta wa7da ma tsala7et : 9bal ma tsala7 wa7da, a9ra el chapitre mte3ha w a3mel test.

Ces points ont été relevés en décembre 2026 en relisant le code (commit `53647c3`) pour écrire le manuel. **Aucun n'a été corrigé.** Chaque ligne renvoie au chapitre qui donne le détail. Avant de corriger, relire le code : il a pu changer depuis.

Les lignes marquées **(décision)** demandent d'abord un choix du propriétaire du projet.

## 1. Sécurité et données

| # | Problème | Où | Détail |
|---|---|---|---|
| S1 | Le script de création du super admin utilise un e-mail et un mot de passe écrits dans le code si les variables `SUPER_ADMIN_*` manquent. | `oralign-backend/src/scripts/create-super-admin.ts` | [15](modules/15-comptes-patients-utilisateurs.md) |
| S2 | La déconnexion efface les jetons dans le navigateur seulement : le jeton de rafraîchissement reste valable 7 jours côté serveur. | `auth` (backend), `lib/api` (frontend) | [5](05-frontend.md), [4](04-backend.md) |
| S3 | L'API ne vérifie ni l'e-mail confirmé ni l'approbation par l'admin : seul le frontend (`OnboardingGuard`) bloque. **(décision)** | `auth`, `orders`, `payments` | [4](04-backend.md), [15](modules/15-comptes-patients-utilisateurs.md) |
| S4 | Les photos de profil des patients (`uploads/patient-photos/`) sont servies publiquement (noms aléatoires, mais le lien reste valable après fermeture du compte). | `PRIVATE_UPLOAD_DIRS` | [4](04-backend.md) |
| S5 | Booléens : `"false"` est lu comme vrai dans plusieurs anciens DTO, dont les cases de consentement du formulaire communauté et `includeDeleted` des patients. | `community-submission.dto.ts`, `patient.dto.ts` et 4 autres | [9](09-pieges-connus.md), [4](04-backend.md), [3](03-base-de-donnees.md) |
| S6 | Les images des tableaux du plan sont contrôlées sur le type déclaré et la taille seulement (pas d'analyse du contenu, contrairement aux PDF). | `treatment-plans` | [11](modules/11-plans-de-traitement.md) |
| S7 | `RolesGuard` est posé contrôleur par contrôleur : un nouveau contrôleur sans `@UseGuards(JwtAuthGuard, RolesGuard)` ignore ses `@Roles` sans erreur. | `common/decorators` | [4](04-backend.md) |

## 2. Production et exploitation

| # | Problème | Où | Détail |
|---|---|---|---|
| P1 | `scripts/deploy.sh` ne fait aucune sauvegarde de la base ; vérifier aussi que la sauvegarde automatique de 03:00 est vraiment installée sur le serveur (`crontab -l`). | serveur | [6](06-deploiement.md), [3](03-base-de-donnees.md) |
| P2 | Sept variables d'environnement n'arrivent jamais au backend en production (absentes du bloc `environment:`). | `docker-compose.production.yml` | [6](06-deploiement.md), [9](09-pieges-connus.md) |
| P3 | La balise de vérification Google (`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`) n'est pas un argument de build Docker : elle n'est jamais dans le site en production. | `oralign-frontend/Dockerfile`, compose | [6](06-deploiement.md) |
| P4 | `/api/health` répond « ok » sans tester la base de données. | `health` (backend) | [4](04-backend.md) |
| P5 | `@SkipThrottle()` sans argument n'a aucun effet : environ 15 routes de téléchargement (PDF, CSV, fichiers) restent limitées à 30 requêtes / 10 s par IP. | contrôleurs de téléchargement | [4](04-backend.md) |
| P6 | `JWT_EXPIRATION`, `JWT_REFRESH_EXPIRATION` et `LOG_LEVEL` ne sont lus nulle part : les durées sont fixées dans le code (15 min, 7 jours). | `auth` | [4](04-backend.md) |

## 3. Bugs visibles par les utilisateurs

| # | Problème | Où | Détail |
|---|---|---|---|
| U1 | Les notifications de la cloche ouvrent la commande avec `?tab=treatment`, que la page ne connaît pas : elle ouvre l'onglet par défaut au lieu du plan. | `notifications.listener.ts` | [11](modules/11-plans-de-traitement.md) |
| U2 | « Dr Dr. Nom » : plusieurs écrans ajoutent « Dr » devant un nom qui contient déjà « Dr. ». | `app-sidebar`, `clinic-view-dialog`, `treatment-fee-receipt-dialog`, `quote-pack-panel`, page patient | [15](modules/15-comptes-patients-utilisateurs.md) |
| U3 | Après validation du plan, le bandeau dit « La commande est désormais en fabrication » alors que le statut passe à `treatment_approved`. | onglet Plan de traitement | [11](modules/11-plans-de-traitement.md) |
| U4 | Le formulaire de commande n'enregistre pas tout seul après l'étape 1 : les réponses des étapes suivantes sont perdues si le praticien quitte sans « Enregistrer ». | `order-wizard.tsx` | [10](modules/10-commandes.md) |
| U5 | La notification de changement de statut affiche les valeurs techniques (`payment_pending → fabrication`) au lieu des libellés traduits. | `notifications` | [10](modules/10-commandes.md) |
| U6 | Après la connexion, l'utilisateur arrive toujours sur `/dashboard`, même s'il venait d'un lien vers une autre page (`?from=` ignoré). | page de connexion | [5](05-frontend.md) |
| U7 | Le suffixe `-NN` du code commande est « nombre + 1 » : après une purge le même jour, le code calculé peut déjà exister et la création échoue. | `orders` | [10](modules/10-commandes.md) |
| U8 | Le formulaire de commande ne charge que les 100 derniers patients ; la recherche filtre seulement cette liste. | `order-wizard.tsx` | [10](modules/10-commandes.md) |
| U9 | Sur téléphone, le code du cas en haut de la fiche technicienne se coupe au milieu des chiffres. | fiche production | [14](modules/14-production-labo.md) |
| U10 | « Nouveau plan » côté admin sur une commande payée ou en fabrication la remet en `treatment_planning`. **(décision)** | onglet Plan de traitement | [11](modules/11-plans-de-traitement.md) |
| U11 | Avant le paiement des honoraires, le praticien peut modifier ou archiver une commande à n'importe quelle étape ; une commande couverte par le cadeau ne reçoit jamais `treatmentFeePaidAt` et reste donc modifiable. **(décision)** | `orders` | [10](modules/10-commandes.md) |
| U12 | La remise saisie par l'admin et la remise fidélité partagent le même champ : une remise saisie remplace la remise fidélité. | `quotations` | [12](modules/12-devis-packs-fidelite.md) |
| U13 | Quand un praticien relit le PDF du devis dans une autre langue, la langue du devis change pour tout le monde. | `quotations` | [12](modules/12-devis-packs-fidelite.md) |
| U14 | Facture manuelle : l'API considère les prix HT si le champ `pricesIncludeTax` manque, le formulaire les considère TTC par défaut. | `invoices` | [13](modules/13-factures-paiements.md) |
| U15 | Le menu montre « Historique des paiements » au rôle `designer`, mais la page et l'API le refusent. | `app-sidebar.tsx` | [13](modules/13-factures-paiements.md) |

## 4. Docs, scripts et code anciens

| # | Problème | Détail |
|---|---|---|
| D1 | Les anciens documents (`DEPLOYMENT.md`, `START_HERE.md`, `QUICK_START.md`, docs de `oralign-backend/`, `oralign-frontend/README.md`) contiennent des erreurs : mauvais noms de conteneurs, `db push`, `migrate dev`, 3 rôles au lieu de 5. Ce manuel les remplace. | [6](06-deploiement.md), [3](03-base-de-donnees.md) |
| D2 | `docker.ps1` / `docker.sh` : les commandes `seed` et `migrate` ne marchent pas ou ne servent à rien ; `status` utilise un ancien mot de passe Redis. `docker-compose.dev.yml` ne marche plus. | [2](02-installation-et-outils.md) |
| D3 | `setup-vps.sh` crée des liens nginx cassés (`apply-nginx.sh` fait bien). | [6](06-deploiement.md) |
| D4 | Scripts de test probablement cassés : `scripts/test-lab-zip-i18n.sh`, `scripts/test-packs-loyalty.sh`, `scripts/test-packs-payments.sh`. | [14](modules/14-production-labo.md), [12](modules/12-devis-packs-fidelite.md), [13](modules/13-factures-paiements.md) |
| D5 | `zip-upload-dialog.tsx` contient un caractère NUL : Git le traite comme un fichier binaire (`git diff` illisible). | [5](05-frontend.md) |
| D6 | Code mort : composants du modèle de départ (`chart-area-interactive.tsx`, `data-table.tsx`, `section-cards.tsx`, `nav-documents.tsx`), `MockPaymentGateway`, routes d'approbation de devis jamais appelées, colonnes jamais remplies (`approvedTreatmentPlanId`, `issued*Aligners`). | [5](05-frontend.md), [13](modules/13-factures-paiements.md), [11](modules/11-plans-de-traitement.md) |

## Comment corriger un point de cette liste

1. Lire le chapitre indiqué, section « Pièges connus ».
2. Suivre la recette [Recette 5 — Corriger un bug](07-recettes.md#recette-5--corriger-un-bug) ou donner le point à une IA avec le message « Corriger un bug » de [8. Travailler avec une IA](08-travailler-avec-une-ia.md).
3. Une fois corrigé et vérifié, supprimer la ligne de cette page dans le même commit.
