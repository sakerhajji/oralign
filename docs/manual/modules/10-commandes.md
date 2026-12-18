# 10. Commandes (cas patients)

> **B tounsi :** El module hedha houwa el « commande » mta3 el tbib : yhadher dossier lel patient (tsawer, radio, scan 3D, CBCT, odontogramme w el prescription), ysajlou brouillon, w ba3d yab3athou lel labo. El admin ychouf el commande, ybaddel el statut ki yelzem, w yetba3 el demandes zeyda (aligneurs zeyda, remplacement, garantie).

## En bref

- Une **commande** (`DentalOrder`) est le dossier qu'un dentiste envoie au labo pour un patient : photos, radiographies, empreintes 3D (STL, PLY, OBJ), CBCT, prescription clinique et odontogramme (schéma des dents).
- Elle naît **brouillon** (`draft`) dans un assistant de 6 étapes, puis elle est **soumise** (`submitted`). Après, d'autres modules la font avancer : plan de traitement ([chapitre 11](11-plans-de-traitement.md)), devis ([chapitre 12](12-devis-packs-fidelite.md)), paiements ([chapitre 13](13-factures-paiements.md)), production ([chapitre 14](14-production-labo.md)).
- Rôles (enum `UserRole`) :
  - `dentist` : crée, modifie et archive **ses** commandes tant que les honoraires ne sont pas payés, soumet ses brouillons ;
  - `admin` / `super_admin` : voit et modifie tout, change le statut à la main, gère la corbeille et la purge ;
  - `designer` : lit seulement les commandes qui lui sont assignées, télécharge le ZIP labo, édite les taquets du plan ;
  - `technician` : aucun accès aux routes `/orders` (403), il passe par le module production.
- Une **demande complémentaire** (aligneurs supplémentaires, remplacement, gouttière de transfert, garantie) est une **commande enfant** rattachée au cas initial par `parentOrderId`. Elle a son propre assistant et ses propres routes.
- Objets principaux : `DentalOrder`, `OrderFile`, `OrderToothInstruction`, `UploadSession`, `OrderAuditLog`, `SupplementalOrderRequest`.

## Les écrans

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Liste des commandes | `/dashboard/orders` | DENTIST, ADMIN, DESIGNER | Onglets par phase (Toutes, Brouillon, Soumises, Plan de traitement, Devis envoyé, En fabrication, Terminée), recherche (code, patient, praticien), tri, période. Admin : filtre praticien, sélection multiple (changer le statut, archiver), bouton « Corbeille ». |
| Nouvelle commande | `/dashboard/orders/new` (option `?patientId=<uuid>`) | DENTIST, ADMIN | Assistant en 6 étapes. Avec `?patientId=` le patient est déjà choisi. Un dentiste « dormant » voit un message à la place. |
| Modifier une commande | `/dashboard/orders/[id]/edit` | DENTIST (avant paiement), ADMIN | Le même assistant, pré-rempli. Une commande enfant est redirigée vers son propre assistant. |
| Détail d'une commande | `/dashboard/orders/[id]` (option `?tab=order\|treatment-plans\|quote\|history`) | DENTIST, ADMIN, DESIGNER | En-tête (code, statut, type), bandeau des honoraires, demandes complémentaires, onglets Détails / Plan de traitement / Devis / Historique, livraisons d'aligneurs. Admin : « Changer le statut », « Tout télécharger (ZIP) ». Tous : « Fiche commande (PDF) ». |
| Demande complémentaire | `/dashboard/orders/[id]/supplemental/new?type=<kind>&requestId=<id>` | DENTIST propriétaire, ADMIN | Assistant de la demande enfant (`[id]` = le cas initial). `requestId` reprend un brouillon existant. |
| Reçu des honoraires | `/dashboard/orders/[id]/treatment-fee-invoice` | DENTIST, ADMIN | Voir [chapitre 13](13-factures-paiements.md). |

<img src="../images/d-orders-desktop.jpg" alt="La liste des commandes du praticien." width="820">

*La liste des commandes du praticien.*

<img src="../images/d-wizard-phone.jpg" alt="L'assistant de nouvelle commande, première étape, sur téléphone." width="300">

*L'assistant de nouvelle commande, première étape, sur téléphone.*

<img src="../images/d-wizard-files-desktop.jpg" alt="L'assistant de commande à l'étape des fichiers." width="820">

*L'assistant de commande à l'étape des fichiers.*

<img src="../images/a-order-desktop.jpg" alt="Le détail d'une commande vu par l'admin : en-tête, demandes complémentaires, honoraires, onglets." width="820">

*Le détail d'une commande vu par l'admin : en-tête, demandes complémentaires, honoraires, onglets.*

<img src="../images/d-supplemental-phone.jpg" alt="Le formulaire d'une demande complémentaire (aligneurs supplémentaires) sur téléphone." width="300">

*Le formulaire d'une demande complémentaire (aligneurs supplémentaires) sur téléphone.*

## Où est le code

### Backend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-backend/src/orders/order.module.ts` | Branche les contrôleurs et services du module (un service par sujet, voir le commentaire du fichier). |
| `oralign-backend/src/orders/controllers/order.controller.ts` | Toutes les routes `/api/orders` (commande, fichiers, envoi par morceaux, statut, actions en masse, export, honoraires). |
| `oralign-backend/src/orders/controllers/supplemental-order.controller.ts` | Routes des demandes complémentaires. |
| `oralign-backend/src/orders/dto/order.dto.ts` | Validation des entrées (`CreateOrderDto`, `SubmitOrderDto`, `OrderFilterDto`, `InitChunkedUploadDto`…) et forme de la réponse (`OrderResponseDto`). |
| `oralign-backend/src/orders/services/order.service.ts` | Cycle de vie : créer (idempotent), modifier, soumettre, archiver, restaurer, purger, statut manuel, actions en masse, odontogramme, code commande, règles d'accès. |
| `oralign-backend/src/orders/services/order-files.service.ts` | Fichiers : envoi, liste, corbeille, téléchargement (original ou variante), contrôle de taille et de nom. |
| `oralign-backend/src/orders/services/chunked-upload.service.ts` | Envoi par morceaux de 8 Mio (gros CBCT et scans 3D), reprise après coupure. |
| `oralign-backend/src/orders/services/upload-cleanup.service.ts` | Nettoyage toutes les 6 h : fichiers en corbeille depuis plus de 30 jours, sessions d'envoi abandonnées (24 h). |
| `oralign-backend/src/orders/services/order-storage.ts` | Dossier `uploads/`, tailles maximales par catégorie, chemins sûrs (`resolveUploadPath`). |
| `oralign-backend/src/orders/services/upload-slot.ts`, `scan-category.ts` | Le préfixe d'emplacement `<slot>__nom` ; la catégorie d'un scan 3D d'après son extension. |
| `oralign-backend/src/orders/services/order.mapper.ts` | Transforme la ligne Prisma en DTO (ce que chaque rôle peut voir). |
| `oralign-backend/src/orders/services/order-audit.service.ts` | Historique de la commande (`OrderAuditLog`) et vue unifiée `GET /orders/:id/history`. |
| `oralign-backend/src/orders/services/order-export.service.ts`, `order-pdf.service.ts`, `order-sheet-teeth.ts` | ZIP labo et fiche commande PDF. Les deux odontogrammes de la fiche (marques du dentiste, IPR du plan approuvé) utilisent les vraies dents de l'application : `assets/teeth-sprite.svg` (copie identique de `oralign-frontend/public/teeth-sprite.svg`, à garder synchronisée) est dessiné une fois par dent et par couleur en PNG dans le Chromium du service (`prepareToothPictures`, cache en mémoire, préchauffé au démarrage). Si le dessin échoue, la fiche retombe sur des couronnes vectorielles. Depuis le 2026-12-18 la fiche n'intègre **ni les photos du patient ni les aperçus des scans 3D** (décision du propriétaire) : seules les radiographies, avec leur date sous l'image (jamais le nom du fichier) ; tous les fichiers restent dans le tableau « Fichiers joints » et le ZIP. L'encadré patient montre le **pack choisi** (nom figé du devis **approuvé** + arcades), et « Conçu par » affiche le planificateur avec « Dr » (`plannerDisplayName`). |
| `oralign-backend/src/orders/order-kind.ts`, `order-status-groups.ts`, `coverage-window.ts` | Cas initial ou enfant ; statuts « fermés » ; fenêtre de couverture du pack. |
| `oralign-backend/src/orders/supplemental/` | Demandes complémentaires : règles pures (éligibilité, couverture, prix, validateurs), dépôt, services. |
| `oralign-backend/src/orders/draft-reminders/` | Relances des brouillons (règles, balayage horaire, envoi e-mail + notification). |
| `oralign-backend/src/media/file-security.ts` | Liste noire des extensions et scanner de contenu (exécutables, scripts, ZIP piégés). |
| `oralign-backend/src/media/media-processing.service.ts`, `src/media/processors/` | Traitement asynchrone : variantes d'image, métadonnées ZIP, modèle 3D GLB + vignette. |
| `oralign-backend/src/common/access/order-access.policy.ts` | LA règle d'accès aux commandes (qui voit quoi). |
| `oralign-backend/src/common/utils/code-naming.util.ts` | Slug du nom patient + date pour le code commande. |
| `oralign-backend/src/users/activity/doctor-ordering.policy.ts` | Refus pour un dentiste « dormant » (voir [chapitre 15](15-comptes-patients-utilisateurs.md)). |
| `oralign-backend/src/notifications/listeners/notifications.listener.ts` | Ce qui se passe après la soumission (cloche des admins + e-mails). |

