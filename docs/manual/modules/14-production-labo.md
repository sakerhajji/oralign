# 14. Production au labo

> **B tounsi :** Hedha el module mta3 l'atelier. El technicienne t9ayyed kol 7aja ta3melha 3la kol cas : modèles imprimés, aligneurs thermoformés, découpés, livrés, arcade b arcade w étape b étape. El admin ychouf kol chay fi « Pilotage » (journal, récap, avancement, écarts), w el dentiste yji-lou notification w e-mail ki el aligneurs yetlivrew.

## En bref

- Le labo déclare **quatre actes** de fabrication par cas : modèles imprimés (`model_printed`), aligneurs thermoformés (`aligner_thermoformed`), aligneurs découpés (`aligner_cut`), aligneurs livrés au praticien (`aligner_delivered`). Chaque saisie porte une **arcade** (supérieure, inférieure ou les deux) et une **plage d'étapes** (ex. étapes 1 à 6).
- Rôles (enum `UserRole` du code) : `technician` (la technicienne de l'atelier : elle ne voit que les écrans de production, jamais d'argent), `admin` et `super_admin` (tout, plus l'écran « Pilotage »). Le `dentist` ne voit pas ces écrans : il reçoit une notification dans l'application et un e-mail à chaque livraison.
- Une saisie ne s'efface jamais : on l'**annule** avec un motif (journal « append-only » = on ajoute des lignes, on ne les réécrit pas).
- La technicienne ne peut travailler que sur les **étapes débloquées** (tranches payées ou débloquées à la main par un admin). Un admin peut passer outre, avec une note, et la saisie apparaît dans « Écarts ».
- Une livraison du labo marque automatiquement les **lots d'étapes** du devis comme livrés (`QuoteStepBatch.status = delivered`) ; quand tous les lots sont livrés, la commande passe à `finished`.
- Objets principaux : `ProductionEvent` (une saisie, une arcade), `ProductionProgress` (compteurs par cas, recalculés), `ProductionNotice` (file d'envoi des notifications au praticien), `ProductionAdminDigest` (e-mail groupé aux admins). À côté : `AlignerDelivery`, le carnet du cabinet (aligneurs remis au patient).

## Les écrans

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Choix du mot de passe | `/onboarding/password` | `technician` (et tout compte avec mot de passe temporaire) | Première connexion : choisir son propre mot de passe. Tant que ce n'est pas fait, l'API refuse tout le reste. |
| File de production | `/dashboard/production` (`?tab=done`, `?q=`, `?page=`) | `technician`, admins | Onglets « En cours » / « Terminés », recherche par référence, patient ou praticien. Une carte par cas sur téléphone, un tableau à partir de `lg`. Page d'accueil de la technicienne. |
| Fiche de production | `/dashboard/production/[orderId]` | `technician`, admins | Bloc « Plan · Débloquées · Prochaine tranche », compteurs par acte et arcade, 4 boutons d'acte qui ouvrent le formulaire de déclaration, historique avec annulation. Un admin a aussi « Débloquer » sur les tranches verrouillées. |
| Dossier du cas | `/dashboard/production/[orderId]/dossier` | `technician`, admins | Lecture seule, sans aucune donnée financière : patient (nom, sexe, âge), consignes, photos, radios, scans 3D, plan approuvé (totaux, IPR, pièces jointes). |
| Ma journée | `/dashboard/production/ma-journee` (`?day=yesterday`) | `technician` (menu) ; admins par l'URL | Ce que j'ai saisi aujourd'hui ou hier (date de saisie), avec totaux par acte. |
| Pilotage | `/dashboard/production/pilotage?view=journal\|recap\|avancement\|ecarts\|notices` | `admin`, `super_admin` | Cinq onglets : Journal d'un jour, Récap d'une période (+ export CSV), Avancement par cas, Écarts, Notifications aux praticiens. |
| Panneau devis de la commande | `/dashboard/orders/[id]` (onglet devis) | admins | « Marquer livré » et « Débloquer » sur les lots d'étapes (passent par ce module). |
| Livraisons d'aligneurs (cabinet) | `/dashboard/orders/[id]` (détails de la commande) | `dentist` propriétaire, admins (`designer` en lecture) | Carnet des aligneurs remis au patient (`AlignerDelivery`). |
| Utilisateurs | `/dashboard/users` | admins | Créer un compte technicienne, lui donner un nouveau mot de passe temporaire. Voir [Comptes](15-comptes-patients-utilisateurs.md). |

<img src="../images/t-queue-phone.jpg" alt="La file de production de la technicienne sur téléphone." width="300">

*La file de production de la technicienne sur téléphone.*

<img src="../images/t-sheet-phone.jpg" alt="La fiche d'un cas pour déclarer les actes, sur téléphone." width="300">

*La fiche d'un cas pour déclarer les actes, sur téléphone.*

<img src="../images/a-pilotage-journal-desktop.jpg" alt="Pilotage, onglet Journal : le travail d'une journée." width="820">

*Pilotage, onglet Journal : le travail d'une journée.*

<img src="../images/a-pilotage-ecarts-desktop.jpg" alt="Pilotage, onglet Écarts." width="820">

*Pilotage, onglet Écarts.*

<img src="../images/a-pilotage-notices-desktop.jpg" alt="Pilotage, onglet Notifications : un bloc par livraison." width="820">

*Pilotage, onglet Notifications : un bloc par livraison.*

## Où est le code

Attention : les rapports de production sont dans `oralign-backend/src/production/reports/`. Le dossier `oralign-backend/src/reports/` est un **autre** module (rapports commerciaux : chiffre d'affaires, praticiens, packs, écran `/dashboard/reports`) ; il ne concerne pas la production.

### Backend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-backend/src/production/production.contract.ts` | LE contrat de l'API : codes d'erreur (`PRODUCTION_ERROR`), avertissements (`PRODUCTION_WARNING`), types d'écarts (`PRODUCTION_ANOMALY`), forme de chaque réponse. Figé : le frontend le recopie. |
| `oralign-backend/src/production/production.constants.ts` | Toutes les limites : étapes 1 à 200, quantité max 500, fenêtre d'annulation 24 h, recul 7 jours, essais d'envoi, statuts « production », clé anti-fuite `PRODUCTION_FORBIDDEN_KEY`. |
| `oralign-backend/src/production/production.rules.ts` | Règles pures d'une déclaration et d'une annulation (portes de la technicienne, avertissements, empreinte d'idempotence, droit d'annuler). |
| `oralign-backend/src/production/production-events.service.ts` | Écritures : `declare`, `declareWithin`, `declareBatchDelivery` (bouton « Marquer livré »), `cancel`. Une transaction, verrou sur la commande. |
| `oralign-backend/src/production/controllers/production.controller.ts` | Routes `/api/production/*` (technicienne + admins). |
| `oralign-backend/src/production/kernel/` | Noyau partagé : règle de la file (`queue-rule.ts`), totaux prévus (`planned-totals.ts`), compteurs (`progress.ts`), plages d'étapes (`step-ranges.ts`), garde anti-fuite (`leak-guard.ts`), noms de téléchargement. |
| `oralign-backend/src/production/production-state.ts` | Ce qu'on déduit d'une commande chargée : arcades traitées, étapes débloquées, bloc « release », recalcul de `ProductionProgress`. |
| `oralign-backend/src/production/batch-coverage.ts` | Quelles étapes d'un lot comptent, par arcade (coupées au total du plan approuvé). |
| `oralign-backend/src/production/production-batch-projection.ts` | Passe les lots à `delivered` (ou les remet `unlocked`) selon les livraisons ; démarre la couverture ; clôt le cas. `lockProductionOrder`. |
| `oralign-backend/src/production/batch-unlock.ts` | LE seul endroit qui débloque un lot (paiement, échéance annulée, déblocage manuel avec motif). |
| `oralign-backend/src/production/production-outbox.ts` | Écrit les notifications à envoyer (praticien) et l'e-mail groupé admin, dans la transaction de la saisie. |
| `oralign-backend/src/production/notifications/` | Envoi : `production-notice.dispatcher.ts` (balayage toutes les 60 s), `.store.ts`, `.rules.ts` (essais, corrections), `.renderer.ts` (texte), canaux `in-app.channel.ts` et `email.channel.ts`, e-mail groupé admin `admin-digest.*`. |
| `oralign-backend/src/production/production-queue.service.ts`, `production-sheet.service.ts`, `production-dossier.service.ts`, `production-my-day.service.ts`, `production-files.service.ts` | Lectures : file, fiche, dossier, ma journée, fichiers. |
| `oralign-backend/src/production/production-order-gate.ts` | Contrôle d'accès des lectures `production/orders/:orderId/*` (404 ou 403 `ORDER_NOT_IN_PRODUCTION`). |
| `oralign-backend/src/production/reports/` | Pilotage : `production-admin.controller.ts`, résumé (`production-summary.*`), avancement (`production-progress.*`), écarts (`production-anomalies.rules.ts` + `.service.ts`), CSV (`production-export.*`), notifications (`production-notices.*`). |
| `oralign-backend/src/common/access/order-access.policy.ts` | `productionReadScope`, `assertCanReadForProduction`, `canProduce` : la règle d'accès séparée pour la production. |
| `oralign-backend/src/common/access/caller.ts` | `PRODUCTION_ROLES`, `isTechnician`, `ADMIN_ROLES`. |
| `oralign-backend/src/auth/guards/password-change.guard.ts` | Refuse tout (403 `PASSWORD_CHANGE_REQUIRED`) tant que le mot de passe temporaire n'est pas changé. |
| `oralign-backend/src/notifications/listeners/notifications.listener.ts` + `production-act-notices.ts` | Cloche des admins quand une technicienne déclare ou annule. |
| `oralign-backend/src/quotations/services/quotation-payment-plan.service.ts` | `deliverBatch` (« Marquer livré ») et `unlockBatch` (déblocage manuel), qui appellent ce module. |
| `oralign-backend/src/aligner-deliveries/` | Carnet cabinet → patient (`AlignerDelivery`) : règles pures, service, contrôleur. |
| `oralign-backend/src/orders/services/upload-slot.ts` | `labZipFileName` : noms des fichiers dans le ZIP du labo (gauche/droite). |
| `oralign-backend/src/scripts/create-demo-technician.ts`, `rebuild-production-progress.ts`, `import-production-history.ts` | Scripts (voir plus bas). |
| `oralign-backend/prisma/migrations/20261125000000_production_enums`, `20261125000001_production_module`, `20261128000000/1_production_admin_notices*` | Migrations du module (dont les `CHECK` SQL écrits à la main). |

### Frontend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-frontend/src/app/dashboard/production/page.tsx` + `queue-content.tsx` | Page « File de production ». |
| `oralign-frontend/src/app/dashboard/production/[orderId]/case-sheet-content.tsx` | Fiche de production (boutons d'acte, historique). |
| `oralign-frontend/src/app/dashboard/production/[orderId]/dossier/dossier-content.tsx` | Dossier du cas. |
| `oralign-frontend/src/app/dashboard/production/ma-journee/my-day-content.tsx` | Ma journée. |
| `oralign-frontend/src/app/dashboard/production/pilotage/pilotage-content.tsx` | Pilotage (les 5 onglets). |
| `oralign-frontend/src/components/production/declare-form.tsx` | Formulaire de déclaration + étape de confirmation des avertissements. |
| `oralign-frontend/src/components/production/production-overlay.tsx` | Feuille du bas sur téléphone, feuille latérale ou dialogue à partir de `md`. |
| `oralign-frontend/src/components/production/cancel-dialog.tsx` | Annuler une saisie (motif, choix des arcades). |
| `oralign-frontend/src/components/production/case-sheet.tsx`, `release-summary.tsx`, `act-progress.tsx`, `queue-list.tsx`, `declaration-list.tsx` | En-tête de cas, bloc « release », barres d'avancement, file, historique. |
| `oralign-frontend/src/components/production/batch-delivery-button.tsx` | « Marquer livré » et « Débloquer » (panneau devis et fiche). |
| `oralign-frontend/src/components/production-admin/` | Vues du Pilotage : `journal-view.tsx`, `recap-view.tsx`, `progress-view.tsx`, `anomalies-view.tsx`, `notices-view.tsx`, `notice-groups.ts`, `export-csv.tsx`, `pilotage-state.ts` (état dans l'URL), `parts.tsx`. |
| `oralign-frontend/src/lib/types/production.ts` | Copie un pour un du contrat backend. |
| `oralign-frontend/src/lib/production/` | Copies des limites (`limits.ts`), textes d'erreur (`errors.ts`), avertissements (`warnings.ts`), arcades. |
| `oralign-frontend/src/lib/api/production.service.ts` | Appels HTTP, clé d'idempotence (`newIdempotencyKey`). |
| `oralign-frontend/src/lib/hooks/use-production.ts`, `use-production-admin.ts` | Hooks TanStack Query (clés, rafraîchissement toutes les 30 s). |
| `oralign-frontend/src/lib/hooks/use-onboarding.ts` | `TECHNICIAN_HOME`, `isTechnicianRoute` : où la technicienne atterrit et ce qu'elle a le droit d'ouvrir. |
| `oralign-frontend/src/components/app-sidebar.tsx` | Menus `NAV_TECHNICIAN` et `NAV_PRODUCTION_ADMIN`. |
| `oralign-frontend/src/lib/i18n/dict.production-domain.ts`, `dict.production-admin-domain.ts` | Textes FR + EN (écrans atelier, Pilotage). |
| `oralign-frontend/src/components/orders/aligner-deliveries-panel.tsx` | Panneau du carnet de livraisons cabinet (textes sous `alignerDeliveries` dans `dict.treatment-domain.ts`). |

## Les données

Voir aussi [Base de données](../03-base-de-donnees.md). Tout est dans `oralign-backend/prisma/schema.prisma` (section « LAB PRODUCTION »).

**`ProductionEvent`** : une saisie, pour **une seule arcade**. « Les deux arcades » = deux lignes avec le même `declarationId`.

| Champ | Sens |
|---|---|
| `orderId` | Le cas (`DentalOrder`). Relation `Restrict` : un cas qui a des saisies ne peut pas être purgé. |
| `declarationId` | Partagé par les 1 ou 2 lignes d'un même envoi du formulaire (une notification, une annulation commune possible). |
| `type` | `ProductionEventType` : `model_printed`, `aligner_thermoformed`, `aligner_cut`, `aligner_delivered`. |
| `arch` | `ProductionArch` : `upper` ou `lower`. |
| `stepFrom`, `stepTo` | Plage d'étapes, bornes incluses. Liées aux **numéros** d'étape, jamais à un `QuoteStepBatch` (les lots sont recréés quand on refait le devis). |
| `quantity` | Par arcade. Par défaut `stepTo - stepFrom + 1` ; peut différer (avertissement). Sert à la consommation, pas aux compteurs. |
| `performedAt` | Quand l'acte a eu lieu (saisi en heure de Tunis, stocké en UTC). |
| `createdAt` | Quand la saisie a été faite. La fenêtre d'annulation de 24 h et « Ma journée » utilisent ce champ. |
| `createdById`, `createdByName`, `createdByRole` | Auteur (le nom est copié pour survivre à la suppression du compte). |
| `deliveredTo`, `deliveredToName` | Seulement pour une livraison : `practitioner`, `courier` ou `patient` (+ nom libre). |
| `note`, `warnings` | Note libre ; codes d'avertissement confirmés (voir plus bas). |
| `origin` | `declared` (saisi dans le module) ou `legacy_batch` (importé de l'historique : jamais de notification, jamais d'écart, ne compte pas dans le journal). |
| `idempotencyKey` | Clé envoyée par le client ; un renvoi avec la même clé rend les lignes d'origine. |
| `notifiedAt` | Première fois qu'un canal a atteint le praticien (résumé seulement). |
| `cancelledAt`, `cancelledById`, `cancelledByName`, `cancelReason` | Annulation. Le motif n'est jamais montré au praticien. |

Index uniques : `(declarationId, arch)` et `(createdById, idempotencyKey, arch)`. Contraintes SQL écrites à la main dans la migration `20261125000001_production_module` : étapes et quantité (1 à 500), destinataire présent si et seulement si `type = 'aligner_delivered'`, motif présent si et seulement si annulée.

**`ProductionProgress`** : une ligne par cas qui a des saisies. 8 compteurs (`printedUpper`, `printedLower`, `thermoformedUpper`, …, `deliveredLower`) = nombre d'**étapes distinctes** couvertes par les saisies non annulées, plus `firstActionAt` / `lastActionAt`. C'est une **projection** : recalculée en entier à chaque saisie ou annulation, jamais incrémentée.

**`ProductionNotice`** : la file d'envoi (« outbox ») des notifications au praticien. Une ligne par déclaration de livraison et par canal (`in_app`, `email`), `kind` = `delivered` ou `correction`. `status` : `pending`, `sending`, `sent`, `failed`, `skipped` (+ `skipReason` : `not_configured`, `no_recipient`, `cancelled_before_send`, `original_not_sent`). `dedupeKey` unique, `attempts`, `lastError`, `notBefore` (délai de grâce), `recipientAddress`, `sentAt`.

**`ProductionAdminDigest`** : la file de l'e-mail groupé envoyé aux admins sur les actes d'une technicienne. Une ligne `pending` au plus par cas (index unique partiel `ProductionAdminDigest_open_order_key`, créé en SQL), `eventIds` cumulés, `sentToIds` (admins déjà servis).

**Champs ailleurs utilisés par ce module :**

- `User.mustChangePassword`, `temporaryPasswordIssuedAt`, `temporaryPasswordIssuedById` : mot de passe temporaire et qui l'a remis.
- `UserRole.technician` (frontend : `UserRole.TECHNICIAN`).
- `QuoteStepBatch` : `status` (`BatchStatus` : `locked` → `unlocked` → `delivered`), `unlockSource` (`payment`, `installment_cancelled`, `manual`), `unlockReason`, `deliveredByProduction` (vrai quand c'est ce module qui l'a livré). Voir [Devis, packs](12-devis-packs-fidelite.md).
- `TreatmentPlan.totalUpperAligners` / `totalLowerAligners` : le « total prévu » par arcade (obligatoire pour envoyer le plan, voir [Plans de traitement](11-plans-de-traitement.md)).
- `Notification.type` : `production_delivered`, `production_delivery_cancelled` (praticien), `production_act_declared`, `production_act_cancelled` (admins).
- `AlignerDelivery` : `fromAligner`, `toAligner`, `quantity`, `deliveredAt` (date seule), auteur. Une seule série 1..`DentalOrder.totalAligners` par commande. Unique `(orderId, fromAligner)`, relation `Restrict`.

## Comment ça marche

### 1. Le compte technicienne

1. Un admin crée le compte dans `/dashboard/users` avec le rôle technicienne. Le compte est créé déjà vérifié et approuvé, avec un mot de passe temporaire et `mustChangePassword = true` (`oralign-backend/src/users/services/user.service.ts`).
2. À la première connexion, le frontend l'envoie sur `/onboarding/password` (`nextOnboardingPath` dans `use-onboarding.ts`). Côté API, `PasswordChangeGuard` refuse tout avec 403 `PASSWORD_CHANGE_REQUIRED`, sauf `GET /users/me` et `POST /auth/change-password`.
3. Après le changement, elle atterrit sur `/dashboard/production` (`landingPathFor`). Si elle ouvre une autre page du tableau de bord, la garde du layout la renvoie à la file (`isTechnicianRoute` : tout `/dashboard/production/*` sauf `pilotage`).
4. Mot de passe oublié : un admin lui donne un nouveau mot de passe temporaire (`POST /users/:id/temporary-password`, comptes technicienne seulement, sinon 409 `TEMPORARY_PASSWORD_TECHNICIAN_ONLY`). Les sessions ouvertes sont révoquées.

La technicienne n'a **jamais** accès aux routes des commandes, devis, paiements : `OrderAccessPolicy.scope()` la refuse. Elle passe uniquement par les routes `/api/production/*`, qui renvoient des formes sans argent, sans téléphone, sans adresse, sans chemin de fichier.

### 2. Quels cas sont « à fabriquer » (la file)

Règle unique dans `kernel/queue-rule.ts` (décision du propriétaire D3). Un cas est dans « En cours » si :

- il n'est pas supprimé, **et**
- son statut est `paid`, `fabrication`, `ready_to_ship` ou `shipped` (`PRODUCTION_STATUSES`), **ou** il est encore en phase de paiement (pas `draft`, `finished`, `canceled`/`cancelled`, `rejected`) et son devis a au moins un lot `unlocked` ou `delivered`.

« Terminés » = cas avec au moins une saisie vivante qui ne remplissent plus la règle. Pour la technicienne, seulement ceux où quelqu'un a saisi dans le module (`origin = declared`). Elle peut **lire** un cas de son historique, mais pas y déclarer. Personne (même un admin) ne déclare sur un cas `draft`, `canceled`, `cancelled` ou `rejected`.

### 3. Quelles étapes sont débloquées

Calcul dans `releasedSteps` (`production.rules.ts`) et `releaseSummaryOf` (`production-state.ts`) :

- **Devis avec lots d'étapes** (pack limité) : union des lots `unlocked` et `delivered`. Une étape hors de tout lot n'est pas débloquée.
- **Pack illimité** (ex. « Intégral ») : ses lots sont des marqueurs de paiement (`[1,1]`, `[2,2]`…), pas des étapes. Toutes les étapes sont débloquées dès qu'un lot est débloqué ou que le devis est payé ; aucune avant.
- **Sans lots** : toutes les étapes si le devis est payé ou si le cas est dans un statut de production ; aucune sinon.

Chaque lot est **coupé au total du plan approuvé** par arcade (`batch-coverage.ts`) : si le pack va jusqu'à 30 et que le plan approuvé prévoit 20 en haut, les étapes 21 à 30 n'existent pas en haut. Un total provisoire (pack ou nombre d'aligneurs du cas) ne coupe rien.

L'écran affiche : « Plan 1→7 · Débloquées 1→4 · Prochaine tranche 5→7 » ou « Aucune tranche débloquée ».

### 4. Déclarer un acte

```mermaid
sequenceDiagram
    participant T as Technicienne (téléphone)
    participant F as declare-form.tsx
    participant API as POST /api/production/events
    participant DB as Postgres (1 transaction)
    T->>F: choisit l'acte, l'arcade, les étapes
    F->>API: corps + en-tête Idempotency-Key
    API->>DB: verrou FOR UPDATE sur la commande
    API->>DB: même clé déjà utilisée ? alors renvoie les lignes d'origine
    API->>API: portes (étapes débloquées, total approuvé) + avertissements
    API-->>F: 409 PRODUCTION_CONFIRM_REQUIRED (liste d'avertissements)
    F->>API: renvoi avec confirmWarnings + note (même clé)
    API->>DB: 1 ou 2 ProductionEvent + recalcul ProductionProgress
    API->>DB: si livraison : projection des lots + 2 ProductionNotice
    API->>DB: si technicienne : ajout au ProductionAdminDigest
    API-->>F: 201 (lignes, compteurs, sheetVersion)
    API--)API: après commit : événement production.actDeclared (cloche admins)
```

Dans l'ordre (`ProductionEventsService.declareWithin`) :

1. **Clé d'idempotence** obligatoire (en-tête `Idempotency-Key`, 8 à 128 caractères `A-Z a-z 0-9 _ -`). Le formulaire garde la même clé tant que la saisie ne change pas (hors note et confirmations) : un double clic ou un renvoi après coupure réseau ne crée rien de plus. Même clé pour une autre saisie = 409 `PRODUCTION_IDEMPOTENCY_KEY_REUSED`.
2. **Verrou** `SELECT … FOR UPDATE` sur la commande (`lockProductionOrder`) : deux saisies du même cas passent l'une après l'autre.
3. **Accès** : `canProduce` (règle de la file pour la technicienne). Sinon 409 `ORDER_NOT_IN_PRODUCTION`.
4. **Plage** valide (400 `INVALID_STEP_RANGE`) et **date** autorisée (400 `PERFORMED_AT_OUT_OF_RANGE`) : pas plus de 2 minutes dans le futur, pas avant la création de la commande, et pour la technicienne pas plus de 7 jours en arrière (calendrier de Tunis). Sans date envoyée, c'est l'heure du serveur.
5. **Portes de la technicienne** (`assertTechnicianGates`) : une étape au-dessus du total du plan **approuvé** = 400 `STEP_BEYOND_PLANNED_TOTAL` ; une étape non débloquée = 409 `STEPS_NOT_RELEASED` (message neutre, sans montant).
6. **Avertissements** (`rowWarnings`), à confirmer avec une **note** obligatoire :

| Code | Quand |
|---|---|
| `previous_stage_missing` | L'acte précédent ne couvre pas ces étapes (découpé sans thermoformage…). |
| `already_declared` | Déjà déclaré pour cet acte et cette arcade (réimpression, nouvelle découpe, seconde livraison). |
| `quantity_differs` | Quantité ≠ nombre d'étapes. |
| `beyond_planned_total` | Au-delà du total prévu (provisoire pour tous ; approuvé pour un admin seulement). |
| `arch_not_treated` | L'arcade n'est pas traitée dans ce cas. |
| `steps_not_released` | **Admin seulement** : étapes pas encore débloquées. C'est la dérogation de l'admin ; elle est gardée sur la ligne et listée dans « Écarts ». |

   Non confirmé = 409 `PRODUCTION_CONFIRM_REQUIRED` avec la liste ; confirmé sans note = 400 `NOTE_REQUIRED`.
7. **Écriture** des lignes (une par arcade), recalcul de `ProductionProgress`.
8. Si c'est une **livraison** : projection des lots (section 7) et deux notifications en attente (section 8).
9. Si l'auteur est une **technicienne** : ajout à l'e-mail groupé des admins, puis, après validation de la transaction, une ligne de cloche par admin. Les actes déclarés par un admin ne préviennent personne.

### 5. Annuler une saisie

`PATCH /api/production/events/:id/cancel` avec `reason` (3 à 500 caractères) et `alsoSibling` (annuler aussi l'autre arcade de la même déclaration).

- La technicienne n'annule que **ses** saisies (403 `CANCEL_NOT_OWN_EVENT`) et seulement pendant **24 h** après `createdAt` (403 `CANCEL_WINDOW_PASSED`). Un admin annule n'importe quelle ligne, à tout moment, y compris l'historique importé.
- La ligne reste dans l'historique, barrée, avec le motif. Annuler une ligne déjà annulée ne change rien (réponse identique, le motif n'est jamais réécrit).
- Les compteurs sont recalculés. Pour une livraison : les lots sont re-projetés (un lot livré par la production peut redevenir `unlocked`) et les notifications sont revues (section 8).

### 6. Total prévu et avancement

« Total prévu » par arcade traitée (`kernel/planned-totals.ts`), du meilleur au moins bon :

1. total de l'arcade dans le **dernier plan approuvé** (définitif) ;
2. sinon `maxStepsPerArch` du pack du devis (si le pack n'est pas illimité) — provisoire ;
3. sinon `DentalOrder.totalAligners` — provisoire ;
4. sinon inconnu (l'écran dit « X livrés à ce jour »).

Une arcade non traitée affiche « — ». Les compteurs comptent des étapes distinctes : livrer deux fois l'étape 3 compte 1, pas 2. La consommation du Pilotage, elle, additionne les quantités (une plaque par aligneur thermoformé, un modèle par impression).

### 7. Livraisons et lots d'étapes (projection)

> **B tounsi :** Ntebeh : el livraison mta3 el labo heya elli t9oul el lot « livré », mouch el admin b yeddou. Ki kol el lots yweliw livrés, el commande t3adi `finished` wa7adha. Ma tbadel chay fi `QuoteStepBatch` direct fi el base.

`projectBatches` (`production-batch-projection.ts`) est appelé à chaque livraison, à chaque annulation de livraison, et quand un lot est débloqué (paiement, modification du devis, déblocage manuel) :

- un lot `unlocked` dont les étapes (coupées au total approuvé, sur **chaque** arcade traitée) sont toutes livrées passe `delivered` avec `deliveredByProduction = true` ;
- un lot livré par la production qui n'est plus couvert (livraison annulée) revient `unlocked`, sauf si le cas est déjà `finished` (l'écart `batch_kept_after_cancel` le signale) ; un lot livré « à l'ancienne » n'est jamais touché ;
- le premier lot livré démarre la fenêtre de couverture du cas (`coverageStartedAt`, voir [Commandes](10-commandes.md)) ;
- quand **tous** les lots sont livrés, la commande passe à `finished` ;
- un lot `locked` n'est jamais livré ; un pack illimité n'est jamais projeté.

Le bouton admin **« Marquer livré »** (`POST /api/quotations/:quotationId/step-batches/:batchId/deliver`) :

- pack limité : il ouvre le formulaire de livraison de la production, pré-rempli avec ce que le lot demande encore ; côté serveur, `declareBatchDelivery` crée une vraie déclaration `aligner_delivered`. 409 `BATCH_NEEDS_NO_DELIVERY` si le lot est entièrement au-delà du plan et qu'aucune livraison n'existe encore ; 409 `PRODUCTION_CONFIRM_REQUIRED` si certaines étapes sont déjà livrées (utiliser alors le formulaire) ;
- pack illimité : confirmation, puis le lot est passé `delivered` directement et le praticien est prévenu par l'ancienne notification `batch_delivered`.

Le bouton **« Débloquer »** (`POST /api/quotations/:quotationId/step-batches/:batchId/unlock`, motif obligatoire 3 à 500 caractères) libère un lot sans paiement : l'échéance reste due, le praticien n'est pas prévenu, l'action est journalisée (`batch_unlocked`, source `manual`).

### 8. Notifications au praticien

```mermaid
stateDiagram-v2
    [*] --> pending: livraison déclarée (+10 min)
    pending --> sending: balayage (60 s)
    sending --> sent: canal accepté
    sending --> failed: erreur (nouvel essai 1, 5, 15, 60 min)
    failed --> sending: essai suivant (5 essais max)
    sending --> skipped: pas de SMTP / pas d'adresse
    pending --> skipped: livraison annulée avant l'envoi
    failed --> pending: « Relancer » (admin)
    skipped --> pending: « Relancer » (si not_configured / no_recipient)
```

- Chaque livraison crée **deux** lignes `ProductionNotice` (`in_app` puis `email`) dans la même transaction, dues après le délai de grâce `PRODUCTION_NOTICE_DELAY_MINUTES` (10 min par défaut). Une livraison annulée pendant ce délai ne part jamais.
- `ProductionNoticeDispatcher` balaie toutes les 60 s (premier passage 15 s après le démarrage), réserve les lignes dues avec `FOR UPDATE SKIP LOCKED` (sûr même avec plusieurs instances), compose le texte **au moment de l'envoi** et marque `sent` seulement si le canal a vraiment accepté.
- Contenu : arcades, étapes, quantité, date et heure de Tunis, destinataire, puis par arcade traitée « livraison partielle : X sur Y, reste Z », « livraison complète » ou « X livrés à ce jour ». Jamais de montant, jamais le motif d'annulation.
- L'e-mail part à l'adresse du **compte** du praticien, dans sa langue (`preferredLanguage`). SMTP non configuré = `skipped` / `not_configured` (pas `sent`).
- Échec : nouvel essai après 1, 5, 15 puis 60 minutes ; après 5 échecs la ligne reste `failed` et tous les admins reçoivent un message système avec un lien vers `?view=notices`. Une ligne restée `sending` plus de 10 minutes (serveur redémarré) repasse `failed` avec l'erreur `interrupted`.
- Annulation d'une livraison : si toutes les arcades de la déclaration sont annulées, les notifications encore en attente passent `skipped` / `cancelled_before_send`. Pour chaque canal déjà parti, une notification `correction` est créée (envoyée seulement si l'original a bien été envoyé, sinon `original_not_sent`).

### 9. Notifications aux admins

- Une ligne de cloche par admin actif et par déclaration d'une technicienne (`production_act_declared`), une autre en cas d'annulation (`production_act_cancelled`). Lien : `/dashboard/production/[orderId]`. Jamais la note ni le motif.
- Un **e-mail groupé** par cas : la première saisie ouvre une fenêtre de `PRODUCTION_ADMIN_DIGEST_MINUTES` (10 min par défaut) ; les saisies suivantes du même cas s'y ajoutent ; à l'échéance, un e-mail par admin, dans sa langue, sans les saisies annulées entre-temps. Pas d'e-mail pour une annulation.

### 10. Le Pilotage (admins)

Tout l'état est dans l'URL (`pilotage-state.ts`) : `view`, `day`, `period` (`thisMonth`, `lastMonth`, `month` + `month=YYYY-MM`, `custom` + `from`/`to`), `kind`, `q`, `state`, `status`, `page`. Les jours sont des jours du calendrier de Tunis, bornes incluses, 366 jours au plus (sinon 400 `INVALID_DATE_RANGE`).

| Onglet (`view=`) | Ce qu'il montre | Source |
|---|---|---|
| Journal (`journal`) | Un jour (flèches, « Aujourd'hui ») : totaux des 4 actes, consommation théorique (plaques, modèles), « Par cas », « Par personne », les saisies du jour dans l'ordre (`performedAt`), les saisies annulées à part. Export CSV du jour. | `GET /production/admin/summary?from=J&to=J` |
| Récap (`recap`) | Une période : totaux, consommation, graphique par jour, « Jour par jour », « Par personne », « Par cas ». Export CSV. | `GET /production/admin/summary` (mode `recap`) |
| Avancement (`avancement`) | Chaque cas : prévu, fait par acte et arcade, reste, début / dernier acte, « En file », « Livraison complète ». Filtre Tous / En production / Terminés + recherche. | `GET /production/admin/progress` |
| Écarts (`ecarts`) | Les anomalies de la période (tableau ci-dessous), filtre par type, liens vers la fiche, la commande ou les notifications. | `GET /production/admin/anomalies` |
| Notifications (`notices`) | La file d'envoi au praticien : un bloc par livraison avec ses deux canaux, statut (icône + mot), erreur traduite en mots simples, « Relancer », « Supprimer ». | `GET /production/admin/notices` |

Seules comptent dans Journal/Récap les saisies **non annulées**, **saisies dans le module** (`origin = declared`) et dont `performedAt` tombe dans la période.

Types d'écarts (`PRODUCTION_ANOMALY`, calculés à la lecture dans `production-anomalies.rules.ts`) :

| Code | Libellé | Sens |
|---|---|---|
| `stage_skipped` | Étape sautée | Un acte couvre des étapes que l'acte précédent ne couvre pas. |
| `duplicate_declaration` | Saisie en double | `already_declared` confirmé. |
| `unreleased_delivery` | Saisi avant déblocage | N'importe quel acte confirmé avec `steps_not_released` (le nom historique dit « delivery »). |
| `confirmed_warning` | Avertissement confirmé | Les autres avertissements confirmés. |
| `cancelled_event` | Saisie annulée | Seul endroit où l'on voit le motif. |
| `notice_failed` | Notification en échec | 5 échecs. |
| `notice_skipped` | Notification non envoyée | `not_configured` ou `no_recipient`. |
| `finished_incomplete` | Terminé, livraison incomplète | Cas `finished` alors qu'une arcade n'est pas entièrement livrée. |
| `planned_total_unknown` | Total prévu inconnu | Aucune source de total pour une arcade traitée. |
| `coverage_started_by_cancelled_delivery` | Couverture démarrée par une livraison annulée | Vérifier la date de début de couverture. |
| `batch_kept_after_cancel` | Lot resté livré | Livraison annulée sur un cas déjà terminé. |

Erreurs d'envoi traduites (`noticeErrorKind` dans `notice-groups.ts`) : `interrupted` (redémarrage), `auth` (535, identifiants SMTP), `blocked` (554, anti-spam), `full` (552, boîte pleine), `recipient` (550/5.1.x, adresse inconnue), `network` (`ETIMEDOUT`…), `temporary` (4xx). Le texte brut reste affiché dessous.

**Relancer** (`POST …/notices/:id/retry`) : accepté pour `failed`, ou `skipped` à cause de `not_configured` / `no_recipient` ; remet `attempts` à 0 et déclenche un balayage. Sinon 409 `NOTICE_NOT_RETRYABLE`.
**Supprimer** (`DELETE …/notices/:id`) : n'importe quel statut, suppression définitive. Une notification en attente ne partira jamais ; une en cours d'envoi peut encore arriver ; une annulation ultérieure de la livraison n'enverra pas de correction sur ce canal.

### 11. Le carnet de livraisons du cabinet (`AlignerDelivery`)

Ce n'est **pas** la même chose que la livraison du labo :

- `aligner_delivered` (production) = le labo remet les aligneurs au praticien ;
- `AlignerDelivery` = le praticien note les aligneurs remis au patient.

Règles (`aligner-delivery.rules.ts`, service sous verrou `FOR UPDATE` sur la commande) : une seule série 1..`DentalOrder.totalAligners` (le total est saisi avec la première livraison), plages contiguës sans chevauchement (409), trous permis, lignes jamais modifiées ni supprimées, pas sur un brouillon ni un cas annulé ou refusé, ne change jamais le statut de la commande. La première remise démarre aussi la fenêtre de couverture. Écrivent : le praticien propriétaire et les admins ; le designer lit ; la technicienne n'y a pas accès.

**Noms dans le ZIP du labo** (`labZipFileName` dans `orders/services/upload-slot.ts`) : les dossiers des photos latérales suivent la convention « miroir » de la clinique (`left_photo` → « PHOTO DENTS DROITE », `right_photo` → « PHOTO DENTS GAUCHE », dans `order-export.service.ts`). Les morceaux internes qui disaient le côté inverse dans le nom de fichier sont retirés ; les préfixes utiles (STL haut/bas, profil) restent. Ne pas changer ce sens sans l'accord de la clinique.

### 12. Les scripts

Lancés dans le conteneur backend (voir [Installation et outils](../02-installation-et-outils.md)) :

| Commande | Ce qu'elle fait |
|---|---|
| `docker compose exec backend node dist/src/scripts/create-demo-technician` (`npm run create-demo-technician`) | Crée ou réinitialise un compte technicienne de démonstration (vérifié, approuvé, mot de passe temporaire). Refuse `NODE_ENV=production` sans `--force`. Variables : `DEMO_TECHNICIAN_EMAIL`, `DEMO_TECHNICIAN_NAME`, `DEMO_TECHNICIAN_PASSWORD`. |
| `docker compose exec backend node dist/src/scripts/rebuild-production-progress` (`npm run production:rebuild-progress`) | Recalcule `ProductionProgress` de tous les cas depuis les saisies. Idempotent, sans danger pendant le travail de l'atelier (pages de 200 cas verrouillés, `PRODUCTION_SCRIPT_PAGE_SIZE`). |
| `docker compose exec backend node dist/src/scripts/import-production-history` (`npm run production:import-history`) | Import unique au lancement du module : chaque lot déjà livré « à l'ancienne » devient des saisies `aligner_delivered` d'origine `legacy_batch` (auteur « Historique »). Saute les packs illimités. Idempotent (une ligne déjà importée, même annulée, n'est pas recréée). À vérifier : s'il a déjà été lancé sur le serveur de production. |

Les variantes `:dev` (`ts-node`) existent pour un lancement hors conteneur. Sur le VPS, utiliser le fichier compose de production (voir [Déploiement](../06-deploiement.md)).

Attention : la pile Docker locale tourne aussi avec `NODE_ENV=production` (valeur par défaut de `docker-compose.yml` et de `.env.docker.example`). `create-demo-technician` y refuse donc de tourner sans `--force`, et avec `--force` il n'affiche aucun mot de passe : soit passer `-e DEMO_TECHNICIAN_PASSWORD=<mot de passe de test>` à `docker compose exec`, soit créer le compte depuis `/dashboard/users`.

## API

Préfixe global `/api`. « Admins » = `admin` et `super_admin` (le `super_admin` passe toutes les gardes de rôle).

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `/production/queue?tab=active\|done&search=&page=&limit=` | technician, admins | File de production. |
| GET | `/production/my-day?day=today\|yesterday` | technician, admins | Mes saisies du jour (par `createdAt`) et totaux. |
| GET | `/production/orders/:orderId` | technician, admins | Fiche de production (compteurs, étapes débloquées, historique, `canDeclare`, fenêtre de dates). |
| GET | `/production/orders/:orderId/dossier` | technician, admins | Dossier sans finances. |
| GET | `/production/orders/:orderId/files/:fileId/download?variant=` | technician, admins | Fichier du cas (nom neutre `<catégorie>-<NNN>`). |
| GET | `/production/orders/:orderId/plan/attachments/:attachmentId/download` | technician, admins | Pièce jointe du plan approuvé. |
| GET | `/production/orders/:orderId/plan/movement-table-image`, `…/dental-table-image` | technician, admins | Images du plan approuvé. |
| POST | `/production/events` + en-tête `Idempotency-Key` | technician, admins | Déclarer un acte (201). |
| PATCH | `/production/events/:id/cancel` | technician, admins | Annuler (motif, `alsoSibling`). |
| GET | `/production/admin/summary?from=&to=` | admins | Journal (`from = to`) ou récap. |
| GET | `/production/admin/progress?state=all\|active\|done&search=&page=` | admins | Avancement par cas. |
| GET | `/production/admin/anomalies?from=&to=` | admins | Écarts de la période. |
| GET | `/production/admin/export.csv?from=&to=&format=detail\|daily` | admins | CSV (UTF-8 avec BOM, séparateur `;`, fin de ligne CRLF, s'ouvre dans Excel français). |
| GET | `/production/admin/notices?status=&exhausted=&page=` | admins | File d'envoi au praticien. |
| POST | `/production/admin/notices/:id/retry` | admins | Relancer une notification. |
| DELETE | `/production/admin/notices/:id` | admins | Supprimer une notification (204). |
| POST | `/quotations/:quotationId/step-batches/:batchId/unlock` | admins | Débloquer un lot sans paiement (motif). |
| POST | `/quotations/:quotationId/step-batches/:batchId/deliver` | admins | « Marquer livré » (passe par la production). |
| POST | `/users/:id/temporary-password` | admin | Nouveau mot de passe temporaire (technicienne seulement). |
| POST | `/auth/change-password` | tout compte connecté | Choisir son mot de passe (ouvert même avec `mustChangePassword`). |
| GET / POST / PATCH | `/orders/:orderId/aligner-deliveries` (+ `PATCH …/total`) | lecture : dentist, admins, designer ; écriture : dentist propriétaire, admins | Carnet cabinet → patient. |

## Règles à ne pas casser

1. **Rien d'argent pour la technicienne.** Aucune clé d'une réponse qu'elle peut lire ne doit ressembler à `fee|price|amount|payment|invoice|gift|proof|relativePath|publicToken|installment|phone|email|address` (`PRODUCTION_FORBIDDEN_KEY`, `production.constants.ts`). Le test `production.leak-guard.spec.ts` sérialise chaque réponse et échoue sinon. Ne jamais lui ouvrir `OrderAccessPolicy.scope()` ni `GET /orders/:id`.
2. **Journal append-only.** On n'efface ni ne modifie une saisie ; seules les colonnes d'annulation (une fois) et `notifiedAt` changent. Contrainte SQL `ProductionEvent_cancel_check`. Fichier : `production-events.service.ts`.
3. **Toujours verrouiller la commande d'abord.** Chaque écrivain de l'état de production (saisie, annulation, projection, scripts) prend `SELECT … FOR UPDATE` sur `DentalOrder` avant de lire. Les crochets de déblocage verrouillent échéance → devis → commande. Fichier : `production-batch-projection.ts` (`lockProductionOrder`), `batch-unlock.ts`.
4. **`ProductionProgress` se recalcule, ne s'incrémente jamais.** Recalcul complet sous le verrou (`writeProgress` dans `production-state.ts`) ; le script de reconstruction utilise la même fonction.
5. **Les étapes, pas les lots.** Les saisies sont liées aux numéros d'étape, jamais à un `QuoteStepBatch.id` : les lots sont supprimés et recréés quand le devis change.
6. **Un lot n'est livré que par la projection** (sauf pack illimité). Ne pas écrire `status = delivered` à la main ; un lot `locked` n'est jamais livré. Fichier : `production-batch-projection.ts`.
7. **Pack illimité jamais projeté.** Ses lots `[1,1]`, `[2,2]` sont des marqueurs de paiement : une livraison de l'étape 1 clôturerait le cas. Fichiers : `production-batch-projection.ts`, `production.rules.ts` (`releasedSteps`).
8. **Coupure au plan approuvé, symétrique.** Livraison, retour arrière, écart `batch_kept_after_cancel` et « Marquer livré » lisent tous `batchCoverageNeeds` (`batch-coverage.ts`).
9. **La technicienne : portes dures ; l'admin : dérogation tracée.** 409 `STEPS_NOT_RELEASED` pour elle ; avertissement `steps_not_released` + note pour l'admin. Fichier : `production.rules.ts`.
10. **Notifications écrites dans la même transaction** que la livraison ou l'annulation (outbox), envoyées plus tard, marquées `sent` seulement sur un vrai accord du canal. Jamais de motif d'annulation ni de montant dans le texte. Fichiers : `production-outbox.ts`, `notifications/production-notice.*`.
11. **Horloge de l'application** pour les dates de la file d'envoi (`notBefore`, réservation) : les colonnes sont `timestamp(3)` sans fuseau, `now()` de Postgres décalerait sous un fuseau de Tunis. Fichiers : `production-notice.store.ts`, `production-outbox.ts`.
12. **Contrat figé et recopié.** `production.contract.ts` ↔ `oralign-frontend/src/lib/types/production.ts` ; `production.constants.ts` ↔ `lib/production/limits.ts` ; `PREVIOUS_ACT` ↔ `anomalies-view.tsx`. On change les deux côtés dans le même commit, et on déploie backend et frontend ensemble.

## Modifier ce module : recettes pas à pas

### Je veux ajouter un nouvel avertissement à la déclaration

1. `oralign-backend/src/production/production.contract.ts` : ajouter le code dans `PRODUCTION_WARNING` (l'ordre de l'objet est l'ordre d'affichage).
2. `oralign-backend/src/production/production.rules.ts` : le détecter dans `rowWarnings`. Si le bouton « Marquer livré » doit le confirmer tout seul, l'ajouter à `LEGACY_DELIVERY_AUTO_CONFIRM`.
3. `oralign-backend/src/production/dto/production-event.dto.ts` : rien à faire, `confirmWarnings` est validé contre `Object.values(PRODUCTION_WARNING)` (`WARNING_CODES`).
4. `oralign-backend/src/production/reports/production-anomalies.rules.ts` : vérifier qu'il tombe dans `confirmed_warning` (ou créer un type d'écart, voir recette suivante).
5. `oralign-frontend/src/lib/types/production.ts` : ajouter le code à `PRODUCTION_WARNINGS`.
6. `oralign-frontend/src/lib/i18n/dict.production-domain.ts` : titre et texte FR + EN sous `production.warnings.<code>`.
7. Tests : `production.rules.spec.ts`, puis `npx jest src/production` et `npx tsc --noEmit` des deux côtés.
8. Vérifier à 375 px que l'étape « Vérifiez avant d'enregistrer » du formulaire affiche le nouveau texte.

### Je veux ajouter un nouveau type d'écart dans « Écarts »

1. `production.contract.ts` : ajouter la clé dans `PRODUCTION_ANOMALY` et documenter `detail`.
2. `reports/production-anomalies.rules.ts` : la détection (fonction pure) ; si elle a besoin de données, les charger dans `production-anomalies.service.ts` sans multiplier les requêtes (le service est limité à 5 appels).
3. `production-anomalies.rules.spec.ts` / `production-anomalies.service.spec.ts`.
4. Frontend : `PRODUCTION_ANOMALY_KINDS` dans `lib/types/production.ts`, rendu dans `components/production-admin/anomalies-view.tsx`, textes dans `dict.production-admin-domain.ts` (`productionAdmin.anomalies…`).
5. Vérifier `?view=ecarts&kind=<code>` sur téléphone et ordinateur.

### Je veux changer le délai avant l'envoi au praticien, ou la fenêtre de l'e-mail groupé admin

1. Délai de grâce : variable `PRODUCTION_NOTICE_DELAY_MINUTES` (lue dans `oralign-backend/src/common/config/env.ts`). Elle est déjà passée dans `docker-compose.production.yml` et `.env.production.example`. Modifier la valeur dans le `.env` du serveur puis redémarrer le backend.
2. Fenêtre de l'e-mail admin : `PRODUCTION_ADMIN_DIGEST_MINUTES`. **Elle n'est pas** dans `docker-compose.production.yml` ni `.env.production.example` : l'ajouter d'abord (comme la précédente), sinon la valeur reste 10.
3. Nombre d'essais et attente entre essais : `NOTICE_MAX_ATTEMPTS` et `NOTICE_RETRY_BACKOFF_MS` dans `production.constants.ts`, et le miroir `NOTICE_MAX_ATTEMPTS` dans `oralign-frontend/src/lib/production/limits.ts`. Le message système envoyé aux admins reprend la constante tout seul, mais le texte « a échoué cinq fois » de `dict.production-admin-domain.ts` (écart `notice_failed`) est écrit en dur : le corriger aussi.
4. Tests : `production-notice.rules.spec.ts`, `production-notice.dispatcher.spec.ts`.

### Je veux changer la fenêtre d'annulation (24 h) ou le recul de date (7 jours) de la technicienne

1. `production.constants.ts` : `TECHNICIAN_CANCEL_WINDOW_MS` ou `TECHNICIAN_BACKDATE_DAYS`.
2. Rien à changer dans le calcul côté frontend : le serveur envoie `canCancel` sur chaque ligne et `declareWindow` dans la fiche.
3. Textes en dur à mettre à jour dans `dict.production-domain.ts` (« Plus de 24 heures… », « 7 jours en arrière au plus… »).
4. Tests : `production.rules.spec.ts`, `production-events.service.spec.ts`.

### Je veux changer le texte de l'e-mail ou de la notification au praticien

1. Le contenu (faits, phrases FR/EN) : `oralign-backend/src/production/notifications/production-notice.renderer.ts`.
2. La mise en page HTML de l'e-mail : `oralign-backend/src/mail/templates.ts` et les méthodes `sendProductionDeliveredToDoctor` / `sendProductionDeliveryCancelledToDoctor` de `mail.service.ts`.
3. Règle : jamais de montant, jamais le motif d'annulation, « aligneurs transparents » si le produit est nommé.
4. Tests : `production-notice.renderer.spec.ts`, `mail.service.production.spec.ts`. Pour voir le rendu, déclarer une livraison sur la pile locale avec `PRODUCTION_NOTICE_DELAY_MINUTES=0`.

### Je veux afficher une nouvelle information sur la fiche de production

1. Vérifier d'abord que l'information n'est pas financière ni un contact du patient (règle 1). Choisir un nom de clé qui ne correspond pas à `PRODUCTION_FORBIDDEN_KEY`.
2. `production.selects.ts` : ajouter le champ au select de la fiche.
3. `production.contract.ts` : l'ajouter à `ProductionCaseSheet` (ou à `ProductionOrderSummary` s'il doit aussi aller dans la file), valeur absente = `null`.
4. `production-sheet.service.ts` / `production.mapper.ts` : le remplir.
5. `production.leak-guard.spec.ts` : compléter la fixture si besoin, et lancer `npx jest src/production`.
6. `oralign-frontend/src/lib/types/production.ts` : même champ.
7. `oralign-frontend/src/components/production/case-sheet.tsx` : l'afficher ; textes dans `dict.production-domain.ts`.
8. Vérifier à 375 px, puis sur ordinateur.

### Je veux ajouter un cinquième acte (ex. « contrôle qualité »)

C'est un gros changement : à faire en une fois, backend et frontend ensemble.

1. Migration 1 (seule) : `ALTER TYPE "ProductionEventType" ADD VALUE …` — Postgres ne permet pas d'utiliser une nouvelle valeur d'enum dans la même transaction, d'où une migration séparée (comme `20261125000000_production_enums`).
2. Migration 2 : deux colonnes dans `ProductionProgress` (`…Upper`, `…Lower`), et revoir à la main les `CHECK` SQL (`ProductionProgress_counters_check` ; `ProductionEvent_recipient_check` ne vise que `aligner_delivered`).
3. `schema.prisma` : enum + colonnes. Vérifier qu'il n'y a pas de dérive (`prisma migrate diff`, voir [Installation et outils](../02-installation-et-outils.md)).
4. Backend : `ActCounterKey` (contrat), `PRODUCTION_ACTS`, `ACT_COUNTER_KEY`, `PREVIOUS_ACT` (constants), `PROGRESS_COUNTER_FIELD` (`kernel/progress.ts`), résumé et consommation (`reports/production-summary.aggregate.ts`), colonnes du CSV (`reports/production-export.csv.ts`), textes admin (`notifications/admin-act.words.ts`).
5. Frontend : `PRODUCTION_EVENT_TYPES` et types (`lib/types/production.ts`), `PREVIOUS_ACT` de `anomalies-view.tsx`, boutons et barres (`ActButtons` dans `components/production/case-sheet.tsx`, `act-progress.tsx`), textes `production.acts…` dans `dict.production-domain.ts`.
6. Après déploiement : `production:rebuild-progress`.
7. Tous les tests du module + `tsc` + `eslint` des deux côtés.

### Les compteurs d'un cas semblent faux

1. Regarder l'historique de la fiche : les compteurs comptent des étapes **distinctes** non annulées (deux livraisons de l'étape 3 = 1).
2. Si la projection est vraiment décalée, lancer `production:rebuild-progress` (sans danger, idempotent).
3. Si c'est un lot du devis qui est faux, ne pas le modifier en base : annuler ou déclarer la bonne livraison, la projection suit.

## Demander à une IA

```text
Contexte : projet Oralign (NestJS + Prisma côté backend, Next.js 16 + React 19 +
TanStack Query côté frontend). Je travaille sur le module « Production au labo ».
Je colle ci-dessous le chapitre 14 du manuel, puis ces fichiers :
- oralign-backend/src/production/production.contract.ts
- oralign-backend/src/production/production.constants.ts
- oralign-backend/src/production/production.rules.ts
- oralign-backend/src/production/production-events.service.ts
- <le ou les fichiers que je veux modifier>

Ma demande : <décris le changement en une ou deux phrases>.

Règles à respecter :
- La technicienne ne doit jamais recevoir de donnée financière ni de contact patient :
  aucune clé de réponse ne doit correspondre à PRODUCTION_FORBIDDEN_KEY.
- Les saisies sont append-only ; ProductionProgress est recalculé, jamais incrémenté.
- Tout écrivain verrouille d'abord la commande (lockProductionOrder).
- production.contract.ts est recopié dans oralign-frontend/src/lib/types/production.ts :
  modifie les deux.
- Textes d'interface en FR + EN dans dict.production-domain.ts ou
  dict.production-admin-domain.ts (jamais dans dict.ts) ; ne touche pas à
  src/components/ui/*.
- Écran pensé d'abord pour un téléphone de 375 px.
- Garde les fins de ligne de chaque fichier.
Donne-moi la liste des fichiers à toucher dans l'ordre, le code, et les tests jest
ou node --test à ajouter ou modifier.
```

```text
Contexte : Oralign, module « Production au labo » (chapitre 14 du manuel collé
ci-dessous). Dans l'onglet Pilotage > Notifications, la notification
<id ou référence du cas> est en statut <failed/skipped> avec l'erreur :
"<texte de lastError>".
Fichiers joints : oralign-backend/src/production/notifications/production-notice.dispatcher.ts,
production-notice.rules.ts, email.channel.ts, et
oralign-frontend/src/components/production-admin/notice-groups.ts.
Explique-moi simplement la cause probable, ce que je dois vérifier sur le serveur
(réglages SMTP, adresse du praticien), et quand il faut cliquer « Relancer ».
Ne propose pas de modifier la base à la main.
```

## Pièges connus

- **`src/reports` n'est pas la production.** Les rapports de production sont dans `src/production/reports/`. `src/reports/` sert l'écran commercial `/dashboard/reports`.
- **`CONTRACT.md` introuvable.** Beaucoup de commentaires citent `production-build/CONTRACT.md` ou `DECISIONS.md` : ces fichiers vivaient dans un dossier de travail et ne sont **pas** dans le dépôt. La vérité, c'est `production.contract.ts` et les commentaires du code.
- **Journal ≠ Ma journée.** Le Journal range par `performedAt` (quand l'acte a eu lieu) ; « Ma journée » par `createdAt` (quand on l'a saisi). Une saisie antidatée d'hier apparaît dans « Ma journée » d'aujourd'hui mais dans le Journal d'hier.
- **Les compteurs ne sont pas des quantités.** `ProductionProgress` compte des étapes distinctes ; la consommation additionne les quantités. Ne pas comparer les deux.
- **Une livraison peut clôturer le cas.** Quand le dernier lot passe `delivered`, la commande devient `finished`. Une annulation après cela ne rouvre pas le lot (écart `batch_kept_after_cancel`).
- **« Marquer livré » renvoie 409.** `PRODUCTION_CONFIRM_REQUIRED` = certaines étapes du lot sont déjà livrées : passer par le formulaire de la fiche. `BATCH_NEEDS_NO_DELIVERY` = le lot est au-delà du plan approuvé : il sera livré avec la première livraison du cas.
- **Plan sans totaux.** L'envoi d'un plan exige le nombre d'aligneurs de chaque arcade traitée (400 `PLAN_TOTALS_REQUIRED`). Sans plan approuvé chiffré, les totaux restent « provisoires ».
- **E-mail non configuré.** Sans SMTP, les e-mails passent `skipped` / `not_configured` (pas `failed`). Après avoir réglé SMTP, les relancer depuis l'onglet Notifications. Voir aussi les soucis de délivrabilité dans [Pièges connus](../09-pieges-connus.md).
- **`PRODUCTION_ADMIN_DIGEST_MINUTES` absente de la config de production.** Elle n'est ni dans `docker-compose.production.yml` ni dans `.env.production.example` : la changer dans `.env` sur le serveur n'a aucun effet tant qu'on ne l'ajoute pas au compose.
- **Supprimer une notification est définitif.** Pas de corbeille. Une notification `sending` peut encore arriver chez le praticien, et aucune correction ne partira plus sur ce canal.
- **Pagination des notifications par ligne.** Les deux canaux d'une même livraison peuvent tomber sur deux pages différentes (accepté).
- **Paramètre `exhausted=false`.** Les booléens de requête passent par `rawBoolean` : sans lui, la conversion implicite lit la chaîne `"false"` comme vrai.
- **Nouveau `PrismaClient` dans un script.** Si le script fait des transactions interactives, envelopper l'adaptateur avec `withSerializedTransactions` (`oralign-backend/src/prisma/serialized-transactions.ts`), comme les deux scripts de production ; sinon avertissement pg 8 / erreur pg 9.
- **Migrations d'enum.** Un `ADD VALUE` doit être seul dans sa migration. Les `CHECK` et l'index partiel du digest sont écrits à la main en SQL : `prisma migrate diff` ne les voit pas, il faut les revoir soi-même.
- **Dates de la file d'envoi.** Toujours l'heure de l'application (`new Date()`), jamais `now()` de Postgres dans une requête brute (colonnes sans fuseau).
- **Le dispatcher ne tourne pas en test.** Avec `NODE_ENV=test`, aucun minuteur : les tests appellent `sweep()` eux-mêmes. En local, une notification part au plus tôt après le délai de grâce + jusqu'à 60 s.
- **Références de cas longues.** Les codes `Nom_Patient_AAAAMMJJ` débordent sur téléphone : utiliser `BreakableCode` (`components/production-admin/parts.tsx`), qui coupe après chaque « _ ».
- **Cibles tactiles.** L'atelier travaille au doigt : garder les boutons à 48 px sur écran tactile (`pointer-coarse`), comme les composants existants.
- **ZIP du labo, gauche/droite.** Les dossiers sont volontairement en miroir. Le script `scripts/test-lab-zip-i18n.sh` vérifie encore l'ancien sens direct et échoue : ce n'est pas un bug du code.
- **Note de développement périmée.** Une ancienne note disait que « Marquer livré » n'émettait plus `BatchDelivered`. Faux pour les packs illimités : `deliverPlaceholderBatch` l'émet toujours et le praticien reçoit `batch_delivered`.
- **Push ≠ déploiement.** Un push sur `main` ne met rien en ligne : le déploiement se fait à la main avec `scripts/deploy.sh` sur le VPS (voir [Déploiement](../06-deploiement.md)). Les migrations s'appliquent au démarrage du backend.

## Tests

Backend (jest, `rootDir` = `src`) :

| Fichiers | Ce qu'ils couvrent |
|---|---|
| `src/production/*.spec.ts` et `src/production/kernel/*.spec.ts` (35 fichiers de test en tout sous `src/production`, sous-dossiers compris) | Règles (`production.rules.spec.ts`), saisie/annulation et budget de requêtes (`production-events.service.spec.ts`), projection des lots (`production-batch-projection.spec.ts`, `batch-coverage.spec.ts`), déblocage (`batch-unlock.spec.ts`, `production-release*.spec.ts`), anti-fuite (`production.leak-guard.spec.ts`), reconstruction (`production-progress-rebuild.spec.ts`), import (`legacy-history-plan.spec.ts`). |
| `src/production/notifications/*.spec.ts` | Dispatcher, règles d'essai et de correction, rendu, canaux, e-mail groupé admin. |
| `src/production/reports/*.spec.ts` | Résumé, avancement, écarts, CSV, notifications, périodes. |
| `src/aligner-deliveries/**/*.spec.ts` | Carnet cabinet → patient. |
| `src/notifications/listeners/notifications.listener.production.spec.ts`, `production-act-notices.spec.ts` | Cloche des admins. |
| `src/mail/mail.service.production.spec.ts`, `mail.service.production-admin.spec.ts` | E-mails praticien et admin. |
| `src/quotations/services/quotation-payment-plan.service.coverage.spec.ts`, `…unlock.spec.ts` | « Marquer livré » et « Débloquer ». |
| `src/common/access/order-access.policy.spec.ts`, `caller.spec.ts` | Règles d'accès production. |

```bash
cd oralign-backend
npx jest src/production src/aligner-deliveries
npx jest src/notifications/listeners/notifications.listener.production.spec.ts src/notifications/listeners/production-act-notices.spec.ts
npx jest src/mail/mail.service.production src/quotations/services/quotation-payment-plan.service.coverage.spec.ts src/quotations/services/quotation-payment-plan.service.unlock.spec.ts
npx tsc --noEmit -p tsconfig.json
```

Frontend (`node --test`, Node 22.18 ou plus pour lire le TypeScript importé) :

```bash
cd oralign-frontend
node --test src/components/production/release-format.test.mjs src/components/production-admin/notice-groups.test.mjs
npx tsc --noEmit -p tsconfig.json
npx eslint
```

Intégration (pile de développement démarrée, API sur `127.0.0.1:3000`) :

```bash
bash scripts/test-aligner-deliveries.sh
```

Les commandes exactes dans Docker sont dans [Installation et outils](../02-installation-et-outils.md). Il n'existe pas de test d'intégration de bout en bout de la production dans le dépôt : le banc utilisé pendant le développement vivait hors du dépôt (À vérifier s'il a été conservé quelque part). Pour vérifier un changement à la main : créer une technicienne de démo, déclarer sur un cas avec un lot débloqué, regarder la fiche, le Pilotage et les notifications du praticien.
