# 11. Plans de traitement

> **B tounsi :** Ba3d ma el dentiste yab3ath el cas, el labo (admin wala designer) yhadher el plan de traitement : 9addech men aligneur f kol arcade, el IPR b kol étape, el taquets, el PDF mta3 el CBCT w el céphalo, w lien 3D. Ki el plan ykoun prêt, el dentiste ychoufou (ghaleban men téléphone) w yenzel « Approuver » wala « Rejeter » m3a sbab. Ki yrejecti, el labo ya3mel version jdida. Ba3d l'approbation yji el devis (chapitre 12) w el production (chapitre 14).

## En bref

Un **plan de traitement** (`TreatmentPlan`) est la proposition du labo pour un cas : un lien vers un visualiseur 3D, le nombre d'aligneurs par arcade, les taquets (« attachments ») posés sur les dents, l'IPR (réduction amélaire entre deux dents, en mm) étape par étape, deux images (tableau des mouvements, tableau « traitement dentaire ») et deux PDF d'analyse (CBCT, céphalométrie). Une commande peut avoir plusieurs plans : chaque plan est une **version** (`version` 1, 2, 3…).

Qui fait quoi (rôles du code, enum `UserRole`) :
- `admin` et `super_admin` (« planificateurs ») : créent le plan, le remplissent, l'envoient au dentiste.
- `designer` : mêmes droits que l'admin, mais **seulement** sur les commandes où `DentalOrder.assignedDesignerId` est son id (voir « Le rôle designer » plus bas : aucune route ne remplit ce champ aujourd'hui).
- `dentist` : lit les plans envoyés de **ses** commandes, approuve ou rejette (avec une raison), discute dans la conversation, crée le lien patient.
- `technician` : aucun accès à ces routes (403). Il voit le plan approuvé seulement à travers le dossier de production ([14. Production labo](14-production-labo.md)).
- Le **patient** (sans compte) : ouvre une page publique `/created_for_you/<token>` avec le visualiseur 3D.

Objets principaux : `TreatmentPlan`, `TreatmentPlanIpr`, `TreatmentPlanDocument`, `TreatmentMessage` (+ pièces jointes), et les taquets stockés dans `OrderToothInstruction` (type `attachment`).

## Les écrans

Il n'y a pas de page séparée pour le plan : tout se passe dans l'onglet « Plan de traitement » de la fiche commande.

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Onglet « Plan de traitement », côté labo | `/dashboard/orders/[id]?tab=treatment-plans` | `admin`, `super_admin`, `designer` assigné | Boutons de version (une pastille par plan avec son statut), « Créer le premier plan » / « Nouveau plan », URL du visualiseur, odontogramme (taquets + IPR par étape), images, PDF d'analyse, conversation, carte « Marquer comme prêt pour examen » avec le nombre d'aligneurs par arcade. |
| Même onglet, côté dentiste | `/dashboard/orders/[id]?tab=treatment-plans` | `dentist` (propriétaire) | Lecture du plan (visualiseur, odontogramme, liste « IPR par étape », images, PDF), conversation, lien patient, puis en bas de page « Approuver » / « Rejeter ». L'onglet n'apparaît que si au moins un plan a été envoyé. |
| Page patient publique | `/created_for_you/[token]` | public (sans compte) | Salutation au patient, nom du praticien, visualiseur 3D en plein cadre. Message clair si le lien est invalide ou expiré. |
| Cloche de notifications | lien vers la fiche commande | `dentist`, `admin` | « Plan de traitement prêt » (dentiste), « plan approuvé / rejeté » (admins). |

Le fichier de la page commande est `oralign-frontend/src/app/dashboard/orders/[id]/page.tsx` (composant `TreatmentPlansSection`). Le contenu d'un plan est dans `oralign-frontend/src/components/orders/treatment-plan-review.tsx`.

<img src="../images/a-plan-desktop.jpg" alt="L'onglet « Plan de traitement » vu par l'admin." width="820">

*L'onglet « Plan de traitement » vu par l'admin.*

<img src="../images/d-plan-phone.jpg" alt="Le plan de traitement vu par le praticien sur téléphone." width="300">

*Le plan de traitement vu par le praticien sur téléphone.*

<img src="../images/a-plan-ipr-phone.jpg" alt="L'odontogramme et l'IPR d'un plan sur téléphone." width="300">

*L'odontogramme et l'IPR d'un plan sur téléphone.*

<img src="../images/a-plan-docs-desktop.jpg" alt="Les documents d'analyse (CBCT, céphalométrie) d'un plan." width="820">

*Les documents d'analyse (CBCT, céphalométrie) d'un plan.*

<img src="../images/a-plan-link-phone.jpg" alt="Le panneau « Lien patient » du plan sur téléphone." width="300">

*Le panneau « Lien patient » du plan sur téléphone.*

<img src="../images/p-patient-link-phone.jpg" alt="La page publique que le patient ouvre avec son lien." width="300">

*La page publique que le patient ouvre avec son lien.*

## Où est le code

### Backend

Dossier principal : `oralign-backend/src/treatment-plans/`.