### Frontend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-frontend/src/app/dashboard/orders/page.tsx` | Liste, onglets par phase (`STATUS_TABS`), actions en masse, corbeille admin. |
| `oralign-frontend/src/app/dashboard/orders/new/page.tsx`, `[id]/edit/page.tsx` | Pages qui montent l'assistant. |
| `oralign-frontend/src/app/dashboard/orders/[id]/page.tsx` | Détail, onglets, bandeau des honoraires (`TreatmentFeeGateBanner`), droits des boutons (`headerActions`). |
| `oralign-frontend/src/app/dashboard/orders/[id]/supplemental/new/page.tsx` | Page de l'assistant des demandes complémentaires. |
| `oralign-frontend/src/components/orders/order-wizard.tsx` | L'assistant de commande (6 étapes, sauvegarde, soumission). |
| `oralign-frontend/src/components/orders/wizard/` | Kit visuel partagé avec l'assistant complémentaire (`wizard-primitives.tsx`) et ordre des dents (`tooth-contacts.ts`). |
| `oralign-frontend/src/components/orders/order-file-upload.tsx` | Emplacements de fichiers, envoi, bloc CBCT, contrôle côté navigateur (`sniffClientThreat`). |
| `oralign-frontend/src/components/orders/image-edit-dialog.tsx`, `src/lib/orders/photo-edit.ts`, `photo-edit-cache.ts` | Éditeur de photo (rotation, miroir, recadrage) et brouillons de photos dans le navigateur. |
| `oralign-frontend/src/components/orders/odontogram-selector.tsx`, `tooth-art.ts` | Odontogramme (couleurs, palettes par écran, dessin des dents). |
| `oralign-frontend/src/components/orders/model-viewer/` | Visionneuse 3D (STL, PLY, OBJ, GLB en couleur). |
| `oralign-frontend/src/components/orders/order-status-change-dialog.tsx`, `order-status-badge.tsx`, `order-history.tsx` | Changement de statut admin, badge, historique. |
| `oralign-frontend/src/components/orders/treatment-fee-payment-dialog.tsx` | Fenêtre de paiement ouverte après la soumission ([chapitre 13](13-factures-paiements.md)). |
| `oralign-frontend/src/components/orders/supplemental/` | Assistant, panneau et actions des demandes complémentaires. |
| `oralign-frontend/src/lib/chief-complaint.ts` | Motif de consultation : cases à cocher rangées dans une seule chaîne. |
| `oralign-frontend/src/lib/api/orders.service.ts`, `chunked-upload.ts`, `supplemental-orders.service.ts` | Appels HTTP. |
| `oralign-frontend/src/lib/hooks/use-orders.ts`, `order-keys.ts`, `use-supplemental-orders.ts` | Hooks TanStack Query et clés de cache. |
| `oralign-frontend/src/lib/schemas/index.ts` | `orderClinicalSchema` / `createOrderSchema` (zod) : filtre le contenu envoyé par l'assistant. |
| `oralign-frontend/src/lib/types/enums.ts`, `entities.ts`, `patient.ts`, `billing.ts`, `supplemental-order.ts` | Types : `OrderStatus`, `ToothInstructionType`, `DentalOrder`, `CreateOrderDto` (dans `patient.ts`), `OrderFileCategory` (dans `billing.ts`). |
| `oralign-frontend/src/lib/orders/order-navigation.ts` | Liens (édition, cas parent, assistant complémentaire). |
| `oralign-frontend/src/lib/i18n/dict.ts` (`orderForm.*`, `orders.statusLabel.*`, `ordersPage.*`, `orderDetail.*`), `dict.supplemental-orders-domain.ts` | Textes FR/EN existants. |

## Les données

Schéma complet : [Base de données](../03-base-de-donnees.md). Fichier : `oralign-backend/prisma/schema.prisma`.

```mermaid
erDiagram
    PATIENT ||--o{ DENTAL_ORDER : "a"
    DENTAL_ORDER ||--o{ DENTAL_ORDER : "cas initial -> enfants"
    DENTAL_ORDER ||--o| SUPPLEMENTAL_ORDER_REQUEST : "réponses d'un enfant"
    DENTAL_ORDER ||--o{ ORDER_FILE : "fichiers"
    DENTAL_ORDER ||--o{ ORDER_TOOTH_INSTRUCTION : "odontogramme"
    DENTAL_ORDER ||--o{ UPLOAD_SESSION : "envois en cours"
    DENTAL_ORDER ||--o{ ORDER_AUDIT_LOG : "historique"
```

**`DentalOrder`** (une ligne = un cas ou une demande enfant). Champs clés :

| Champ | Sens |
|---|---|
| `orderCode` (unique) | Code lisible, voir « Code commande » plus bas. |
| `doctorId`, `patientId` | Dentiste propriétaire et patient (suppression `Restrict` : un dentiste ou un patient avec commandes ne peut pas être effacé). |
| `assignedDesignerId` | Designer assigné (lui seul, avec les admins, peut lire la commande en plus du dentiste). |
| `status` (`OrderStatus`) | Étape du cycle de vie (voir plus bas). |
| `orderType` (`OrderType`), `parentOrderId` | `initial` sans parent ; `additional_aligners`, `replacement`, `transfer_template`, `warranty` avec un parent. Une contrainte SQL `DentalOrder_order_type_parent_check` impose ce couple. |
| `patientStage`, `archTreatment`, `treatBothArch`, `chiefComplaint`, `treatmentPlan`, `apRelationship`, `elastics`, `openBite`, `midline`, `ipr`, `biteRamps`, `expansion`, `crossbite`, `spaces`, `extractions` | Prescription clinique. Ce sont des **chaînes libres** : l'assistant y range des valeurs anglaises fixes (`'Full Arch'`, `'Priority'`, `'No expansion'`…) que l'écran et le PDF traduisent. |
| `dontMoveOption`, `anteroposteriorRelationship`, `specialInstructions`, `additionalInstructions`, `wantsManufacturing`, `materials` | Champs hérités : gardés et affichés, mais l'assistant actuel ne les édite plus. |
| `useCbctWithScans` | Le dentiste demande l'analyse CBCT. |
| `cbctFeeAmount`, `cbctFeeCurrency` | Prix du supplément CBCT **copié** au moment de la demande (brouillon seulement), jamais envoyé par le client. |
| `submittedAt`, `termsAcceptedAt` | Date de soumission et d'acceptation des conditions générales (les deux posées à la soumission). |
| `studyFeeHt` | Valeur de l'étude figée à la soumission (déduite plus tard d'un pack, voir [chapitre 12](12-devis-packs-fidelite.md)). |
| `adminSeenAt` | Première ouverture par un admin (badge « nouvelles commandes »). |
| `deletedAt` | Archivage (soft delete : la ligne reste en base). |
| `treatmentFee*` | Honoraires de traitement : paiement, virement, retenue, timbre. Voir [chapitre 13](13-factures-paiements.md). `treatmentFeePaidAt` verrouille la commande pour le dentiste. |
| `welcomeGift*` | Cadeau de bienvenue appliqué à la soumission. Voir [chapitre 13](13-factures-paiements.md). |
| `coverageStartedAt`, `coverageExpiresAt` | Fenêtre de couverture du pack (cas initial), démarre à la première remise d'aligneurs. |
| `totalAligners` | Taille de la série remise au patient (module livraisons). |
| `draftRemindersSent` (0 à 2), `lastDraftReminderAt` | Relances de brouillon (contrainte SQL `DentalOrder_draft_reminders_sent_check`). |

**Autres tables du module :**

- `OrderToothInstruction` : une marque sur une dent (`toothNumber` FDI 11–48, `type`, `value`, `note`), unique par (commande, dent, type). Types du dentiste : `no_attachments`, `do_not_move`, `no_ipr`, `extract`. Type du planificateur : `attachment`. `ipr_value` n'est plus écrit ici (l'IPR vit dans `TreatmentPlanIpr`, [chapitre 11](11-plans-de-traitement.md)). `precision_cut` est réservé, ne jamais l'écrire.
- `OrderFile` : un fichier. `category` (`OrderFileCategory`), `originalName` (nom client **avec** le préfixe d'emplacement `<slot>__`), `generatedName` / `fileName` (nom propre sur disque), `relativePath` (sous `uploads/`), `orderIndex` (numéro dans la catégorie), `processingStatus` (`MediaProcessingStatus` : `pending`, `processing`, `completed`, `failed`, ou `null` si rien à calculer), `variants` (JSON des variantes, chemins jamais renvoyés par l'API), `mediaMetadata`, `deletedAt` (corbeille).
- `UploadSession` : un envoi par morceaux en cours (`totalBytes`, `chunkSize`, `totalChunks`, `receivedChunks[]`, `status` : `active`, `assembling`, `completed`, `failed`).
- `OrderAuditLog` : historique (`action`, `changes` {champ: {from, to}}, `metadata`, acteur figé par nom et rôle). Jamais de chemin de fichier dedans.
- `SupplementalOrderRequest` (une par enfant) : réponses typées du formulaire (une colonne et un enum par question), `coverageStatus` (`review_required`, `included`, `chargeable`, `warranty_approved`, `warranty_rejected`), `reviewStatus` (`draft`, `pending`, `approved`, `rejected`), `idempotencyKey`, `correctionNumber`, prix HT `chargeHt`. Ses dents et contacts sont dans `SupplementalToothSelection` et `SupplementalToothContact` (jamais dans `OrderToothInstruction`). Schéma détaillé : `docs/supplemental-orders-erd.md`.

**Enums utiles :** `OrderStatus`, `OrderType`, `PatientStage` (`initial`, `refinement`, `retainer`), `ArchTreatment` (`upper`, `lower`, `both`), `ToothInstructionType`, `OrderFileCategory` (`right_photo`, `front_photo`, `left_photo`, `upper_photo`, `lower_photo`, `orthopantomography`, `stl`, `ply`, `obj`, `zip`, `pdf`, `image`, `video`, `other`).

## Comment ça marche

### 1. Le cycle de vie (statuts)

Valeurs actuelles de `OrderStatus` : `draft`, `submitted`, `under_review`, `treatment_planning`, `treatment_plan_ready`, `revision_requested`, `treatment_approved`, `quotation_sent`, `payment_plan_selected`, `payment_pending`, `payment_review`, `paid`, `fabrication`, `ready_to_ship`, `shipped`, `finished`, `canceled`. Valeurs héritées encore en base : `in_review`, `approved`, `rejected`, `cancelled`.

Chemin normal d'un cas initial (qui écrit le statut entre parenthèses) :

```mermaid
stateDiagram-v2
    [*] --> draft : assistant
    draft --> submitted : dentiste soumet
    submitted --> treatment_planning : 1er plan créé
    treatment_planning --> treatment_plan_ready : plan envoyé
    treatment_plan_ready --> revision_requested : plan refusé
    revision_requested --> treatment_planning : nouvelle version
    treatment_plan_ready --> treatment_approved : plan approuvé
    treatment_approved --> quotation_sent : devis envoyé
    quotation_sent --> payment_plan_selected : devis accepté
    quotation_sent --> canceled : devis refusé
    payment_plan_selected --> fabrication : devis payé
    fabrication --> finished : toutes les étapes livrées
```

- `draft → submitted` : `OrderService.submitOrder` (ce module).
- `treatment_planning`, `treatment_plan_ready`, `revision_requested`, `treatment_approved` : `oralign-backend/src/treatment-plans/services/treatment-plan.service.ts` ([chapitre 11](11-plans-de-traitement.md)). Le premier plan ne peut être créé que si les honoraires sont payés ou offerts (cadeau), sauf si le prix configuré `defaultTreatmentFee` vaut 0.
- `quotation_sent`, `canceled` (devis refusé), `payment_plan_selected`, retour à `treatment_approved` (devis retiré), `fabrication` (devis payé) : module devis/paiements (`src/quotations/`, `src/payments/`, chapitres 12 et 13). Pendant le paiement, l'ordre passe par `payment_pending` / `payment_review` (virement à vérifier).
- `finished` : automatique quand toutes les étapes du devis sont livrées (`quotation-payment-plan.service.ts`, `production-batch-projection.ts`).
- `under_review`, `ready_to_ship`, `shipped` : pour un cas initial, aucune écriture automatique trouvée dans le code ; seul l'admin les pose avec « Changer le statut ». `under_review` est aussi le statut d'une demande enfant approuvée.
- `paid` : ancien statut ; les paiements passent maintenant directement à `fabrication`. L'écran l'affiche « En fabrication ».

**Changement manuel (admin)** : `PUT /api/orders/:id/status` (bouton « Changer le statut », `order-status-change-dialog.tsx`). Aucune machine à états : l'admin peut avancer ou reculer. Effets : retour à `draft` efface `submittedAt` ; passer un brouillon plus loin remplit `submittedAt` ; passer un cas en `shipped` ou `finished` démarre la fenêtre de couverture (une seule fois, jamais déplacée). Les plans et devis ne sont **pas** modifiés. Le dentiste reçoit une notification. La raison saisie va dans l'historique.

Groupes de statuts (`order-status-groups.ts`) : « fermés » = `finished`, `canceled`, `cancelled`, `rejected` ; « inactifs » = fermés + `draft`. Un nouveau statut compte comme « ouvert » tant qu'on ne l'ajoute pas à la liste des fermés.

### 2. Le code commande

`OrderService.generateOrderCode` + `common/utils/code-naming.util.ts` :

- format `<NomPatient>_AAAAMMJJ`, par exemple `Foulen_Ben_Foulen_20261217` (date UTC, accents retirés, 40 caractères maximum pour le nom) ;
- si un code commençant par la même racine existe déjà **aujourd'hui** pour un cas initial, suffixe `-NN` : `Foulen_Ben_Foulen_20261217-02` ;
- nom non latin (arabe…) : le nom disparaît, il reste `20261217` (+ suffixe) ;
- une demande enfant prend le code du cas + type + rang : `<code du cas>-ADD-01` (aligneurs supplémentaires), `-REP-` (remplacement), `-TRF-` (gouttière de transfert), `-WAR-` (garantie). Le rang = plus grand existant + 1, calculé sous verrou du cas.

### 3. L'assistant de commande (6 étapes)

Fichier : `oralign-frontend/src/components/orders/order-wizard.tsx` (tableau `steps`).

| # | Étape (FR) | Ce qu'on demande | Obligatoire pour avancer / soumettre |
|---|---|---|---|
| 1 | Patient | Admin : choisir d'abord le praticien. Puis un patient existant (recherche nom / téléphone / e-mail) ou un **nouveau patient** (nom, date de naissance, sexe, au moins une condition clinique ; photo, e-mail, téléphone E.164, adresse, notes en option). | Oui. « Continuer » crée le patient si besoin **et le brouillon**. |
| 2 | Photos du patient | 8 emplacements : profil, visage au repos, sourire, latérale gauche, occlusion frontale, latérale droite, occlusale supérieure, occlusale inférieure. | Non |
| 3 | Radiographies & empreintes | Panoramique, téléradiographie de profil, interrupteur « CBCT demandé » (avec le prix du supplément), 4 emplacements 3D (arcade supérieure, inférieure, 1re et 2e occlusion), bloc CBCT (ZIP ou DICOM) visible si CBCT demandé. | CBCT : si l'interrupteur est actif, un fichier CBCT est exigé à la soumission. |
| 4 | Plan de traitement | Stade (`initial` / `refinement` / `retainer`), arcade(s), motif de consultation (cases à cocher + « Autre »), plan (`Full Arch`, `Anterior Only`, `4 - 4 only`, `Dont Move 6 - 7 only`), relation antéro-postérieure. | Stade, arcade, motif, plan. |
| 5 | Mouvements avancés | Odontogramme d'abord, puis élastiques (type + notes), béance, milieu, plans de morsure, expansion, articulé croisé, espaces, IPR (`Priority` / `If necessary` / `No IPR`), extractions (texte). | Non |
| 6 | Vérifier & soumettre | Résumé complet, montant (honoraires + CBCT, HT et TTC, ou lignes barrées si cadeau), case des conditions générales, case de vérification. | Les deux cases. |