| Fichier/dossier | Rôle |
|---|---|
| `oralign-backend/src/treatment-plans/treatment-plan.module.ts` | Déclare les 5 contrôleurs, les services et la passerelle WebSocket du module. |
| `oralign-backend/src/treatment-plans/controllers/treatment-plan.controller.ts` | Routes du plan : créer, lister, lire, revue complète, modifier, envoyer (`mark-ready`), approuver, rejeter, images, lien patient. |
| `oralign-backend/src/treatment-plans/services/treatment-plan.service.ts` | Le cycle de vie : création (avec la « porte »), envoi, renouvellement après rejet, approbation, rejet, images, lien public, `getReview`. Le fichier le plus important du module. |
| `oralign-backend/src/treatment-plans/treatment-plan-gate.ts` | Règle « peut-on créer un plan sur cette commande ? » (`planCreationGate`). Pure, testée. |
| `oralign-backend/src/treatment-plans/plan-totals.ts` | Règle D4 : quelles arcades doivent avoir un nombre d'aligneurs avant l'envoi (`missingPlanTotals`). |
| `oralign-backend/src/treatment-plans/controllers/treatment-plan-ipr.controller.ts` + `services/treatment-plan-ipr.service.ts` | Lecture et écriture de l'IPR par contact et par étape, sous verrou du plan. |
| `oralign-backend/src/treatment-plans/ipr/ipr-steps.rules.ts` | Règles IPR (contact valide, mm, étape max, doublons) et ordre de lecture `IPR_ROW_ORDER`. |
| `oralign-backend/src/treatment-plans/ipr/ipr-steps.summary.ts` | Totaux IPR par contact et par arcade, liste « par étape » pour les documents (PDF commande, dossier de production). |
| `oralign-backend/src/treatment-plans/controllers/treatment-plan-document.controller.ts` + `services/treatment-plan-document.service.ts` | PDF d'analyse (CBCT, céphalométrie) : dépôt, lecture, suppression. |
| `oralign-backend/src/treatment-plans/documents/plan-document.rules.ts` | Contrat d'un PDF : 25 Mo, en-tête `%PDF-`, pas de JavaScript ni `/Launch`, codes d'erreur. |
| `oralign-backend/src/treatment-plans/documents/plan-file-store.ts` | Écriture des fichiers du plan sur disque et règle de libération `releasePlanFile` (un fichier n'est effacé que si plus aucune ligne ne le cite). |
| `oralign-backend/src/treatment-plans/controllers/public-viewer.controller.ts` + `services/public-viewer.service.ts` | Route publique du lien patient, cache de 10 min maximum, vidage du cache quand le dentiste change de nom. |
| `oralign-backend/src/treatment-plans/controllers/treatment-message.controller.ts` + `services/treatment-message.service.ts` | Conversation du cas (une seule par commande, partagée par toutes les versions) et pièces jointes. |
| `oralign-backend/src/treatment-plans/gateways/treatment-chat.gateway.ts` | WebSocket `/treatment-chat` : événements `message:new`, `message:deleted`, `plan:changed` par salle `order:<id>`. |
| `oralign-backend/src/treatment-plans/dto/*.ts` | Validation des entrées (`CreateTreatmentPlanDto`, `RejectTreatmentPlanDto`, `CreatePublicLinkDto`, DTO IPR et documents). |
| `oralign-backend/src/common/access/order-access.policy.ts` | Règles d'accès partagées : `assertCanRead` (lecture) et `assertCanPlan` (écriture du plan). |
| `oralign-backend/src/orders/services/order.service.ts` (`updateToothInstructions`) | Écrit les taquets du plan (type `attachment`) sur la commande. |
| `oralign-backend/src/notifications/listeners/notifications.listener.ts` (`onTreatmentPlanReady/Approved/Rejected`) | Cloche + e-mail quand un plan est envoyé, approuvé ou rejeté. |
| `oralign-backend/src/production/production.selects.ts` (`LATEST_APPROVED_PLAN`) et `production/kernel/planned-totals.ts` | Comment la production lit le dernier plan approuvé (voir chapitre 14). |
| `oralign-backend/src/orders/services/order-pdf.service.ts` | Le PDF de la commande imprime l'IPR par étape du plan approuvé. |

### Frontend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-frontend/src/app/dashboard/orders/[id]/page.tsx` | Fiche commande : onglet `treatment-plans`, `TreatmentPlansSection` (boutons de version, création de plan, socket). |
| `oralign-frontend/src/components/orders/treatment-plan-review.tsx` | Tout l'écran d'un plan : en-tête, visualiseur, odontogramme, tableau dentaire, analyses, photos cliniques, conversation, carte d'envoi (`ReadyAction`), carte de décision (`ApprovalActions`). |
| `oralign-frontend/src/components/orders/odontogram-selector.tsx` | Le dessin des dents, des taquets et du graphique IPR (mode par étapes via la prop `iprStages`). Très gros fichier. |
| `oralign-frontend/src/components/orders/ipr-steps-editor.tsx` | Éditeur d'un contact IPR : tiroir (« drawer ») sur téléphone, popover sur PC. |
| `oralign-frontend/src/components/orders/ipr-steps-summary.tsx` | Liste « IPR par étape » sous l'odontogramme. |
| `oralign-frontend/src/lib/orders/ipr-steps.ts` | Copie côté navigateur des règles IPR du backend (mm, étapes, totaux). |
| `oralign-frontend/src/lib/orders/ipr-chart-layout.ts` | Règles de mise en page du graphique IPR sur téléphone (seuils 800, 420 et 316 px). |
| `oralign-frontend/src/lib/orders/plan-system-message.ts` | Traduit les lignes automatiques de la conversation (plan prêt, approuvé, rejeté). |
| `oralign-frontend/src/components/orders/treatment-plan-documents.tsx` | Carte des analyses PDF (dépôt par bouton ou glisser-déposer, aperçu, plein écran). |
| `oralign-frontend/src/lib/pdf/pdf-document.ts` | Chargement paresseux de pdf.js (`pdfjs-dist` 4.10.38, build « legacy ») et un seul worker partagé. |
| `oralign-frontend/src/components/orders/treatment-plan-patient-link.tsx` | Panneau « Lien patient » (`PatientLinkPanel`) : aucun lien / actif / expiré. |
| `oralign-frontend/src/app/created_for_you/layout.tsx` et `created_for_you/[token]/page.tsx` | Page publique du patient, balises de partage (carte WhatsApp). |
| `oralign-frontend/public/og/treatment-plan.81898853.png` | Image de la carte de partage (nom avec empreinte, voir Pièges). |
| `oralign-frontend/src/lib/viewer/smart-shell.ts` | Mise en cadre du visualiseur 3D tiers (mode interne / externe, réécriture des liens `Hirsch.html`). |
| `oralign-frontend/src/components/orders/treatment-conversation.tsx` + `lib/hooks/use-treatment-chat-socket.ts` | Conversation et connexion temps réel. |
| `oralign-frontend/src/lib/api/treatment-plans.service.ts` | Tous les appels HTTP du module. |
| `oralign-frontend/src/lib/hooks/use-treatment-plans.ts` | Hooks TanStack Query (lecture, mutations, invalidation du cache). |
| `oralign-frontend/src/lib/hooks/plan-approval-refusal.ts` | Message affiché quand l'API refuse une étape du plan sur une demande clôturée (409). |
| `oralign-frontend/src/lib/types/treatment-plan.ts` | Types et enums du plan côté frontend. |
| `oralign-frontend/src/lib/orders/plan-status.ts` | Clé de traduction de chaque statut (« En attente », « Prêt pour examen »…). |
| `oralign-frontend/src/lib/i18n/dict.treatment-domain.ts` | Textes FR/EN (`treatmentReview.*`, `treatmentChat.*`). Les textes de la page patient sont dans `oralign-frontend/src/app/(showcase)/_lib/i18n/dict.ts` (`publicCase`). |

## Les données

Voir aussi [Base de données](../03-base-de-donnees.md).

### `TreatmentPlan` (une ligne = une version de plan)

| Champ | Sens |
|---|---|
| `orderId` | La commande. Relation `onDelete: Restrict` : une commande qui a un plan ne peut pas être supprimée définitivement. |
| `version` | 1, 2, 3… par commande (`@@unique([orderId, version])`). Calculée par le service (dernière version + 1). |
| `name` | Par défaut `Treatment Plan <version>` (en anglais, écrit par le backend). |
| `status` | Enum `TreatmentPlanStatus` : `pending` (brouillon du labo), `ready` (envoyé au dentiste), `approved`, `rejected`. |
| `resultViewUrl` | Lien du visualiseur 3D. Le frontend y ajoute `#internal` ou `#external` pour retenir le mode d'affichage. |
| `filePath` | Ancien champ « livrable groupé ». Aucune écriture trouvée dans le module (À vérifier s'il sert encore). |
| `movementTableImage*` (4 colonnes) | Image du tableau des mouvements (PNG, JPEG ou WebP, 10 Mo max). |
| `dentalTreatmentTableImage*` (4 colonnes) | Image du tableau « traitement dentaire » (mêmes règles). |
| `totalUpperAligners`, `totalLowerAligners` | Nombre d'aligneurs prévus par arcade (1 à 200). Obligatoires à l'envoi pour chaque arcade traitée. La production lit ces totaux sur le plan approuvé. Un total ne peut pas descendre sous la plus haute étape d'IPR de son arcade : `400 IPR_STEPS_ABOVE_TOTAL` avec `arch`, `step`, `total` (`assertTotalsCoverIprSteps`, dans une transaction qui verrouille le plan). |
| `issuedUpperAligners`, `issuedLowerAligners` | Acceptés par `PUT /treatment-plans/:id`, mais aucun écran ne les remplit : colonnes mortes. Le suivi réel des livraisons est ailleurs ([14. Production labo](14-production-labo.md)). |
| `createdById`, `createdByName` | Auteur et copie de son nom (le nom reste si le compte est supprimé). |
| `approvedAt`, `rejectedAt` | Dates de la décision. |
| `publicToken`, `publicExpiresAt` | Lien patient : jeton unique et date d'expiration. |
| `deletedAt` | Suppression douce. Aucune route ne supprime un plan aujourd'hui. |

### `TreatmentPlanIpr` (IPR par contact et par étape)

Un **contact** = deux dents voisines (`fromTooth`, `toTooth`, numérotation FDI : 11 à 48). Depuis la migration `20261211000000_ipr_steps`, un contact a **une ligne par étape d'aligneur** : « 0.3 mm à l'étape 12, 0.1 mm à l'étape 19 ». Le total du contact est la somme de ses lignes.
- `value` : les mm en texte (`"0.20"` reste `"0.20"`, pour rendre au labo exactement ce qu'il a tapé).
- `step` : l'étape (à partir de 1). `NULL` = ancienne ligne écrite avant les étapes (« étape non précisée »). La migration `20261218000000_ipr_note_steps` a transformé en vraies étapes les anciennes lignes dont la note était juste l'étape (« 4 », « S5 », « étape 7 », ou l'étape dans `value` et la quantité dans `note`), quand c'était sans ambiguïté (étape ≤ total de l'arcade, quantité valide, pas de doublon). Le reste (« mid », « 5-6 », quantité « 0 »…) reste sans étape.
- `note` : texte libre des anciennes lignes seulement.
- Unicité : `(treatmentPlanId, fromTooth, toTooth, step)`, plus un index partiel SQL `TreatmentPlanIpr_contact_unstaged_key` qui autorise au plus **une** ligne sans étape par contact.
- L'IPR appartient au **plan** (pas à la commande) : chaque version a sa propre carte IPR.

### `TreatmentPlanDocument` (PDF d'analyse)

Une ligne par emplacement (`@@unique([treatmentPlanId, kind])`). Enum `TreatmentPlanDocumentKind` : `cbct_analysis`, `cephalometric_analysis`. Champs : `storagePath` (chemin sous `uploads/`, **jamais envoyé au navigateur**), `fileName`, `mimeType`, `sizeBytes`, `uploadedById` / `uploadedByName`. Supprimé avec son plan (`Cascade`).

### Conversation

- `TreatmentMessage` : `type` (enum `TreatmentMessageType` : `message`, `system`, `approval`, `rejection`, `file`, `treatment_result`), `senderName` / `senderRole` copiés au moment de l'envoi. Les messages sont rattachés à un plan, mais l'écran affiche **toute la conversation de la commande** (toutes versions).
- `TreatmentMessageAttachment` : fichiers joints, `category` (enum `TreatmentAttachmentCategory`). Les catégories `treatment_result`, `treatment_file` et `container` sont réservées aux planificateurs : ce sont les livrables que la production peut ouvrir.

### Hors du module mais utilisés

- `OrderToothInstruction` type `attachment` : les **taquets** posés par le labo. Ils sont stockés sur la **commande**, pas sur la version du plan (voir Pièges). Les types `no_attachments`, `do_not_move`, `no_ipr`, `extract` sont la prescription du dentiste, affichée en lecture seule sous les taquets. Le type `ipr_value` est refusé (ancien modèle).
- `DentalOrder` : `status` (voir le flux ci-dessous), `approvedTreatmentPlanId` (écrit à l'approbation, voir Pièges), `assignedDesignerId`, `treatmentFeePaidAt` et `welcomeGiftAppliedAt` (porte de création), `archTreatment` et `treatBothArch` (arcades traitées), `orderType` et la demande complémentaire liée.
- `Quotation.doctorApprovedAt` n'est **pas** l'approbation du plan : c'est l'acceptation du **devis** par le dentiste (posée quand il paie un devis envoyé), utilisée par le programme de fidélité. Voir [12. Devis, packs, fidélité](12-devis-packs-fidelite.md). L'approbation du plan, c'est `TreatmentPlan.status = approved` + `TreatmentPlan.approvedAt`.

## Comment ça marche

### 1. Les statuts

```mermaid
stateDiagram-v2
    [*] --> pending: le labo crée le plan
    pending --> ready: « Marquer comme prêt » (totaux remplis)
    ready --> approved: le dentiste approuve
    ready --> rejected: le dentiste rejette (raison obligatoire)
    rejected --> [*]: « Créer une nouvelle version » = plan v+1 en pending
    approved --> [*]
```

Chaque étape change aussi le statut de la commande (`DentalOrder.status`) :

| Action | Plan | Commande |
|---|---|---|
| Création d'un plan | nouveau `pending` | passe à `treatment_planning`, sauf si elle est déjà en `treatment_planning`, `treatment_plan_ready` ou `treatment_approved` |
| Envoi (`mark-ready` sur un `pending`) | `ready` | `treatment_plan_ready` |
| Approbation | `approved`, `approvedAt` | `treatment_approved` (ou directement `fabrication` pour un affinement dont le supplément est déjà payé) + `approvedTreatmentPlanId` |
| Rejet | `rejected`, `rejectedAt` | `revision_requested` |
| Renouvellement (`mark-ready` sur un `rejected`) | l'ancien reste `rejected`, un nouveau plan `pending` est créé | `treatment_planning` |

Chaque étape écrit aussi un message dans la conversation (`PLAN READY for review`, `PLAN APPROVED`, `Treatment plan rejected. Reason: …`, etc.) et envoie `plan:changed` sur le WebSocket : les écrans ouverts se mettent à jour sans recharger.

### 2. Créer un plan (labo)

1. L'admin ouvre la commande, onglet « Plan de traitement », et clique « Créer le premier plan » (ou « Nouveau plan »). Appel `POST /api/orders/:orderId/treatment-plans`.
2. Le service vérifie la **porte de création** (`planCreationGate` dans `treatment-plan-gate.ts`) :
   - cas initial (`orderType = initial`) : les honoraires d'étude sont payés (`treatmentFeePaidAt`) ou offerts par le cadeau de bienvenue (`welcomeGiftAppliedAt`). Sinon refus… sauf si aucun honoraire n'est configuré (`CompanyBillingSettings.defaultTreatmentFee` = 0) ;
   - aligneurs supplémentaires (`additional_aligners`) : la demande doit être approuvée par un admin, sinon 400 `SUPPLEMENTAL_PLAN_REQUIRES_APPROVAL` ;
   - autres types (remplacement, gabarit de transfert…) : jamais de plan, 400 `SUPPLEMENTAL_PLAN_NOT_AVAILABLE`. Ils réutilisent le plan du cas ([10. Commandes](10-commandes.md)).
3. Si un plan est déjà approuvé, seul un admin peut en créer un autre (le designer reçoit 400).
4. Le nouveau plan est vide : rien n'est copié des versions précédentes (contrairement au renouvellement).

### 3. Remplir le plan (labo)

Tout se fait dans `treatment-plan-review.tsx`, carte par carte :
- **Visualiseur du traitement** : l'URL d'un visualiseur web 3D et son type (interne = simple iframe ; externe = cadre aux couleurs Oralign qui cache le logo du fournisseur). Sauvé par `PUT /treatment-plans/:id/result-view-url`. Les liens `Hirsch.html` sont réécrits vers `Viewer/main.html` (`smart-shell.ts`).
- **Odontogramme** (bouton « Par dent ») :
  - un clic sur une dent pose ou enlève un **taquet** (rose). Sauvé par `PUT /api/orders/:id/tooth-instructions` avec `replaceTypes: ['attachment']` ;
  - un clic sur l'espace entre deux dents ouvre l'**éditeur IPR** du contact : une liste d'entrées « étape + mm » (pastilles rapides 0.1 à 0.5 mm). Sauvé par `PUT /treatment-plans/:planId/iprs/:fromTooth/:toTooth`, qui **remplace** toutes les entrées du contact en une transaction (liste vide = contact effacé).
- **Par image** : à la place de l'odontogramme, le labo peut déposer l'image du tableau des mouvements.
- **Tableau « traitement dentaire »** : seconde image (soins, endo, extractions).
- **Analyses** : deux emplacements PDF, CBCT et céphalométrie (détails au point 7).
- **Conversation** : messages et fichiers. Les livrables (`treatment_result`, `container`…) sont des pièces jointes envoyées par le labo avec `?category=`.

### 4. Le graphique IPR sur téléphone

Le graphique est un « conteneur CSS » (il s'adapte à sa propre largeur, pas à celle de l'écran) :
- 800 px ou plus : une rangée par arcade (18 → 28 et 48 → 38), toutes les étapes de chaque contact sont visibles ;
- moins de 800 px : chaque arcade est coupée en deux demi-bandes l'une sous l'autre (18→11, 21→28, puis 48→41, 31→38). Le contact du milieu (11|21, 41|31) est dessiné une seule fois. Chaque contact montre 3 lignes puis « +n » ;
- moins de 420 px : les pastilles deviennent des « tickets » (étape au-dessus, mm en dessous). Le numéro d'une dent marquée reste seul dans sa couleur (pas de « | ATT », trop large) ;
- entre 316 et 420 px (téléphones de 360 px et plus) : les tickets et les totaux sont dessinés une taille au-dessus.

Sur téléphone, le graphique va d'un bord à l'autre de sa carte : chaque pixel de largeur compte pour la lisibilité.

Les seuils sont dans `oralign-frontend/src/lib/orders/ipr-chart-layout.ts`, le dessin dans `odontogram-selector.tsx`. Sous le graphique, `ipr-steps-summary.tsx` affiche la liste « IPR par étape » que le dentiste suit au fauteuil : une ligne par étape sur téléphone, des cartes à partir de 640 px.

### 4 bis. Ce que voit le dentiste (lecture seule)

Le même composant sert aux deux côtés : `canEdit` est vrai pour le labo, faux pour le dentiste. Côté dentiste :
- `OdontogramSelector` reçoit `reader` : une légende courte (`ReaderKey`) remplace le guide des couleurs, et seules les marques présentes sont listées avec leurs dents ;
- une partie que le labo n'a pas remplie tient en une ligne : « Pas encore ajouté par le laboratoire. » ;
- sur téléphone, « Rejeter » et « Approuver » tiennent sur une ligne, à la hauteur de la bulle d'aide (le test `closed-request.test.mjs` vérifie ces marges) ;
- les lignes automatiques de la conversation (plan prêt, approuvé, rejeté) arrivent en anglais du serveur ; `lib/orders/plan-system-message.ts` les traduit. Si vous changez une de ces phrases dans le backend, changez aussi ce fichier.

### 5. Envoyer le plan au dentiste

1. En bas de l'écran, la carte « Envoyer pour examen du praticien » demande le **nombre d'aligneurs** de chaque arcade traitée (1 à 200).
2. « Marquer comme prêt pour examen » sauve les totaux, puis appelle `POST /treatment-plans/:id/mark-ready`.
3. Le backend refuse (400 `PLAN_TOTALS_REQUIRED`, avec la liste `missing`) si une arcade traitée n'a pas de total. Les arcades traitées suivent la règle de la production : `archTreatment`, sinon `treatBothArch`, sinon les arcades que le plan chiffre, sinon les deux (`plan-totals.ts`).
4. Le plan passe `ready`, la commande `treatment_plan_ready`. Le dentiste reçoit une notification dans la cloche et un e-mail.

Le dentiste **ne voit jamais** un plan `pending` : `GET /orders/:orderId/treatment-plans` les filtre pour lui.

### 6. La décision du dentiste

En bas de l'écran (après le plan et la conversation), la carte de décision :
- **Approuver** : `POST /treatment-plans/:id/approve`. Possible seulement si le plan est `ready`.
- **Rejeter** : une fenêtre demande la « Raison du rejet » (obligatoire, 1000 caractères max). `POST /treatment-plans/:id/reject`. La raison devient un message de type `rejection` dans la conversation : c'est la **demande de modification**.

Après la décision, la carte devient un simple résumé (« Plan approuvé le… », « Plan rejeté le… »). Les admins reçoivent une notification et un e-mail.

Le backend autorise aussi un **admin** à approuver ou rejeter (même un plan `pending`), mais l'interface n'affiche les boutons qu'au dentiste.

### 7. Renouveler après un rejet

1. Sur le plan rejeté, le labo voit « Renouveler le plan de traitement » → « Créer une nouvelle version modifiable » (`POST /treatment-plans/:id/mark-ready` sur un plan `rejected`).
2. Le service crée la version suivante en `pending` et **copie** : l'URL du visualiseur, les totaux, les deux images, toutes les lignes IPR et les PDF d'analyse. Les copies d'images et de PDF pointent vers **les mêmes fichiers** (pas de copie sur disque).
3. La commande revient en `treatment_planning`. Aucune notification : le dentiste ne voit rien tant que le labo n'a pas envoyé la nouvelle version (point 5).
4. Les taquets ne sont pas copiés : ils sont sur la commande, donc la nouvelle version voit les mêmes.
5. Les messages et leurs pièces jointes ne sont pas copiés : la conversation reste affichée en entier, mais les livrables postés sur l'ancienne version n'arrivent pas en production (voir Pièges).

### 8. Les PDF d'analyse

- Dépôt : `PUT /treatment-plans/:id/documents/:kind` (multipart, champ `file`). Contrôles dans l'ordre : nom en `.pdf` et `%PDF-` dans les 1024 premiers octets, pas d'action `/JavaScript` ni `/Launch` (même écrites avec des échappements `#xx`), analyse commune `scanUploadContent`, 25 Mo maximum.
- Le fichier est écrit sous `uploads/orders/<orderId>/treatment-plans/<planId>/documents/<uuid>.pdf`, puis la ligne est créée ou remplacée **sous verrou** du plan (`SELECT … FOR UPDATE`). L'ancien fichier n'est effacé qu'après, et seulement si plus aucune ligne ne le cite (`releasePlanFile`).
- Lecture : `GET …/documents/:kind`. Le navigateur dessine le PDF avec pdf.js (pas l'iframe du navigateur : les téléphones ne l'affichent pas bien). Le PDF est mis en cache par `updatedAt`.
- Les dépôts restent permis après l'approbation (décision du propriétaire, comme pour les images).

### 9. Le lien patient

1. Dans l'en-tête du plan, le dentiste (ou le labo) clique « Générer le lien patient ». Appel `POST /treatment-plans/:id/generate-public-link` avec `validDays: 30` (constante `LINK_VALID_DAYS` du panneau ; le backend accepte 1 à 365, 30 par défaut).
2. Le backend crée un jeton aléatoire (`randomBytes(24)` en base64url) et une date d'expiration. Renouveler un lien actif **coupe tout de suite l'ancien** : le panneau demande une confirmation.
3. Le lien est `https://<site>/created_for_you/<token>`. La page appelle `GET /api/public/treatment-viewer/:token` (sans connexion, 60 appels par heure). Elle ne reçoit que : nom et version du plan, URL du visualiseur, date d'expiration, nom du praticien et du cabinet, nom complet et genre du patient (pour la salutation). Pas de conversation, pas de fichiers, pas d'argent.
4. Réponses d'erreur : 404 `PUBLIC_LINK_NOT_FOUND` / `PUBLIC_LINK_INVALID`, 410 `PUBLIC_LINK_EXPIRED`.
5. Le partage sur WhatsApp montre une **carte fixe**, la même pour tous les patients (aucune donnée personnelle dans l'aperçu) : balises de `created_for_you/layout.tsx`, image `public/og/treatment-plan.81898853.png`. La page est `noindex` ; `app/robots.ts` ne l'ouvre qu'aux robots d'aperçu de liens (WhatsApp, Facebook, Telegram…).

### 10. Après l'approbation : la suite

- **Devis** : la commande est en `treatment_approved` ; l'admin prépare le devis et le pack ([12. Devis, packs, fidélité](12-devis-packs-fidelite.md)). Note : `QuotationService.create` ne vérifie pas qu'un plan est approuvé ; c'est le flux normal, pas une règle du code.
- **Production** : la production lit toujours le **dernier plan approuvé** (`LATEST_APPROVED_PLAN`, trié par `approvedAt` puis `version`) : totaux par arcade pour « X sur Y », URL du visualiseur, images, IPR, et les livrables postés dans les messages de **cette** version. Voir [14. Production labo](14-production-labo.md).
- **PDF de la commande** : `order-pdf.service.ts` imprime l'IPR par étape du plan approuvé.
- **Affinement** (aligneurs supplémentaires facturables) : si le supplément est déjà payé, l'approbation envoie la commande directement en `fabrication` (règle D7, avec une ligne d'audit).
- Le « rééquilibrage automatique des lignes » (lignes épinglées, bouton « Rééquilibrer ») concerne le **plan de paiement** du devis (`components/orders/plan-rebalance.ts`), pas le plan de traitement : voir chapitre 12.

### Le rôle designer

Le rôle `designer` existe dans la base et l'admin peut créer un compte designer (`components/users/create-user-dialog.tsx`). Les règles d'accès lui donnent les droits d'un planificateur sur les commandes où `assignedDesignerId` = son id. Mais **aucune route ni aucun écran ne remplit `assignedDesignerId`** dans le code actuel (seules les demandes complémentaires le recopient depuis la commande parente). En pratique, un designer ne voit donc aucune commande, sauf si quelqu'un remplit ce champ à la main en SQL (À vérifier avec le propriétaire si c'est voulu). Le travail de planification est fait par les admins.

## API

Toutes les routes commencent par `/api`. « Lecteurs » = dentiste propriétaire de la commande, `admin`, `super_admin`, `designer` assigné. « Planificateurs » = `admin`, `super_admin`, `designer` assigné. Le `technician` reçoit 403 partout.

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| POST | `/orders/:orderId/treatment-plans` | Planificateurs | Crée un plan `pending` (version suivante), après la porte de création. |
| GET | `/orders/:orderId/treatment-plans` | Lecteurs | Liste les plans, version la plus haute d'abord. Le dentiste ne reçoit pas les `pending`. |
| GET | `/treatment-plans/:id` | Lecteurs | Un plan. |
| GET | `/treatment-plans/:id/review` | Lecteurs | Le plan + odontogramme groupé par dent + toute la conversation de la commande + photos cliniques + IPR + métadonnées des PDF. C'est ce que lit l'écran. |
| PUT | `/treatment-plans/:id` | Planificateurs | Modifie nom, URL, totaux (et les colonnes `issued*` inutilisées). |
| PUT | `/treatment-plans/:id/result-view-url` | Planificateurs | Change l'URL du visualiseur et vide le cache du lien patient. |
| POST | `/treatment-plans/:id/mark-ready` | Planificateurs | `pending` → `ready` (envoi) ; sur un `rejected` : crée la version suivante en brouillon. |
| POST | `/treatment-plans/:id/approve` | Dentiste propriétaire (plan `ready`) ou admin | Approuve. |
| POST | `/treatment-plans/:id/reject` | Dentiste propriétaire (plan `ready`) ou admin | Rejette, corps `{ rejectionReason }`. |
| POST / DELETE / GET | `/treatment-plans/:id/movement-table-image` | Écriture : planificateurs ; lecture : lecteurs | Image du tableau des mouvements (champ multipart `file`). |
| POST / DELETE / GET | `/treatment-plans/:id/dental-treatment-table-image` | Idem | Image du tableau « traitement dentaire ». |
| POST | `/treatment-plans/:id/generate-public-link` | Planificateurs + dentiste propriétaire | Crée ou remplace le lien patient, corps `{ validDays? }`. |
| GET | `/treatment-plans/:planId/iprs` | Lecteurs | Lignes IPR du plan. |
| PUT | `/treatment-plans/:planId/iprs/:fromTooth/:toTooth` | Planificateurs | Remplace les entrées d'un contact, corps `{ entries: [{ step, value }] }`. |
| PUT | `/treatment-plans/:planId/iprs` | Planificateurs | Ancien format (une entrée sans étape), gardé pour les vieux clients. |
| DELETE | `/treatment-plans/:planId/iprs/:fromTooth/:toTooth` | Planificateurs | Efface un contact (sans erreur s'il est déjà vide). |
| PUT | `/treatment-plans/:id/documents/:kind` | Planificateurs | Dépose ou remplace un PDF (`kind` = `cbct_analysis` ou `cephalometric_analysis`). |
| GET | `/treatment-plans/:id/documents/:kind` | Lecteurs | Lit le PDF. |
| DELETE | `/treatment-plans/:id/documents/:kind` | Planificateurs | Vide l'emplacement (204, sans erreur s'il est déjà vide). |
| GET | `/public/treatment-viewer/:token` | Public | Données limitées du lien patient. |
| GET / POST | `/orders/:orderId/messages` et `/orders/:orderId/messages/with-attachments?category=` | Lecteurs (livrables : planificateurs) | Conversation de la commande, rattachée au dernier plan. |
| PUT | `/orders/:id/tooth-instructions` | Voir [10. Commandes](10-commandes.md) | Utilisée par le plan pour les taquets, avec `replaceTypes: ['attachment']`. |

WebSocket : espace `/treatment-chat`, jeton JWT dans `auth.token`, message `join` avec l'id de la commande.

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Seuls les admins et le designer assigné écrivent sur un plan. Le dentiste lit, approuve, rejette, mais ne planifie pas. | Planifier est le travail du labo. | `order-access.policy.ts` (`assertCanPlan`), appelé par chaque service du module. |
| Le dentiste ne voit que les plans envoyés (`ready`, `approved`, `rejected`). | Un brouillon apparaîtrait comme un second traitement « fantôme ». | `treatment-plan.service.ts` → `listForOrder`. |
| Pas de plan tant que les honoraires d'étude ne sont pas payés ou offerts (cas initial), ou tant que la demande n'est pas approuvée (aligneurs supplémentaires). | Le labo ne travaille pas avant d'être payé. | `treatment-plan-gate.ts` + `create()`. |
| Un plan n'est envoyé qu'avec un nombre d'aligneurs pour chaque arcade traitée (D4). | La production compte « X sur Y » à partir de ces totaux. | `plan-totals.ts` + `markReady()`. Le frontend copie la règle dans `ReadyAction`. |
| Le dentiste ne décide que sur un plan `ready` ; un plan `approved` ou `rejected` est définitif. Le rejet exige une raison. | Une décision ne se défait pas ; la raison est la trace de la demande de modification. | `approve()` / `reject()` + `RejectTreatmentPlanDto`. |
| Un plan rejeté n'est jamais modifié pour être renvoyé : on crée une nouvelle version. | Garder la preuve de ce que le dentiste a refusé. | `markReady()`, branche `rejected`. |
| Sur une demande complémentaire clôturée par un admin, toute étape du plan (créer, envoyer, renouveler, approuver, rejeter) répond 409 `SUPPLEMENTAL_CHARGE_NOT_ALLOWED`. Le contrôle se fait sous le verrou de la commande. | Sinon la demande serait rouverte et son supplément de nouveau payable. | `lockOpenRequest` dans `treatment-plan.service.ts`. |
| Ne jamais effacer un fichier du plan directement : passer par `releasePlanFile`, **après** l'écriture en base. | Après un renouvellement, deux versions partagent les mêmes fichiers. | `documents/plan-file-store.ts`. |
| IPR : deux dents voisines (même quadrant, ou 11/21, 41/31) ; 0 < mm ≤ 1.00 avec 2 décimales max ; étape de 1 au total d'aligneurs de l'arcade (99 si inconnu) ; une étape une seule fois par contact ; au plus une ligne sans étape ; 30 entrées max par contact. Une ligne déjà enregistrée et renvoyée sans changement est gardée même si elle sort de ces règles (ancienne ligne sans étape, ou étape au-delà d'un total baissé avant le contrôle des totaux) : enregistrer un contact ne doit jamais obliger à corriger d'abord une vieille ligne. L'éditeur repère une saisie par son étape, jamais par l'id de ligne (chaque enregistrement réécrit les lignes avec de nouveaux id). | Données cliniques : une erreur part en production. | `ipr/ipr-steps.rules.ts` (le serveur juge) ; copie dans `lib/orders/ipr-steps.ts`. |
| Les écritures IPR et PDF se font sous `SELECT … FOR UPDATE` sur la ligne du plan. | Un renouvellement en parallèle ne doit pas perdre ou casser une copie. | `treatment-plan-ipr.service.ts`, `treatment-plan-document.service.ts`, `markReady()`. |
| `storagePath` ne sort jamais du serveur. | Ne pas révéler l'arborescence du disque. | `PLAN_DOCUMENT_PUBLIC_SELECT` dans `dto/treatment-plan-document.dto.ts`. |
| Le lien patient ne montre que des données d'affichage, expire, et un lien remplacé cesse de répondre tout de suite (cache vidé). | Le lien circule hors de la plateforme. | `public-viewer.service.ts`, `generatePublicLink()`. |
| L'aperçu de partage ne contient aucune donnée de patient. | WhatsApp et les autres gardent les aperçus. | `app/created_for_you/layout.tsx`. |
| Les taquets du plan sont écrits avec `replaceTypes: ['attachment']`. | Sans ce filtre, la sauvegarde effaçait les consignes du dentiste (bug déjà corrigé). | `persistInstructions` dans `treatment-plan-review.tsx` ; contrôle dans `order.service.ts`. |

## Modifier ce module : recettes pas à pas

### Je veux ajouter un champ au plan (exemple : une note du labo)

1. `oralign-backend/prisma/schema.prisma`, modèle `TreatmentPlan` : ajouter `labNote String?`.
2. Nouvelle migration : dossier `oralign-backend/prisma/migrations/<AAAAMMJJhhmmss>_treatment_plan_lab_note/migration.sql` avec `ALTER TABLE "TreatmentPlan" ADD COLUMN IF NOT EXISTS "labNote" TEXT;` (méthode dans [3. Base de données](../03-base-de-donnees.md)). Le backend applique les migrations au démarrage (`prisma migrate deploy`).
3. `oralign-backend/src/treatment-plans/dto/treatment-plan.dto.ts` : ajouter le champ à `CreateTreatmentPlanDto` (avec `@IsOptional() @IsString() @MaxLength(…)`) et à `TreatmentPlanResponseDto`.
4. `services/treatment-plan.service.ts` : l'écrire dans `create()` et `update()`. **Décider s'il doit être copié au renouvellement** : si oui, l'ajouter au `select` et au `create` de la branche `rejected` de `markReady()`.
5. Frontend : `oralign-frontend/src/lib/types/treatment-plan.ts` (interface `TreatmentPlan`), puis `lib/api/treatment-plans.service.ts` / `lib/hooks/use-treatment-plans.ts` si une nouvelle mutation est nécessaire.
6. Affichage : une carte dans `components/orders/treatment-plan-review.tsx` (éditable si `canEdit`, lecture seule pour le dentiste).
7. Textes FR + EN dans `oralign-frontend/src/lib/i18n/dict.treatment-domain.ts` (jamais dans `dict.ts`).
8. Tests : un cas dans `treatment-plan.service.renewal.spec.ts` si le champ est copié. Vérifier à 375 px puis sur PC.

### Je veux changer la durée du lien patient (30 jours aujourd'hui)

1. `oralign-frontend/src/components/orders/treatment-plan-patient-link.tsx` : constante `LINK_VALID_DAYS`. Les textes utilisent `{days}`, rien d'autre à changer.
2. Le backend accepte 1 à 365 jours (`CreatePublicLinkDto` et `generatePublicLink()` dans `treatment-plan.service.ts`). Au-delà de 365, changer les deux.
3. Les liens déjà créés gardent leur date. Vérifier : générer un lien, lire « Expire le … » dans le panneau.

### Je veux ajouter un troisième PDF d'analyse (exemple : rapport de setup)

1. `schema.prisma` : ajouter la valeur à l'enum `TreatmentPlanDocumentKind`.
2. Migration : `ALTER TYPE "TreatmentPlanDocumentKind" ADD VALUE IF NOT EXISTS 'setup_report';`.
3. Backend : rien d'autre à changer en principe, `PLAN_DOCUMENT_KINDS` lit l'enum et le contrôleur valide `:kind` avec `ParseEnumPipe`. Ajouter un cas dans `documents/plan-document.rules.spec.ts`.
4. Frontend : `lib/types/treatment-plan.ts` (enum `TreatmentPlanDocumentKind` + ordre dans `TREATMENT_PLAN_DOCUMENT_KINDS`), icône dans `KIND_ICON` de `components/orders/treatment-plan-documents.tsx`.
5. Textes : `treatmentReview.analyses.kinds.setup_report.*` dans `dict.treatment-domain.ts` (copier les clés d'un emplacement existant).
6. Vérifier : `tsc` signale tout oubli dans les `Record<TreatmentPlanDocumentKind, …>`. Déposer un PDF, renouveler un plan rejeté, vérifier que la copie existe.

### Je veux changer une règle IPR (exemple : 0.50 mm maximum par entrée)

1. Backend : `oralign-backend/src/treatment-plans/ipr/ipr-steps.rules.ts`, constante `IPR_MAX_HUNDREDTHS` (100 = 1.00 mm). Adapter le message d'erreur de `validateIprEntries`.
2. Frontend : la copie dans `oralign-frontend/src/lib/orders/ipr-steps.ts` (`IPR_MAX_HUNDREDTHS`, et les pastilles `IPR_MM_CHIPS`).
3. Textes d'aide de l'éditeur dans `dict.treatment-domain.ts` s'ils citent la limite.
4. Tests : `ipr/ipr-steps.rules.spec.ts` (backend) et `src/lib/orders/ipr-steps.test.mjs` (frontend).
5. Les lignes déjà en base au-delà de la nouvelle limite restent lisibles ; seule une nouvelle sauvegarde du contact sera refusée.

### Je veux interdire les modifications d'un plan approuvé

Aujourd'hui, un admin peut encore changer l'URL, les totaux, l'IPR, les images et les PDF d'un plan `approved` (les PDF : décision du propriétaire). Si le propriétaire veut verrouiller :
1. Backend : ajouter un contrôle de statut dans `update()`, `updateResultViewUrl()` et les méthodes d'images (`treatment-plan.service.ts`), dans `replaceContact` / `upsert` / `remove` (`treatment-plan-ipr.service.ts`) et dans `upload` / `remove` (`treatment-plan-document.service.ts`). Renvoyer une erreur 409 avec un code stable (exemple `PLAN_LOCKED`).
2. Frontend : dans `TreatmentPlanReview`, passer `canEdit={isPlanner && !isApproved}` aux cartes.
3. Traduire le code d'erreur dans `dict.treatment-domain.ts`.
4. Tests : un cas par service dans les `*.spec.ts` existants.
5. Attention : les taquets sont sur la commande ; les verrouiller demande aussi une règle dans `order.service.ts`.

### Je veux changer l'image de partage WhatsApp du lien patient

1. Créer la nouvelle image (2400 × 1260 px). Garder logo et texte **dans le carré central** : WhatsApp recadre souvent en carré.
2. La mettre dans `oralign-frontend/public/og/` avec un **nouveau nom** (exemple `treatment-plan.<nouvelle-empreinte>.png`) : les fichiers de `public/` sont gardés en cache un an.
3. Changer `PREVIEW_IMAGE` dans `oralign-frontend/src/app/created_for_you/layout.tsx`.
4. Tester avec un **nouveau lien** (WhatsApp garde l'aperçu de chaque lien en mémoire), après déploiement ([6. Déploiement](../06-deploiement.md)).

### Je veux changer ce qui est copié au renouvellement

1. `treatment-plan.service.ts`, `markReady()`, branche `TreatmentPlanStatus.rejected` : le `select` du début lit les champs, le `tx.treatmentPlan.create` les copie, puis `createMany` pour l'IPR et les PDF.
2. Pour une copie de fichier : ne jamais dupliquer le chemin sans que `isPlanFileReferenced` (dans `plan-file-store.ts`) connaisse la nouvelle colonne, sinon un fichier partagé pourrait être effacé.
3. Test : `treatment-plan.service.renewal.spec.ts`.

## Demander à une IA

```text
Contexte : je maintiens Oralign (NestJS + Prisma côté backend, Next.js 16 + React 19 + TanStack Query côté frontend).
Je te colle le chapitre « 11. Plans de traitement » du manuel, puis ces fichiers :
- oralign-backend/src/treatment-plans/services/treatment-plan.service.ts
- oralign-backend/src/treatment-plans/controllers/treatment-plan.controller.ts
- oralign-backend/prisma/schema.prisma (seulement les modèles TreatmentPlan, TreatmentPlanIpr, TreatmentPlanDocument)
- oralign-frontend/src/components/orders/treatment-plan-review.tsx (la partie concernée)
- oralign-frontend/src/lib/i18n/dict.treatment-domain.ts (la partie concernée)

Ce que je veux : <décris le changement en une ou deux phrases, ex. « ajouter un champ note du labo visible par le dentiste »>.

Règles à respecter :
- Le serveur reste juge : toute règle (rôles, statut, IPR, PDF) est dans le backend, le frontend n'en est qu'une copie.
- Seuls admin / super_admin / designer assigné écrivent sur un plan (assertCanPlan). Le dentiste ne voit pas les plans pending.
- Un plan rejeté n'est jamais modifié : on crée une nouvelle version (markReady). Dis-moi si mon champ doit être copié au renouvellement.
- Ne jamais effacer un fichier du plan directement : releasePlanFile après l'écriture en base.
- Textes FR + EN dans dict.treatment-domain.ts, jamais dans dict.ts. Ne pas toucher src/components/ui/*.
- Écran pensé d'abord à 375 px de large.
- Garder les fins de ligne de chaque fichier (beaucoup sont en CRLF).
Donne-moi les changements fichier par fichier, dans l'ordre : schema → migration → DTO → service → contrôleur → type frontend → hook → composant → dictionnaire → tests, puis comment vérifier.
```

```text
J'ai un problème sur les plans de traitement d'Oralign. Je te colle le chapitre « 11. Plans de traitement » du manuel.
Ce qui se passe : <ex. « le dentiste ne voit pas la nouvelle version du plan » / « l'envoi du plan répond 400 »>.
Rôle connecté : <admin / dentist>. Statut du plan : <pending / ready / approved / rejected>. Statut de la commande : <...>.
Réponse de l'API (onglet Réseau du navigateur, F12) : <colle le code HTTP et le JSON, surtout errorCode>.
Logs du backend : <colle les lignes de `docker logs --tail 200 oralign-backend`>.
Explique-moi d'abord la cause probable en t'appuyant sur les règles du chapitre (porte de création, totaux D4, plans pending cachés au dentiste, demande clôturée 409), puis propose la correction la plus petite possible.
```

## Pièges connus

- **Les taquets sont partagés par toutes les versions.** Ils sont dans `OrderToothInstruction` (sur la commande), pas dans le plan. Changer un taquet sur la version 2 change aussi ce que montre la version 1 rejetée. L'IPR et les PDF, eux, sont par version.
- **Sauvegarder les taquets sans `replaceTypes: ['attachment']` efface les consignes du dentiste** (`no_attachments`, `do_not_move`, `no_ipr`, `extract`) : l'endpoint remplace tout. Bug déjà vu et corrigé, ne pas retirer le filtre.
- **L'IPR ne passe plus par `tooth-instructions`** : une ligne `ipr_value` y est refusée (400). Utiliser `/treatment-plans/:planId/iprs`.
- **Le dentiste ne voit pas une version renouvelée** tant qu'elle est `pending`. Ce n'est pas un bug : il faut cliquer « Marquer comme prêt pour examen ». Pendant les tests, c'est la première cause de « le plan a disparu ».

> **B tounsi :** Ki ta3mel renouvellement, el version el jdida w el 9dima yeta9asmou nafs el fichiers (PDF w tsawer). Ma tfasa5 7atta fichier b yeddek : dima `releasePlanFile`, w hiya ma tfasa5ch ken ki 7atta ligne ma3adech testa3mlou.

- **Les livrables de la conversation ne suivent pas le renouvellement.** Un message est rattaché au dernier plan au moment de l'envoi. Le renouvellement ne copie pas les messages, et la production ne lit que les livrables (`treatment_result`, `treatment_file`, `container`) des messages du **plan approuvé** (`production.selects.ts`). Un fichier posté sur la version 1 rejetée reste visible dans la conversation, mais le labo ne le verra pas dans le dossier de production : le reposter sur la nouvelle version.
- **Fichiers partagés après un renouvellement** : remplacer l'image de la version 2 effaçait autrefois celle de la version 1. Toute nouvelle colonne qui pointe vers un fichier du plan doit être ajoutée dans `isPlanFileReferenced` (`plan-file-store.ts`).
- **Nouveau modèle Prisma** : `PrismaService` expose les modèles par des « getters » écrits à la main (`oralign-backend/src/prisma/prisma.service.ts`). Sans getter, `tsc` échoue.
- **Dépôt de PDF** : l'option multer `defParamCharset: 'utf8'` est nécessaire, sinon « céphalométrie.pdf » arrive mal encodé. La limite multer vaut 25 Mo + 1 octet, car multer refuse un fichier qui **atteint** la limite. Les autres dépôts (images de tableaux, pièces jointes) n'ont pas cette option : les noms accentués peuvent y arriver abîmés.
- **pdf.js avec Turbopack** : ne pas lancer le worker avec `new Worker(new URL(…), { type: 'module' })` ; garder `GlobalWorkerOptions.workerSrc` et un seul `PDFWorker` partagé (`lib/pdf/pdf-document.ts`).
- **Liens de la cloche vers le plan** : ils utilisent `?tab=treatment-plans` (corrigé le 17 décembre 2026 ; avant, `?tab=treatment` ouvrait l'onglet par défaut). Les anciennes notifications déjà en base gardent `?tab=treatment` : `parseOrderDetailTab` de la page commande l'accepte comme synonyme. Un nouveau lien vers un onglet doit utiliser un nom que `parseOrderDetailTab` connaît.
- **Bannière « en fabrication » trompeuse** : après l'approbation, l'écran affiche « La commande est désormais en fabrication. » (`treatmentReview.approvedBanner.inManufacturing`), alors que la commande d'un cas initial passe en `treatment_approved` (devis et paiement d'abord).
- **« Nouveau plan » sur une commande déjà avancée** : l'admin voit toujours ce bouton. Sur une commande en `paid` ou `fabrication`, créer un plan remet la commande en `treatment_planning`, et approuver ce plan la remet en `treatment_approved`. Ne le faire qu'en connaissant la conséquence.
- **`PUT /treatment-plans/:id` ne vide pas le cache du lien patient** (seul `PUT …/result-view-url` le fait) : si l'URL change par cette route, le patient peut voir l'ancienne pendant 10 minutes au plus. Aucun contrôle de statut non plus : un plan approuvé reste modifiable.
- **Le lien patient est limité à 60 appels par heure** : en test, recharger souvent la page publique finit en 429.
- **Carte WhatsApp** : WhatsApp recadre en carré au centre et garde l'aperçu de chaque lien. Tester avec un lien neuf. Une nouvelle image = un nouveau nom de fichier.
- **Champs trompeurs** :
  - `DentalOrder.approvedTreatmentPlanId` est écrit à l'approbation mais lu nulle part : les lecteurs prennent « le dernier plan approuvé ».
  - `issuedUpperAligners` / `issuedLowerAligners` ne sont remplis par aucun écran.
  - Le commentaire du schéma sur `DentalOrder.totalAligners` dit que les totaux du plan ne sont « jamais remplis » : c'est faux depuis la règle D4, ils sont obligatoires à l'envoi.
  - L'événement `TreatmentPlanUpdated` a un écouteur, mais aucun code ne l'émet.
- **Un plan `pending` peut être lu par son id** par le dentiste propriétaire (`GET /treatment-plans/:id/review` n'applique que la règle de lecture). Seule la liste le cache. Le risque est faible, mais à savoir avant d'y mettre des données sensibles.
- **Images de tableaux** : le backend ne contrôle que le type déclaré par le navigateur (PNG, JPEG, WebP) et la taille, sans analyse du contenu, contrairement aux PDF.
- **Limite de connexion en test** : 10 connexions par 15 minutes par IP ; `docker restart oralign-backend` remet le compteur à zéro ([9. Pièges connus](../09-pieges-connus.md)).

## Tests

Backend (dans `oralign-backend`, ou dans le conteneur Node décrit au [2. Installation et outils](../02-installation-et-outils.md)) :

```bash
npx jest src/treatment-plans
```

Ce dossier contient :
- `treatment-plan-gate.spec.ts` (porte de création), `plan-totals.spec.ts` (règle D4) ;
- `services/treatment-plan.service.mark-ready.spec.ts`, `.renewal.spec.ts`, `.charge.spec.ts` (demandes clôturées, affinement payé), `.welcome-gift.spec.ts` ;
- `services/treatment-plan-ipr.service.spec.ts`, `dto/treatment-plan-ipr.dto.spec.ts`, `ipr/ipr-steps.rules.spec.ts`, `ipr/ipr-steps.summary.spec.ts` ;
- `services/treatment-plan-document.service.spec.ts`, `documents/plan-document.rules.spec.ts`, `documents/plan-file-store.spec.ts` ;
- `services/public-viewer.service.spec.ts`, `services/treatment-message.attachments.spec.ts`.

Frontend (dans `oralign-frontend`, Node 22.18 ou plus récent, qui lit directement les fichiers `.ts` importés) :

```bash
node --test src/lib/orders/ipr-steps.test.mjs src/lib/orders/ipr-chart-layout.test.mjs src/lib/orders/plan-status.test.mjs src/lib/orders/closed-request.test.mjs src/lib/hooks/plan-approval-refusal.test.mjs
npx tsc --noEmit
npx eslint src/components/orders/treatment-plan-review.tsx src/components/orders/treatment-plan-documents.tsx src/components/orders/treatment-plan-patient-link.tsx src/components/orders/ipr-steps-editor.tsx
```

Aucun test automatique ne couvre l'écran lui-même (`treatment-plan-review.tsx`, PDF, lien patient) : vérifier à la main à 375 px puis sur PC, avec un compte admin et un compte dentiste.

Test de bout en bout sur la pile Docker locale : `scripts/test-odontogram-fix.sh` (séparation commande / plan / devis et IPR). Il a été écrit avant l'IPR par étapes : À vérifier qu'il passe encore.