**Quand l'assistant enregistre-t-il ?** (`saveDraft`)

- « Continuer » à l'étape 1 crée le brouillon (`POST /api/orders`) puis enregistre l'odontogramme (`PUT /api/orders/:id/tooth-instructions`). Les fichiers des étapes 2 et 3 ont besoin de l'id de la commande : c'est pour ça que le brouillon naît tôt.
- Les fichiers sont envoyés **tout de suite**, emplacement par emplacement.
- Depuis le 17 décembre 2026, **chaque changement d'étape enregistre le brouillon** : « Continuer » à toutes les étapes, et aussi « Précédent » et un clic sur le numéro d'une étape dès que le brouillon existe (fonction `saveThenGo` dans `order-wizard.tsx`). `saveDraft` compare avec la dernière version envoyée (`lastSavedRef`) et n'appelle pas l'API si rien n'a changé. Le message « Commande mise à jour » apparaît donc seulement quand quelque chose a changé.
- Rien n'est renvoyé si rien n'a changé (comparaison avec `lastSavedRef`) : pas de requête, pas de toast.
- L'assistant initial enregistre à chaque changement d'étape, mais pas pendant la frappe : une réponse tapée puis l'onglet fermé sans changer d'étape est perdue. L'assistant des demandes complémentaires, lui, enregistre aussi 1,5 s après la dernière frappe.

**Création idempotente** (sans doublon) : l'assistant envoie un en-tête `Idempotency-Key` (UUID tiré une fois par assistant, `createKeyRef`). Si le téléphone perd la réponse et que le dentiste reclique, le backend renvoie le brouillon déjà créé au lieu d'en créer un second. La clé est gardée 15 minutes dans le cache partagé (Redis) sous `orders:create:<userId>:<clé>`. Si le cache est en panne, la création marche quand même, sans cette protection.

**Patient créé dans l'assistant** : une seule création par clic grâce à une promesse gardée (`newPatientPromiseRef`), parce que « Continuer » appelle deux fois `ensurePatientReady`. La liste de choix charge les **100 patients les plus récents** (`limit: 100`) et la recherche filtre cette liste dans le navigateur. Le lien `?patientId=` charge le patient à part, même s'il n'est pas dans les 100.

**Motif de consultation** (`lib/chief-complaint.ts`) : la colonne `chiefComplaint` est une seule chaîne. Les cases cochées sont rangées en libellés anglais séparés par `, `, puis le texte « Autre » à la fin (`packChiefComplaint`). Au rechargement, `unpackChiefComplaint` découpe sur `,` et les tirets ; tout morceau inconnu retourne dans « Autre ». Pour un patient existant, le motif est pré-rempli avec ses conditions cliniques (une fois, tant que le dentiste n'y a pas touché). Modifier le motif de la commande ne modifie jamais la fiche patient.

**Odontogramme** (`odontogram-selector.tsx`, mode `movement`) : le dentiste colore une dent avec 4 marques : « No Attachments » (bleu), « Do Not Move » (rouge), « No IPR » (vert), « Extract » (orange). Plusieurs marques se combinent, sauf « Extract » qui est exclusive : à l'enregistrement, une dent à extraire perd ses autres marques. L'enregistrement envoie toujours `replaceTypes: [no_attachments, do_not_move, no_ipr, extract]` : le backend efface et réécrit seulement ces 4 types, et ne touche pas aux taquets (`attachment`) posés par le planificateur. Le dessin des dents vient de `public/teeth-sprite.svg` (environ 2 Mo, chargé seulement à l'étape 5).

### 4. Les fichiers

**Emplacements (slots).** Chaque fichier est envoyé avec un nom préfixé `<clé d'emplacement>__<nom client>` (`withSlotName`). Ce préfixe reste en base dans `originalName` : il permet de remettre la photo dans la bonne case, de légender le PDF et de nommer les fichiers du ZIP labo.

| Clé | Étape | Catégorie stockée |
|---|---|---|
| `profile` | Photos | `left_photo` |
| `face-rest` | Photos | `image` |
| `smile` | Photos | `front_photo` |
| `left-lateral` | Photos | `left_photo` |
| `frontal-occlusion` | Photos | `front_photo` |
| `right-lateral` | Photos | `right_photo` |
| `upper-occlusal` / `lower-occlusal` | Photos | `upper_photo` / `lower_photo` |
| `panoramic` | Radios | `orthopantomography` |
| `profile-tele` | Radios | `image` |
| `upper-stl`, `lower-stl`, `first-occlusion`, `second-occlusion` | 3D | `stl`, ou `ply` / `obj` selon l'extension |
| bloc CBCT | Radios | `zip` (archive), `image` (fichiers `.dcm` seuls), `other` (autres fichiers libres) |

Plusieurs emplacements partagent une catégorie : la catégorie seule ne dit pas l'emplacement, c'est le préfixe qui le dit.

**Photos.** L'éditeur (`image-edit-dialog.tsx`) permet rotation, miroir, recadrage et zoom. Les retouches restent **dans le navigateur** jusqu'à « Enregistrer » : mémoire puis IndexedDB (`lib/orders/photo-edit-cache.ts`), par utilisateur, commande et emplacement, effacées après un envoi réussi, à la déconnexion, ou au bout de 7 jours. Bouton Copier / Coller entre emplacements (en mémoire, sans le presse-papiers du système).

**Scans 3D.** Chaque emplacement 3D accepte STL, PLY et OBJ ; le backend range le fichier dans la catégorie de son extension (`resolveUploadCategory`). En arrière-plan, `src/media/processors/mesh/` calcule une vignette `__thumb.webp` et un modèle `__model.glb` (avec les couleurs du scanner pour PLY/OBJ). La visionneuse (`components/orders/model-viewer/`) charge d'abord le GLB, sinon le fichier d'origine.

**CBCT.** Si « CBCT demandé » est actif :

- le prix du supplément (`CompanyBillingSettings.cbctSupplementFee`, s'il est activé et > 0) est **copié** sur la commande par le serveur, seulement tant qu'elle est en brouillon ; désactiver l'interrupteur efface la copie ; après la soumission le prix ne bouge plus ;
- la soumission est refusée (`400 CBCT_FILES_MISSING`) s'il n'y a ni fichier `zip`, ni fichier `other`, ni fichier `.dcm` ;
- si le dentiste a choisi des fichiers CBCT sans cliquer « Envoyer », l'assistant demande confirmation avant de changer d'étape.

**Envoi par morceaux** (gros fichiers). Au-delà de 32 Mio (`CHUNKED_UPLOAD_THRESHOLD_BYTES`), le navigateur passe par `lib/api/chunked-upload.ts` :

```mermaid
sequenceDiagram
    participant N as Navigateur
    participant A as API /orders/:id/files/chunked
    N->>A: POST (nom, taille, catégorie)
    A-->>N: uploadId, chunkSize 8 Mio, morceaux déjà reçus
    loop chaque morceau manquant (3 essais)
        N->>A: PUT .../chunks/:index
    end
    N->>A: POST .../complete
    A->>A: assemble sur disque, scanne, déplace, crée OrderFile
    A-->>N: le fichier
```

Les morceaux vont dans `uploads/tmp/chunked/<sessionId>/`. Réouvrir la même session (même commande, même utilisateur, même fichier) reprend là où on s'est arrêté. Même nom + même taille + même catégorie déjà présents sur la commande : `409`. Session non touchée depuis 24 h : supprimée par le nettoyage.

**Règles de sécurité et tailles** (`order-files.service.ts` `validateFile`, `media/file-security.ts`) :

- taille max : 50 Mo par fichier ; 1 Go pour `zip`, `stl`, `ply`, `obj` (`order-storage.ts`). Multer coupe aussi à 1 Go et 20 fichiers par requête ;
- tout type est accepté **sauf** les scripts et exécutables (liste noire `CODE_EXTENSIONS` : `.exe`, `.js`, `.sh`, `.php`, `.html`, `.svg`…) ;
- nom avec `..`, `/` ou `\` refusé ;
- le contenu est scanné : signature d'exécutable, extension qui ne correspond pas au contenu, marqueurs de script, en-tête PLY / OBJ invalide, ZIP contenant un fichier dangereux, chemin piégé ou bombe de compression (le ZIP n'est jamais décompressé) ;
- le navigateur fait un premier contrôle rapide (`sniffClientThreat`) pour un message immédiat ; le serveur reste l'autorité.

**Stockage et téléchargement.** Fichier sur disque : `uploads/orders/<orderId>/<catégorie>/<Dentiste>_<Patient>_<catégorie>_<NNN>.<ext>`. Images : variantes `thumb` (300 px), `md` (800 px), `lg` (1600 px) en WebP + `avif` (800 px). On lit une variante avec `?variant=thumb|md|lg|avif|model` ; tant qu'elle n'est pas prête, l'original est servi. Les chemins ne sortent jamais dans l'API.

**Corbeille.** Supprimer un fichier le met en corbeille (`deletedAt`), le fichier reste sur disque. Le nettoyage (`upload-cleanup.service.ts`, toutes les 6 h) efface définitivement les fichiers en corbeille depuis plus de 30 jours.

### 5. La soumission

```mermaid
sequenceDiagram
    participant D as Dentiste
    participant W as Assistant
    participant B as Backend
    D->>W: Soumettre (CGV + vérification cochées)
    W->>B: PUT /orders/:id (dernières réponses)
    W->>B: POST /orders/:id/submit {termsAccepted: true}
    B->>B: brouillon ? CGV ? fichier CBCT ? dentiste actif ?
    B->>B: status=submitted, studyFeeHt figé, cadeau éventuel
    B-->>W: commande soumise
    B--)B: événement order.submitted (cloche admins + e-mails)
    W->>D: carte cadeau OU fenêtre de paiement des honoraires
```

Contrôles du serveur, dans l'ordre : commande initiale, statut `draft`, `termsAccepted === true`, fichier CBCT si demandé, dentiste non dormant (verrou en base). Dans la même transaction : `submittedAt`, `termsAcceptedAt`, `studyFeeHt`, et le cadeau de bienvenue (`WelcomeGiftService.applyOnSubmit`).

Après la réponse, l'assistant :

- si la réponse porte `welcomeGift` : carte de remerciement pour le dentiste (toast pour un admin), pas de paiement ;
- si `treatmentFeePaidAt` est déjà rempli : va directement au détail ;
- sinon : ouvre `TreatmentFeePaymentDialog` (virement avec reçu, carte, et espèces / chèque pour l'admin). Fermer la fenêtre mène au détail, où le bandeau des honoraires reste visible. Tout le détail de l'argent : [chapitre 13](13-factures-paiements.md).

**Verrou après paiement** : dès que `treatmentFeePaidAt` est rempli, le dentiste ne peut plus modifier la commande, ni ses fichiers, ni son odontogramme, ni l'archiver (`ensureOrderNotLockedByPayment`, 403). L'admin et le designer gardent la main. Avant le paiement, le dentiste peut modifier sa commande même après soumission.

### 6. Relances des brouillons

`src/orders/draft-reminders/` : un balayage **toutes les heures** cherche les brouillons non modifiés.

- 1re relance après 3 jours sans modification, 2e après 7 jours ; jamais plus de 2 par brouillon ; au moins 4 jours entre deux.
- « Modification » = la plus récente de : `DentalOrder.updatedAt`, la demande complémentaire, ou une ligne d'historique (fichier, odontogramme…). Une relance ne compte pas comme modification.
- Brouillon sans modification depuis plus de 30 jours : abandonné, jamais relancé (compteur mis à 2).
- Seulement pour un dentiste approuvé, actif, non supprimé et non dormant ; vaut aussi pour les brouillons de demandes complémentaires dont le cas est vivant.
- Envoi : e-mail + notification dans l'application (`draft-reminder-notices.listener.ts`). Interrupteur admin `draftReminderEnabled` dans les paramètres de facturation (`/account/billing-settings`), actif par défaut.

### 7. Le détail côté admin

Sur `/dashboard/orders/[id]`, un admin :

- marque la commande « vue » à l'ouverture (`POST /orders/:id/mark-seen`, efface le badge « nouvelles commandes ») ;
- change le statut (« Changer le statut ») ;
- télécharge la fiche PDF (tous les rôles) et le ZIP labo (admin et designer : les fichiers rangés par dossiers nommés en FR ou EN, plus la fiche PDF ; `order-data.json` seulement si la fiche PDF échoue) ;
- enregistre un paiement des honoraires, saisit un virement, fixe le prix d'une demande enfant (bandeau du haut, [chapitre 13](13-factures-paiements.md)) ;
- traite les demandes complémentaires (approuver / refuser) ;
- archive la commande ;
- lit l'onglet « Historique » (création, modifications champ par champ, fichiers, statuts, plans, devis, paiements, livraisons).

### 8. Archivage, corbeille et purge

| Action | Qui | Règle |
|---|---|---|
| Archiver (`DELETE /orders/:id`) | DENTIST propriétaire (avant paiement), ADMIN | Cas initial seulement. Refusé (`409 SUPPLEMENTAL_ACTIVE_CHILDREN`) si une demande enfant est encore ouverte (brouillon compris). |
| Voir la corbeille | ADMIN | Liste avec `includeDeleted=true` : seulement les commandes archivées. |
| Restaurer | ADMIN | Cas initial seulement ; idempotent. |
| Purger (définitif) | ADMIN | La commande doit d'abord être archivée (`400 NOT_ARCHIVED`). Refusé (`409`) si elle a un devis, un paiement, un plan, une livraison, une demande enfant, un acte de production ou un cadeau de bienvenue. Sinon : lignes supprimées, puis fichiers effacés du disque. |
| En masse | ADMIN | 200 ids max (100 pour la purge). Les lignes bloquées sont comptées (`skipped` / `blocked`) sans faire échouer le lot. |

Un enfant ne passe jamais par ces routes : son brouillon s'archive par `DELETE /orders/supplemental-requests/:requestId`.

### 9. Les demandes complémentaires (commandes enfants)

Quatre types : `additional_aligners` (« Aligneurs supplémentaires »), `replacement` (« Remplacement d'aligneurs »), `transfer_template` (« Gouttière de transfert des taquets »), `warranty` (« Demande sous garantie »).

```mermaid
flowchart LR
    A[Cas initial éligible] --> B[Brouillon enfant]
    B -->|sauvegarde auto| B
    B -->|Soumettre| C[submitted / pending]
    C -->|Admin approuve| D[under_review / approved]
    C -->|Admin refuse| E[rejected]
    D -->|gratuit| F[plan ou fabrication]
    D -->|payant: prix HT fixé puis payé| F
    E -->|garantie refusée| G[remplacement payant accepté par le dentiste]
```

- **Éligibilité** (`supplemental-eligibility.ts`) : cas initial, vivant, ni brouillon ni abandonné, et passé la planification (un plan approuvé, ou un statut à partir de `treatment_approved`, ou un devis approuvé). **Une seule demande ouverte par type** et par cas (un brouillon compte).
- **Couverture** (qui paie, `supplemental-coverage.policy.ts`) : aligneurs supplémentaires « inclus » tant que le pack payé en prévoit et que la fenêtre de couverture n'est pas finie, sinon « payant » ; remplacement et gouttière toujours payants ; garantie à décider. Ce qui est inconnu n'est **jamais gratuit** : `review_required`, l'admin tranche.
- **Création** : `POST /orders/:id/supplemental-requests` avec un en-tête `Idempotency-Key` **obligatoire**, sous verrou du cas (règle « une par type » + code `-ADD-01`…).
- **Brouillon** : sauvegarde automatique (1,5 s), alerte du navigateur si on quitte avec des réponses non enregistrées, bouton « Annuler » qui revient au cas (le brouillon est enregistré en quittant).
- **Assistant par type** (`supplemental-steps.ts`) : aligneurs supplémentaires = situation, arcades, mouvement, taquets, finitions, empreintes, photos (les 5 vues intra-orales sont exigées), vérification ; remplacement = détails + vérification ; gouttière = détails, dents, vérification ; garantie = détails, photos des aligneurs défectueux, vérification.
- **Revue admin** (`supplemental-review.service.ts`) : possible seulement si l'enfant est `submitted` et la revue `pending`. Approuver → enfant en `under_review` ; refuser (raison obligatoire, lisible par le dentiste) → `rejected`. Une correction incluse n'est consommée qu'à l'approbation ; elle redevient disponible si l'enfant est ensuite annulé, refusé ou archivé.
- **Prix** : pour un enfant payant approuvé, l'admin fixe un prix **HT** (`PUT .../charge`) ; le dentiste paie sur les mêmes routes que les honoraires (`/orders/:id/treatment-fee/*`). Le paiement fait passer remplacement / gouttière en `fabrication`.
- **Garantie refusée** : seul le dentiste propriétaire peut l'accepter en remplacement payant (`POST .../convert-to-replacement`).
- Les routes génériques (modifier, soumettre, archiver, restaurer, odontogramme) refusent un enfant : `409 SUPPLEMENTAL_DEDICATED_FLOW`.

## API

Préfixe global : `/api`. Toutes les routes demandent un jeton (`JwtAuthGuard`). « Lecteurs » = admin, dentiste propriétaire, designer assigné.

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `/api/orders` | Lecteurs (filtré par rôle) | Liste paginée : `page`, `limit` (≤ 100), `search`, `status` ou `statuses[]`, `orderCode`, `patientId`, `doctorId` (admin), `createdFrom`/`createdTo`, `sortBy`/`sortOrder`, `includeDeleted` (admin). Contient aussi les enfants. |
| POST | `/api/orders` | DENTIST, ADMIN | Crée un brouillon. En-tête `Idempotency-Key` optionnel. Admin : `doctorId` obligatoire. |
| GET | `/api/orders/:id` | Lecteurs | Détail. |
| PUT | `/api/orders/:id` | DENTIST (avant paiement), ADMIN | Modifie la prescription ; l'admin peut changer dentiste / patient (les enfants suivent). |
| POST | `/api/orders/:id/submit` | DENTIST, ADMIN | Soumet un brouillon. Corps `{ "termsAccepted": true }`. |
| DELETE | `/api/orders/:id` | DENTIST (avant paiement), ADMIN | Archive. |
| POST | `/api/orders/:id/restore` | ADMIN | Restaure. |
| DELETE | `/api/orders/:id/permanent` | ADMIN | Purge définitive. |
| POST | `/api/orders/:id/mark-seen` | ADMIN | Marque vue. |
| PUT | `/api/orders/:id/status` | ADMIN | Change le statut (`status`, `reason`). |
| POST | `/api/orders/bulk-status`, `bulk-delete`, `bulk-restore`, `bulk-permanent-delete` | ADMIN | Actions en masse (`ids`). |
| PUT | `/api/orders/:id/tooth-instructions` | DENTIST, DESIGNER assigné, ADMIN | Remplace les marques des types listés dans `replaceTypes`. |
| GET | `/api/orders/:id/history` | Lecteurs | Historique unifié. |
| POST | `/api/orders/:id/files?category=` | DENTIST (avant paiement), ADMIN | Envoi multipart (champ `files`, 20 max). |
| GET | `/api/orders/:id/files` | Lecteurs | Liste des fichiers. |
| DELETE | `/api/orders/:id/files/:fileId` | DENTIST (avant paiement), ADMIN | Met en corbeille. |
| GET | `/api/orders/:id/files/:fileId/download` | Lecteurs | Original, ou variante avec `?variant=`. |
| POST / GET / PUT / POST / DELETE | `/api/orders/:id/files/chunked`, `.../:uploadId`, `.../:uploadId/chunks/:index`, `.../:uploadId/complete`, `.../:uploadId` | DENTIST, ADMIN | Ouvrir/reprendre, état, un morceau (champ `chunk`), terminer, abandonner. |
| GET | `/api/orders/:id/sheet?lang=fr\|en` | Lecteurs | Fiche commande PDF. |
| GET | `/api/orders/:id/download-all?lang=fr\|en` | ADMIN, DESIGNER | ZIP labo (flux). |
| GET / POST / DELETE | `/api/orders/:id/treatment-fee/...`, `/api/orders/admin/treatment-fees...` | Voir [chapitre 13](13-factures-paiements.md) | Honoraires et prix des enfants. |
| GET | `/api/orders/:id/supplemental-eligibility` | Lecteurs | Ce qui est possible, par type. |
| GET / POST | `/api/orders/:id/supplemental-requests` | Lecteurs / DENTIST propriétaire, ADMIN | Lister / créer (`Idempotency-Key` obligatoire). |
| GET / PUT / DELETE | `/api/orders/supplemental-requests/:requestId` | Lecteurs / auteur | Lire / enregistrer le brouillon / archiver le brouillon. |
| POST | `/api/orders/supplemental-requests/:requestId/submit` | DENTIST propriétaire, ADMIN | Valide et soumet. |
| POST | `/api/orders/supplemental-requests/:requestId/review` | ADMIN | Approuver / refuser. |
| PUT | `/api/orders/supplemental-requests/:requestId/charge` | ADMIN | Prix HT d'une demande payante. |
| POST | `/api/orders/supplemental-requests/:requestId/convert-to-replacement` | DENTIST propriétaire | Garantie refusée → remplacement payant. |
| GET / PATCH | `/api/welcome-gift`, `/api/welcome-gift/doctors/:doctorId` | DENTIST / ADMIN | Cadeau de bienvenue ([chapitre 13](13-factures-paiements.md)). |

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Accès : admin = tout, dentiste = ses commandes, designer = commandes assignées, sinon 403 ; commande absente ou archivée = 404 | Ne jamais révéler qu'une commande existe | `common/access/order-access.policy.ts` (`scope`), `OrderService.findAccessibleOrder` |
| Seul un brouillon se soumet, avec `termsAccepted: true` | Une commande soumise porte toujours l'acceptation des CGV | `order.service.ts` `submitOrder` |
| CBCT demandé ⇒ fichier CBCT présent à la soumission | Le labo et la facture comptent sur ce volume | `submitOrder` (`CBCT_FILES_MISSING`) + `validateForSubmit` dans l'assistant |
| Prix CBCT copié côté serveur, seulement en brouillon | Un changement de tarif ne doit jamais modifier une commande existante | `resolveCbctSupplement`, `cbctSnapshotUpdate` |
| `studyFeeHt` figé à la première soumission, gardé si l'admin remet en brouillon | La déduction du pack doit rester stable | `submitOrder` |
| Le dentiste est bloqué dès que `treatmentFeePaidAt` est rempli | Une commande payée ne change plus côté clinique sans l'admin | `ensureOrderNotLockedByPayment` (backend), `paidLocked` (assistant et détail) |
| Odontogramme : toujours envoyer `replaceTypes` ; jamais `ipr_value` ici | Sans portée, le serveur efface **toutes** les marques, taquets du planificateur compris | `updateToothInstructions`, `saveDraft` |
| Un enfant ne passe jamais par les routes génériques | Il sauterait sa revue et pourrait prendre le cadeau | `order-kind.ts` `assertInitialOrder` |
| Une seule demande ouverte par type et par cas ; code `-NN` = max + 1 sous verrou | Pas de doublon ni de code réutilisé | `supplemental-creation.ts`, `supplemental-eligibility.ts` |
| Couverture inconnue = `review_required`, jamais « incluse » | On ne donne pas de travail gratuit par défaut | `supplemental-coverage.policy.ts` |
| Purge : archivée d'abord, et rien qui touche l'argent ou l'historique clinique | Les devis, paiements, plans, livraisons, actes de production et cadeaux sont des traces à garder | `purgeOrders` (+ `onDelete: Restrict` en base) |
| Fichiers : liste noire + scan de contenu, chemin toujours sous `uploads/` | Aucun script ou exécutable stocké, aucune lecture hors du dossier | `file-security.ts`, `validateFile`, `resolveUploadPath` |
| Préfixe `<slot>__` intact dans `originalName` ; clés d'emplacement identiques front et back | Le formulaire, le PDF, le ZIP labo et les validateurs des demandes s'en servent | `order-file-upload.tsx`, `supplemental/supplemental.constants.ts` (`INTRAORAL_PHOTO_SLOTS`…), `upload-slot.ts` |
| Dentiste dormant : pas de nouvelle commande ni de soumission | Règle d'inactivité | `doctor-ordering.policy.ts` |
| Contraintes SQL non visibles dans `schema.prisma` : `DentalOrder_order_type_parent_check`, `DentalOrder_draft_reminders_sent_check`, `DentalOrder_fee_snapshot_check`, `SupplementalToothContact_pair_check`, `SupplementalOrderRequest_charge_check` | Elles protègent la base même si le code se trompe | `oralign-backend/prisma/migrations/` (ne pas les supprimer) |

## Modifier ce module : recettes pas à pas

Avant de coder : écrans conçus et vérifiés d'abord à **375 px** (téléphone) ; textes FR + EN dans un fichier `oralign-frontend/src/lib/i18n/dict.*-domain.ts` (jamais de nouvelle clé dans le gros `dict.ts`) ; ne pas modifier `oralign-frontend/src/components/ui/*` ; garder les fins de ligne de chaque fichier (beaucoup sont en CRLF). Un push sur `main` ne déploie pas : le déploiement se fait à la main sur le VPS avec `scripts/deploy.sh` ([chapitre 6](../06-deploiement.md)).

### Je veux ajouter un champ clinique à l'assistant (ex. « bruxisme »)

1. `oralign-backend/prisma/schema.prisma` : ajouter la colonne au modèle `DentalOrder` (ex. `bruxism String?`).
2. Créer la migration dans `oralign-backend/prisma/migrations/` (commande Docker : [chapitre 2](../02-installation-et-outils.md) ; l'antivirus bloque parfois le CLI Prisma sur Windows). Le backend applique les migrations au démarrage.
3. `oralign-backend/src/orders/dto/order.dto.ts` : ajouter le champ à `CreateOrderDto` avec `@Transform(normalizeOptionalString)`, `@IsOptional()`, `@IsString()` (`UpdateOrderDto` hérite).
4. `oralign-backend/src/orders/services/order.service.ts` : ajouter le nom dans le type `ClinicalOrderData` **et** dans `buildClinicalData`.
5. `oralign-backend/src/orders/services/order.mapper.ts` (`mapOrderToDto`) et `OrderResponseDto` : renvoyer le champ.
6. `oralign-backend/src/orders/services/order-pdf.service.ts` : l'ajouter à la fiche (et sa traduction si c'est une valeur fixe).
7. Frontend : `src/lib/types/entities.ts` (`DentalOrder`) et `src/lib/types/patient.ts` (`CreateOrderDto`).
8. `src/lib/schemas/index.ts` : ajouter le champ à `orderClinicalSchema`. **Sinon zod l'enlève en silence** à chaque enregistrement (c'est déjà arrivé avec `expansion`).
9. `src/components/orders/order-wizard.tsx` : valeur initiale dans `form`, contrôle dans l'étape voulue (`TreatmentStep` ou `AdvancedMovementStep`), ligne dans `ReviewStep`.
10. `src/app/dashboard/orders/[id]/page.tsx` : l'afficher dans la section Détails.
11. Textes : nouveau namespace de premier niveau dans un fichier `dict.*-domain.ts`, branché par un import + `...spread` dans `dict.ts`.
12. Vérifier : `tsc`, eslint, jest ; créer un brouillon, enregistrer, recharger la page d'édition, soumettre, ouvrir la fiche PDF.

### Je veux ajouter une marque d'odontogramme pour le dentiste (ex. « couronne »)

1. `schema.prisma` : ajouter la valeur à `enum ToothInstructionType` + migration (`ALTER TYPE ... ADD VALUE`).
2. Frontend `src/lib/types/enums.ts` : même valeur dans `ToothInstructionType`.
3. `src/components/orders/odontogram-selector.tsx` : une entrée dans `COLORS` (libellé, abréviation, couleurs) et dans `DOCTOR_PALETTE`. Décider si elle se combine avec « Extract » (règle `enforceExtractExclusiveInstructions` et ensembles de types exclusifs).
4. `order-wizard.tsx` `saveDraft` : ajouter le type à la liste `replaceTypes` **et** à `OTHER_DOCTOR_MARKS` si « Extract » doit l'effacer. Oublier `replaceTypes` donne `400 ... not in the declared replaceTypes scope`.
5. Affichage : détail de la commande, `order-pdf.service.ts` (légende de la fiche), et l'éditeur de plan si les planificateurs doivent la voir ([chapitre 11](11-plans-de-traitement.md)).
6. Textes FR/EN dans un fichier de domaine. Tester avec `scripts/test-odontogram-fix.sh`.

### Je veux autoriser ou interdire un type de fichier, ou changer une taille maximale

1. Type interdit : `oralign-backend/src/media/file-security.ts`, liste `CODE_EXTENSIONS` (et les contrôles de contenu si le format a une signature).
2. Taille : `oralign-backend/src/orders/services/order-storage.ts` (`MAX_FILE_SIZE_DEFAULT_BYTES`, `MAX_FILE_SIZE_ZIP_BUNDLE_BYTES`, `LARGE_FILE_CATEGORIES`). Au-delà de 1 Go, changer aussi la limite multer dans `order.controller.ts` (`FilesInterceptor`) et vérifier le proxy nginx ([chapitre 6](../06-deploiement.md)).
3. Frontend : `CLIENT_CODE_EXTENSIONS` / `sniffClientThreat` et les textes d'aide `media.maxFileHint`, `media.maxZipHint`, `media.maxScanHint` dans `order-file-upload.tsx`.
4. Tests : `oralign-backend/src/media/file-security.spec.ts`, puis `bash scripts/test-cbct-chunked.sh`.

### Je veux ajouter ou renommer un emplacement de photo

1. `oralign-frontend/src/components/orders/order-file-upload.tsx` : objet dans `patientImageSlots` (`key`, `titleKey`, `category`, `referenceImage`), image d'exemple dans `oralign-frontend/public/defaultImage/`.
2. Ne **jamais** renommer une clé existante sans migration des données : les fichiers déjà envoyés portent l'ancienne clé dans `originalName` et ne retrouveraient plus leur case.
3. Si l'emplacement sert aux demandes complémentaires ou au ZIP : mettre à jour la copie côté serveur (`supplemental/supplemental.constants.ts`, commentaire « MIRRORS ») et vérifier `upload-slot.ts` / `order-export.service.ts` / `order-pdf.service.ts` (légendes par clé).
4. Libellé dans un fichier de domaine. Tester le rendu à 375 px puis en bureau.

### Je veux changer le rythme des relances de brouillon

1. `oralign-backend/src/orders/draft-reminders/draft-reminder.rules.ts` : `DRAFT_REMINDER_IDLE_DAYS` (aujourd'hui `[3, 7]`), `DRAFT_REMINDER_MIN_GAP_DAYS`, `DRAFT_REMINDER_MAX_IDLE_DAYS`.
2. Si le nombre maximal change (plus de 2), créer une migration qui modifie la contrainte `DentalOrder_draft_reminders_sent_check`.
3. Textes de l'e-mail : `draft-reminder.copy.ts`.
4. Adapter `draft-reminder.rules.spec.ts` et `draft-reminder-sweep.service.spec.ts`, lancer jest.

### Je veux changer le prix du supplément CBCT (sans code)

1. Se connecter en admin, ouvrir `/account/billing-settings`, modifier « supplément CBCT » (activé + montant HT).
2. Seuls les brouillons qui activent le CBCT **après** ce changement prennent le nouveau prix ; les commandes soumises gardent leur copie.

### Je veux ajouter une question au formulaire « aligneurs supplémentaires »

1. `schema.prisma` : colonne (et enum si c'est un choix) sur `SupplementalOrderRequest` + migration.
2. `oralign-backend/src/orders/supplemental/supplemental-draft.ts` : `DRAFT_ANSWER_FIELDS` et `ANSWER_FIELDS_BY_TYPE`.
3. `oralign-backend/src/orders/dto/supplemental-order.dto.ts` : validation.
4. `oralign-backend/src/orders/supplemental/validators/additional-aligners.validator.ts` : obligatoire ou non à la soumission ; si la réponse demande des dents, `SUPPLEMENTAL_DETAIL_OWNERS` dans `supplemental.constants.ts`.
5. `supplemental-order.mapper.ts` : renvoyer la réponse.
6. Frontend : `src/lib/types/supplemental-order.ts`, l'étape dans `components/orders/supplemental/steps/additional/`, la règle dans `validation/additional-rules.ts`, le résumé (`summary/additional-summary.tsx`).
7. Textes dans `dict.supplemental-orders-domain.ts`. Tests : `npx jest src/orders/supplemental`.

## Demander à une IA

```text
Contexte : projet Oralign (NestJS + Prisma côté backend, Next.js 16 + React 19 + TanStack Query côté frontend).
Je joins le chapitre « 10. Commandes » du manuel, puis ces fichiers :
- oralign-backend/prisma/schema.prisma (modèles DentalOrder, OrderFile, OrderToothInstruction)
- oralign-backend/src/orders/dto/order.dto.ts
- oralign-backend/src/orders/services/order.service.ts
- oralign-frontend/src/components/orders/order-wizard.tsx
- oralign-frontend/src/lib/schemas/index.ts

Demande : <décris le changement, ex. « ajouter un champ bruxisme oui/non à l'étape Plan de traitement »>.

Règles à respecter :
- donne-moi la liste des fichiers à modifier dans l'ordre (schéma, migration, DTO, service, mapper, PDF, types front, schéma zod, assistant, détail, textes, tests) ;
- n'oublie pas orderClinicalSchema (zod enlève les champs inconnus) ;
- textes FR + EN dans un nouveau namespace d'un fichier dict.*-domain.ts, pas dans dict.ts ;
- ne touche pas à components/ui/* ; garde les fins de ligne CRLF/LF de chaque fichier ;
- l'écran doit marcher à 375 px de large ;
- une commande enfant (orderType différent de initial) ne doit jamais passer par les routes génériques.
Donne le code complet des parties modifiées et comment vérifier.
```

```text
Contexte : projet Oralign. Je joins le chapitre « 10. Commandes » du manuel et :
- oralign-backend/src/orders/services/order-files.service.ts
- oralign-backend/src/orders/services/chunked-upload.service.ts
- oralign-backend/src/media/file-security.ts
- oralign-frontend/src/components/orders/order-file-upload.tsx
- oralign-frontend/src/lib/api/chunked-upload.ts

Problème : <ex. « un dentiste dit que son scan PLY de 300 Mo est refusé », avec le message d'erreur exact et la réponse HTTP>.

Explique d'abord la cause probable en citant la ligne de code, puis propose la correction minimale.
Ne propose jamais d'accepter des scripts ou exécutables, et garde le scan de contenu côté serveur.
```

## Pièges connus

- **Enregistrement à chaque étape.** Tout changement d'étape passe par `saveThenGo` (qui enregistre puis appelle `requestStep`). Si on ajoute un autre moyen de changer d'étape, le faire passer par là. Garder la comparaison `lastSavedRef` pour ne pas renvoyer des requêtes inutiles.

> **B tounsi :** Ki tzid champ jdid fel formulaire, ma tensech `orderClinicalSchema` (zod yfasakh el champ bla ma ygoullek), w ma tensech `replaceTypes` ki tzid marque fel odontogramme. W kol tbadil étape (Continuer, Précédent, walla clic 3al numéro) ysajjel el brouillon : ken tzid tari9a jdida bech tbaddel étape, 3addiha 3la `saveThenGo`.

- **zod filtre l'envoi** : un champ absent de `orderClinicalSchema` disparaît du payload sans erreur.
- **`replaceTypes` oublié** : le serveur retombe sur l'ancien comportement « tout effacer » et supprime aussi les taquets du planificateur.
- **Valeurs cliniques en anglais** : `treatmentPlan`, `ipr`, `expansion`, etc. stockent des libellés anglais (`'Full Arch'`, `'No expansion'`). Renommer une option casse l'affichage et la traduction des anciennes commandes (cartes de traduction dans l'assistant et dans `order-pdf.service.ts`).
- **Motif de consultation** : au rechargement, un tiret dans le texte « Autre » devient une virgule, et un texte « Autre » identique à une condition connue devient une case cochée (`unpackChiefComplaint`).
- **Recherche de patient limitée** : l'assistant ne charge que les 100 patients les plus récents ; un dentiste avec plus de patients ne trouve pas les anciens par la recherche. Contournement : ouvrir la commande depuis la fiche patient (`?patientId=`).
- **Contrôle CBCT large** : n'importe quel fichier en catégorie `other` (ou nommé `.dcm`) satisfait la règle « fichier CBCT présent ». À vérifier si c'est voulu.
- **Verrou lié à `treatmentFeePaidAt` uniquement** : une commande offerte par le cadeau de bienvenue n'a jamais `treatmentFeePaidAt`, donc le dentiste peut la modifier et l'archiver à tout stade. À vérifier avec le propriétaire si c'est voulu.
- **`orderCode` fourni par le client** : `CreateOrderDto` et `UpdateOrderDto` acceptent `orderCode` (décrit « admin ») et le service l'applique quel que soit le rôle ; un dentiste peut donc fixer son code via l'API. L'assistant ne l'envoie pas. À vérifier.
- **Suffixe du code par comptage** : le `-NN` vient du **nombre** de codes du jour, pas du plus grand ; après une purge le même jour, le code calculé peut déjà exister (violation d'unicité). À vérifier.
- **Changement de statut admin** : sans garde-fou ; mettre `shipped` ou `finished` démarre la fenêtre de couverture pour de bon ; les plans et devis ne suivent pas.
- **Notification de changement de statut** : le message affiche les valeurs brutes (`payment_pending → fabrication`), pas les libellés traduits.
- **La liste contient les enfants** : `GET /orders` ne filtre pas `orderType`. Pour compter des « cas », utiliser `INITIAL_ORDERS_ONLY` (`order-kind.ts`).
- **Plusieurs emplacements par catégorie** : `profile` et `left-lateral` sont tous deux `left_photo`, etc. Ne jamais retrouver un emplacement par la seule catégorie.
- **Doublon en envoi par morceaux** : même nom + même taille + même catégorie ⇒ `409`. Renommer le fichier ou supprimer l'ancien.
- **i18n à plat** : les fichiers de domaine sont fusionnés par un spread **superficiel**. Réutiliser un namespace existant (ex. `orderForm`) dans un fichier de domaine écrase tout le bloc.
- **Tests d'intégration répétés** : les scripts `scripts/test-*.sh` se connectent plusieurs fois et déclenchent la limite de connexion (10 par 15 min et par IP). Redémarrer le conteneur backend pour remettre le compteur à zéro.
- **3D dans les tests automatiques** : le Chromium du conteneur de test n'a pas WebGL ; vérifier la visionneuse 3D dans un vrai navigateur.
- **Dents à bout noir** dans l'odontogramme : voulu (fidèle à l'ancien rendu), ne pas « corriger » sans demander au propriétaire.
- **Fichiers orphelins** : un test qui supprime des lignes en base laisse les fichiers dans `uploads/orders/<id>/`. Les effacer à la main avec un chemin explicite.

## Tests

**Backend (jest)** — 54 fichiers `*.spec.ts` sous `oralign-backend/src/orders/`, dont :

- commande : `services/order.service.submit.spec.ts`, `order.service.idempotency.spec.ts`, `order.service.deletion.spec.ts`, `order.service.reassign.spec.ts`, `order.service.dormant.spec.ts`, `order.service.viewer.spec.ts`, `order.service.supplemental.spec.ts`, `controllers/order.controller.spec.ts`, `order-kind.spec.ts`, `coverage-window.spec.ts` ;
- fichiers : `services/order-files.service.spec.ts`, `upload-slot.spec.ts`, `scan-category.spec.ts`, et `oralign-backend/src/media/file-security.spec.ts` ;
- relances : `draft-reminders/*.spec.ts` ;
- demandes complémentaires : `supplemental/*.spec.ts`, `supplemental/validators/validators.spec.ts`, `controllers/supplemental-order.controller.spec.ts`.

```bash
cd oralign-backend
npx jest src/orders                      # tout le module
npx jest src/orders/supplemental         # demandes complémentaires
npx jest src/media/file-security.spec.ts # sécurité des fichiers
```

**Frontend** (Node 22.18 ou plus récent, pour que `node --test` lise le TypeScript) :

```bash
cd oralign-frontend
npx tsc --noEmit -p tsconfig.json
npx eslint
node --test src/lib/orders/*.test.mjs src/components/orders/*.test.mjs src/components/orders/model-viewer/*.test.mjs src/components/orders/supplemental/*.test.mjs
```

Fichiers concernés : `lib/orders/photo-edit.test.mjs`, `photo-edit-cache.test.mjs`, `cbct-figure.test.mjs`, `closed-request.test.mjs`, `lib/hooks/order-keys.test.mjs`, `components/orders/order-history-rules.test.mjs`, `model-viewer/model-format.test.mjs`, `supplemental/charge-banner-state.test.mjs`, `supplemental/supplemental-charge-picks.test.mjs`.

**Intégration** (pile de dev démarrée, API sur `http://127.0.0.1:3000/api`, depuis la racine du dépôt) :

```bash
bash scripts/test-cbct-chunked.sh         # envoi par morceaux + prix CBCT
bash scripts/test-cbct-submit-guard.sh    # soumission refusée sans fichier CBCT
bash scripts/test-naming-and-duplicate.sh # format du code commande
bash scripts/test-odontogram-fix.sh       # odontogramme commande / plan
bash scripts/test-deletion-policy.sh      # archivage, restauration, purge
bash scripts/test-order-pdf.sh            # fiche commande dans le ZIP
bash scripts/test-lab-zip-i18n.sh         # dossiers du ZIP labo FR/EN
bash scripts/test-welcome-gift.sh         # cadeau à la soumission
```

Les variantes Docker de ces commandes sont dans le [chapitre 2](../02-installation-et-outils.md).
