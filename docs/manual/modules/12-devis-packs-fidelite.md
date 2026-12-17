# 12. Devis, packs et fidélité

> **B tounsi :** Hedha el module elli y7ott soum el cas. El admin ya3mel devis : yekhtar pack (forfait), yzid remise wella frais livraison, w y9assem el flous 3la échéances, kol échéance t7ell 3adad mta3 aligneurs. El dentiste ychouf el devis, w ki ykhalles awel échéance ya3ni 9bel bih. El étude mta3 el cas tetna7a mel pack, w el fidélité ta3ti remise l'dentiste elli kammel barcha cas fi trimestre.

## En bref

- Un **devis** (`Quotation`) donne le prix d'un cas (une commande initiale) au dentiste. Il y a **un seul devis par commande**.
- Le prix vient d'un **pack** (forfait) du catalogue : Express, Léger, Modéré, Intégral (grille 2026). Le prix du pack est **HT** (hors taxes) ; la **TVA** est ajoutée par-dessus.
- Sur le prix du pack, on enlève dans l'ordre : la **remise fidélité** (si le dentiste y a droit), puis la **déduction de l'étude** (le prix de l'étude du cas et du CBCT, déjà facturé à la commande).
- Le devis porte un **échéancier** : une ou plusieurs **échéances** (`QuoteInstallment`, l'argent) ; chaque échéance débloque une **tranche** d'aligneurs (`QuoteStepBatch`, les étapes de X à Y). Le labo ne fabrique une tranche que si elle est payée ou débloquée à la main.
- **Rôles** (enum `UserRole`) : `admin` et `super_admin` créent, modifient, envoient le devis et gèrent le catalogue et la fidélité ; `dentist` lit son devis, télécharge le PDF et paie (payer la 1re échéance = accepter) ; `designer` lit seulement ; `technician` n'a accès à rien ici (seulement à la production, voir [14. Production au labo](14-production-labo.md)).
- La **fidélité** est trimestrielle : les cas terminés d'un trimestre donnent une remise (en %) sur les devis du trimestre suivant.

Les paiements, factures, timbre fiscal, retenue à la source et le cadeau de bienvenue sont dans [13. Factures et paiements](13-factures-paiements.md).

## Les écrans

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Onglet « Devis » d'une commande (éditeur) | `/dashboard/orders/[id]?tab=quote` | ADMIN | Créer le devis (choisir pack + langue du PDF), étape 1 Pack, étape 2 Ajustements (frais de livraison, remise en TND ou en %), étape 3 Paiement (échéancier), Notes. À droite (sur grand écran) : le récapitulatif collant avec les totaux et les boutons. |
| Onglet « Devis » d'une commande (vue dentiste) | `/dashboard/orders/[id]?tab=quote` | DENTIST | Lire le pack, le détail de la déduction de l'étude, le calendrier des échéances, payer, télécharger le PDF, le relire dans une autre langue (FR / EN / AR). |
| Forfaits et fidélité (admin) | `/dashboard/packs` | ADMIN | Onglet « Forfaits » : catalogue, prix par arcade, ordre d'affichage, tarifs hors forfait. Onglet « Fidélité » : paliers, progression des praticiens du trimestre. |
| Page packs du dentiste (« Forfaits disponibles ») | `/dashboard/packs` | DENTIST | Bandeau « étude » (prix de l'étude et du CBCT, déduits du pack), catalogue des packs actifs (HT + TTC), tarifs hors forfait, bouton « Créer une commande ». |
| Réglages de facturation | `/account/billing-settings` | ADMIN | Taux de TVA, prix de l'étude (`defaultTreatmentFee`), supplément CBCT, interrupteur du programme de fidélité (`loyaltyEnabled`). Détails dans [13](13-factures-paiements.md). |

<img src="../images/a-quote-phone.jpg" alt="L'écran devis de l'admin sur téléphone." width="300">

*L'écran devis de l'admin sur téléphone.*

<img src="../images/a-quote-desktop.jpg" alt="L'écran devis de l'admin : choix du pack et récapitulatif à droite." width="820">

*L'écran devis de l'admin : choix du pack et récapitulatif à droite.*

<img src="../images/a-quote-plan-desktop.jpg" alt="L'échéancier (tranches de paiement) d'un devis." width="820">

*L'échéancier (tranches de paiement) d'un devis.*

<img src="../images/d-quote-phone.jpg" alt="Un devis envoyé, vu par le praticien sur téléphone." width="300">

*Un devis envoyé, vu par le praticien sur téléphone.*

<img src="../images/d-packs-phone.jpg" alt="La page Packs du praticien sur téléphone." width="300">

*La page Packs du praticien sur téléphone.*

<img src="../images/a-loyalty-desktop.jpg" alt="L'onglet Fidélité de l'admin." width="820">

*L'onglet Fidélité de l'admin.*

## Où est le code

### Backend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-backend/src/quotations/controllers/quotation.controller.ts` | Routes du devis : créer, lire, modifier, envoyer, PDF, supprimer, repasser en brouillon, approuver / refuser. |
| `oralign-backend/src/quotations/controllers/quotation-payment-plan.controller.ts` | Routes « pack + échéancier » : associer un pack, enregistrer l'échéancier, lire échéances et tranches, débloquer / livrer une tranche. |
| `oralign-backend/src/quotations/services/quotation.service.ts` | Cycle de vie du devis (`create`, `update`, `send`, `approve`, `approveOnFirstPayment`, `reject`, `revertToDraft`, `cancel`) et les calculs `computeHtTotals` / `computeTotals`. |
| `oralign-backend/src/quotations/services/quotation-payment-plan.service.ts` | `attachPack` (prix, remise fidélité, déduction de l'étude, TVA), `configurePaymentPlan` (validation de l'échéancier), `tryApprovePackQuote`, `unlockBatch`, `deliverBatch`. |
| `oralign-backend/src/quotations/quote-money.ts` | Règles d'argent partagées, sans NestJS : « reçu », « en cours », `planRebalance` (le plan suit le nouveau total), `settleQuote`, `isTtcPriced`, `resolveQuoteDiscount`, `lockQuoteForEdit`, `MONEY_EPSILON`, codes d'erreur `QUOTE_*`. |
| `oralign-backend/src/quotations/study-deduction.rules.ts` | Règle pure de la déduction de l'étude : `studyValueHt`, `studyDeductionHt`. |
| `oralign-backend/src/quotations/quotation-eligibility.ts` | Seule une commande `initial` peut avoir un devis (`SUPPLEMENTAL_NOT_QUOTABLE` sinon). |
| `oralign-backend/src/quotations/services/quotation-pdf.service.ts` | PDF du devis : HTML → PDF avec Chromium (`puppeteer-core`), lignes, totaux, police arabe, fichier sous `uploads/orders/<orderId>/quotes/`. |
| `oralign-backend/src/quotations/services/quotation-i18n.ts` | Les textes du PDF en FR / EN / AR. |
| `oralign-backend/src/quotations/services/quote-document-money.ts` | Lignes « Retenue si appliquée », « Déjà réglé / Reste à payer » du PDF (règle détaillée au chapitre 13). |
| `oralign-backend/src/quotations/services/quotation-snapshots.ts` | Copies figées (société, cabinet du dentiste) prises à l'envoi. |
| `oralign-backend/src/quotations/services/company-billing-settings.service.ts` | Réglages de facturation et `allocateQuotationNumber` (numéro du devis). |
| `oralign-backend/src/quotations/ht-switch.rules.ts` + `services/ht-switch-followup.service.ts` | Le passage aux prix HT de décembre 2026 (re-calcul des anciens devis non payés, cloches aux dentistes). |
| `oralign-backend/src/quotations/dto/quotation.dto.ts` | DTO : `CreateQuotationDto`, `UpdateQuotationDto`, `AttachPackToQuotationDto`, `ConfigurePaymentPlanDto` (1 à 24 échéances). |
| `oralign-backend/src/packs/services/pack.service.ts` | Catalogue : CRUD des packs, prix par arcade (`PackPrice`), ordre, `getActivePriceForQuote`. |
| `oralign-backend/src/packs/controllers/pack.controller.ts` · `public-pack.controller.ts` | Routes admin `admin/packs/*` et route publique `GET packs/public` (site vitrine). |
| `oralign-backend/src/packs/pack-order.ts` | Ordre d'affichage du catalogue (`PACK_DISPLAY_ORDER`, `applyPackOrder`). |
| `oralign-backend/src/dashboard/services/available-pack.projection.ts` | Catalogue vu par le dentiste (`GET doctor/dashboard/available-packs`) : prix HT + TTC. |
| `oralign-backend/src/loyalty/services/loyalty.service.ts` | Programme de fidélité : paliers, clôture des trimestres, remise active (`activeRewardFor`), vue admin. |
| `oralign-backend/src/loyalty/loyalty.rules.ts` · `loyalty.types.ts` · `services/loyalty-eligibility.service.ts` | Ce qui compte pour la fidélité, calcul des trimestres (UTC), lecture des commandes. |
| `oralign-backend/src/production/batch-unlock.ts` | Le seul endroit qui passe une tranche de `locked` à `unlocked`. |
| `oralign-backend/prisma/seeds/packs.seed.ts` · `loyalty.seed.ts` · `run-seeds.ts` | Grille 2026 (packs, prix) et paliers de fidélité par défaut. Lancés à la main. |

### Frontend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-frontend/src/components/orders/quote-review.tsx` | Point d'entrée de l'onglet Devis. Admin : `AdminCreate`, `AdminLayout` (étapes), `QuoteSummary` (récapitulatif collant), `QuoteTotals`, `SummaryBar` (barre du téléphone). Dentiste : `DoctorLayout`. |
| `oralign-frontend/src/components/orders/quote-pack-panel.tsx` | Gros fichier (~3 900 lignes). Étape Pack (`PackStep`, `PackForm`, `PackSummary`), `StudyDeductionBreakdown`, éditeur d'échéancier `PlanBuilderCard`, vue admin du plan `AdminPlanView` (encaisser, débloquer, livrer), vue dentiste `DoctorPlanView` + dialogues de paiement. |
| `oralign-frontend/src/components/orders/plan-rebalance.ts` | Calculs purs de l'échéancier : partage égal, lignes fixées (« pins »), partage des étapes. Testé par `plan-rebalance.test.mjs`. |
| `oralign-frontend/src/components/orders/quote-step.tsx` | Cadre d'une étape (numéro qui devient une coche). |
| `oralign-frontend/src/components/orders/quote-retenue-estimate.ts` | Estimation de la retenue affichée dans le récapitulatif (miroir du backend). |
| `oralign-frontend/src/components/billing/pack-picker.tsx` · `pack-choice.tsx` · `pack-search.ts` | Sélecteur de pack (aussi utilisé dans l'éditeur de factures) et sa recherche. |
| `oralign-frontend/src/components/billing/discount-field.tsx` | Champ « Remise » en TND ou en %. |
| `oralign-frontend/src/lib/billing/tax-split.ts` | Aperçu des calculs HT / TVA / TTC en millimes (`isHtPricedQuote`, `previewExclusiveSplit`, `quoteNewTtc`…). |
| `oralign-frontend/src/app/dashboard/packs/packs-content.tsx` | Page `/dashboard/packs` : vue admin (catalogue, formulaire de pack, tarifs hors forfait) et vue dentiste. |
| `oralign-frontend/src/app/dashboard/packs/loyalty-content.tsx` | Onglet « Fidélité » de l'admin (paliers, tableau des praticiens). |
| `oralign-frontend/src/components/dashboard/available-packs.tsx` · `study-overview-card.tsx` · `pack-card-facts.ts` | Cartes des packs et bloc « étude » du dentiste. |
| `oralign-frontend/src/lib/packs/pack-estimate.ts` | Lignes de prix de l'étude (`caseFeeLines`). |
| `oralign-frontend/src/lib/hooks/use-quotations.ts` · `use-quotation-payment-plan.ts` · `use-packs.ts` · `use-loyalty.ts` | Hooks TanStack Query (lecture + mutations). |
| `oralign-frontend/src/lib/api/quotations.service.ts` · `quotation-payment-plan.service.ts` · `packs.service.ts` · `loyalty.service.ts` | Appels HTTP. |
| `oralign-frontend/src/lib/types/quotation.ts` · `billing.ts` · `loyalty.ts` | Types TypeScript. |
| `oralign-frontend/src/lib/i18n/dict.commerce-domain.ts` | Textes : `packPicker`, `packsDesk`, `quoteEditor`, `quoteUi`, `taxBasis`, `packEstimate`, `dashboardPromo`. Les anciennes clés `packsAdmin`, `packsDoctor`, `loyaltyAdmin` sont encore dans le gros `dict.ts` (ne pas y ajouter de clés). |

## Les données

Schéma : `oralign-backend/prisma/schema.prisma`. Vue d'ensemble des tables : [Base de données](../03-base-de-donnees.md).

### `Quotation` (le devis)

| Champ | Sens |
|---|---|
| `orderId` | La commande. **Unique** : un seul devis par commande. `onDelete: Restrict` (on ne peut pas purger une commande qui a un devis). |
| `quotationNumber` | Numéro donné au 1er envoi ou au 1er PDF. Format réel : `dv_<nom-du-patient>_<AAAAMMJJ>` (avec `-02`, `-03`… si même patient, même jour). Format `DEV-000123` seulement si le nom du patient est vide. |
| `status` | `QuotationStatus` : `draft`, `sent`, `approved`, `rejected`, `canceled` (voir plus bas). |
| `language` | `DevisLanguage` : `fr`, `en`, `ar` (langue du PDF). |
| `treatmentFees` | Sur un devis à pack : le prix **brut HT** du pack. |
| `fabricationFees`, `deliveryFees` | Frais (fabrication à 0 sur un devis à pack ; livraison saisie à l'étape 2). |
| `discountAmount` / `discountPercent` | La remise (montant). Si la remise a été tapée en %, `discountPercent` est gardé pour afficher « Remise (10 %) ». La remise fidélité est **dans ce même champ**. |
| `studyDeductionHt` | Déduction de l'étude, HT, figée à l'association du pack. `null` = rien déduit. |
| `subTotalHt`, `tvaRate`, `tvaAmount`, `totalTtc` | Totaux calculés et stockés. Net HT = frais − remise − déduction ; TVA ajoutée dessus. |
| `pricesIncludeTax` | `false` = devis HT (tous les devis depuis le 2026-12-04). `null` = ancien devis, deviné par `isTtcPriced` (quote-money.ts). Jamais changé par une modification. |
| `totalPrice`, `paidAmount`, `remainingAmount` | Montants `Decimal` (3 décimales) utilisés par l'échéancier et les paiements. `totalPrice` = le TTC que l'échéancier doit couvrir. |
| `paymentMode` | `full_payment` (en une fois) ou `installments` (plusieurs échéances). `null` tant qu'il n'y a pas d'échéancier. |
| `paymentStatus` | `QuotationPaymentStatus` : `pending`, `partially_paid`, `paid`, `failed`, `cancelled`. Recalculé depuis les paiements réussis. |
| `packId`, `packName`, `archType`, `maxStepsPerArch`, `includedCorrections`, `treatmentValidityMonths`, `isUnlimitedSteps`, `isUnlimitedCorrections` | **Copie figée du pack** au moment où il est associé. Modifier le catalogue ne change jamais un devis existant. |
| `loyaltyDiscountPercent`, `loyaltyDiscountAmount`, `loyaltySourceYear`, `loyaltySourceQuarter` | Copie figée de la remise fidélité appliquée et du trimestre qui l'a gagnée. |
| `companySnapshot`, `clinicSnapshot` | Données de la société et du cabinet figées à l'envoi. |
| `pdfFilePath` | Chemin relatif du PDF sous `uploads/`. |
| `sentAt`, `approvedAt`, `doctorApprovedAt`, `rejectedAt`, `rejectionReason` | Dates des étapes. |

### Échéancier

- `QuoteInstallment` (échéance, l'argent) : `installmentNumber`, `amount`, `availableFrom` (payable à partir de), `dueDate` (à payer avant, facultatif), `status` (`InstallmentStatus` : `pending`, `paid`, `overdue`, `cancelled`), `paidAt`. `overdue` n'est pas écrit en base : une échéance `pending` dont la `dueDate` est passée est **montrée** `overdue` à la lecture (`readInstallments`).
- `QuoteStepBatch` (tranche, les aligneurs) : liée 1 pour 1 à une échéance (`installmentId` unique), `batchNumber`, `fromStep`, `toStep`, `status` (`BatchStatus` : `locked` → `unlocked` → `delivered`), `unlockSource` (`BatchUnlockSource` : `payment`, `installment_cancelled`, `manual`), `unlockReason` (déblocage manuel), `deliveredByProduction`.

### Catalogue

- `Pack` : `name` (copie FR), `nameI18n`, `descriptionI18n`, `treatmentExpirationLabel`, `finishingIncludedLabel` (textes FR/EN en JSON), `maxStepsPerArch` (aligneurs par arcade, `null` si illimité), `includedCorrections`, `treatmentValidityMonths`, `isUnlimitedSteps`, `isUnlimitedCorrections`, `isActive`, `displayOrder`, `deletedAt` (archivé). `isForOrthodontists` n'a plus d'effet.
- `PackPrice` : un prix par (pack, `archType`) : `single_arch` (une arcade) ou `two_arches` (deux arcades). `price` en `Decimal`, **HT**. Contrainte `@@unique([packId, archType, isActive])` : **au plus un prix actif et un seul prix archivé** par (pack, arcade). Un pack sans prix actif pour une arcade ne propose pas cette arcade.

### Fidélité

- `LoyaltyTier` : un palier = `minTreatments` (nombre de commandes terminées éligibles dans le trimestre ; le nom du champ est ancien) + `discountPercent`. Les anciens paliers passent à `isActive = false`, jamais supprimés.
- `LoyaltyQuarterResult` : une ligne par (dentiste, année, trimestre), `@@unique([doctorId, year, quarter])`. `treatmentCount` = commandes éligibles, `excludedDiscountedOrderCount`, `calculationBasis` (`LoyaltyCalculationBasis` : `approved_quotes_v1` ancienne règle, `completed_orders_v2` règle actuelle), `tierSnapshot` (la grille de paliers figée), `discountPercent` gagné. `onDelete: Restrict` vers le dentiste.

### Champs lus ailleurs

- `DentalOrder.studyFeeHt` : prix de l'étude HT figé à la soumission du cas (`oralign-backend/src/orders/services/order.service.ts`, `submitOrder`). `DentalOrder.cbctFeeAmount` : supplément CBCT figé.
- `CompanyBillingSettings` : `defaultTvaRate` (19 par défaut), `defaultCurrency`, `defaultTreatmentFee` (étude), `cbctSupplementFee`, `loyaltyEnabled`, `stampDuty`, `devisPrefix` / `devisNextNumber`, tarifs hors forfait (`refinementTwoArchesFee`, `replacementAlignerFee`…).

## Comment ça marche

### 1. Le cycle de vie d'un devis

```mermaid
stateDiagram-v2
    [*] --> draft: admin crée le devis + associe un pack
    draft --> sent: Envoyer au praticien (échéancier obligatoire)
    sent --> approved: 1er paiement du dentiste
    sent --> rejected: route reject (aucun bouton dans l'interface)
    sent --> draft: Repasser en brouillon
    approved --> draft: Repasser en brouillon (rien reçu)
    draft --> [*]: Supprimer
    sent --> [*]: Supprimer (rien reçu)
    approved --> [*]: Supprimer (rien reçu)
```

Pas à pas :

1. **Créer** (admin). Dans l'onglet Devis, l'admin choisit un pack, une arcade et la langue du PDF, puis « Créer le devis ». Le frontend fait deux appels : `POST orders/:orderId/quotations` puis `PATCH quotations/:id/attach-pack` (`AdminCreate` dans `quote-review.tsx`). Refusé si la commande a déjà un devis, ou si c'est une demande supplémentaire (commande enfant).
2. **Ajuster** (admin, étape 2). Frais de livraison et remise. Chaque enregistrement passe par `PUT quotations/:id`.
3. **Échéancier** (admin, étape 3). Voir la section 4.
4. **Envoyer** (`POST quotations/:id/send`). Refusé pour un devis à pack sans échéancier. Le numéro est attribué, la société et le cabinet sont figés (snapshots), le PDF est rendu, la commande passe à `quotation_sent`, le dentiste reçoit une notification.
5. **Accepter** (dentiste). Il n'y a **pas** de bouton « Approuver » : le 1er paiement du dentiste fait passer le devis à `approved` (`QuotationService.approveOnFirstPayment`, appelé par le module paiements) et la commande à `payment_pending`. Les routes `approve` / `reject` existent encore dans l'API mais l'interface ne les appelle plus.
6. **Payé en entier** : la commande passe à `fabrication` (`advanceOrderWhenPaid` dans `quote-money.ts`).
7. **Corriger un devis déjà envoyé** : deux chemins.
   - Modifier directement (statuts `draft`, `sent`, `approved`) : les échéances déjà payées ne bougent jamais (section 4).
   - « Repasser en brouillon » (`revert-to-draft`) : seulement si **rien n'a été reçu et aucun paiement n'est en cours**. Le devis redevient `draft`, la commande revient à `treatment_approved`, le dentiste est prévenu. L'échéancier est gardé.
8. **Supprimer** (`POST quotations/:id/cancel`) : c'est une **vraie suppression** de la ligne (pas un statut `canceled`), seulement si rien n'a été reçu et rien n'est en cours. La commande revient à `treatment_approved`, le PDF est effacé. Cela libère la place pour un nouveau devis.

Statuts de commande touchés : `treatment_approved` → `quotation_sent` → `payment_pending` / `payment_review` / `paid` → `fabrication`. Détails des statuts dans [10. Commandes](10-commandes.md).

### 2. Le calcul du prix (devis à pack)

Tout se passe dans `attachPack` (`quotation-payment-plan.service.ts`) :

```mermaid
flowchart LR
    A["Prix brut HT du pack<br/>PackPrice actif"] --> B["moins la remise fidélité<br/>% du prix brut"]
    B --> C["moins la déduction de l'étude<br/>plafonnée"]
    C --> D["Net HT"]
    D --> E["plus la TVA au taux de la société"]
    E --> F["Total TTC = totalPrice"]
```

Exemple (pack Express deux arcades, dentiste à 5 % de fidélité, étude 300 + CBCT 50, TVA 19 %) :

| Ligne | Montant | Champ |
|---|---|---|
| Prix du pack HT | 1 690,000 | `treatmentFees` |
| Remise fidélité 5 % | − 84,500 | `discountAmount`, `loyaltyDiscountAmount` |
| Étude déduite (300 + 50) | − 350,000 | `studyDeductionHt` |
| Total HT | 1 255,500 | `subTotalHt` |
| TVA 19 % | 238,545 | `tvaAmount` |
| Total TTC | 1 494,045 | `totalTtc`, `totalPrice` |

Le timbre fiscal n'est **pas** dans le devis : il est ajouté à chaque paiement (une facture par paiement). Voir [13](13-factures-paiements.md).

Règles du calcul :

- **Prix HT** (décision du propriétaire, 2026-12-03). La TVA est ajoutée par-dessus, arrondie au millime (`addTax`, `oralign-backend/src/common/billing/tax-split.ts`). Le devis est marqué `pricesIncludeTax = false`.
- **Fidélité** : `LoyaltyService.activeRewardFor(doctorId)` donne le % gagné au trimestre précédent. Le montant est recalculé sur le prix brut à **chaque** association : associer deux fois le même pack ne cumule jamais la remise.
- **Déduction de l'étude** (règle du 2026-12-14, `study-deduction.rules.ts`) : valeur initiale de l'étude = `DentalOrder.studyFeeHt` + `DentalOrder.cbctFeeAmount`, **même si l'étude a été offerte** par le cadeau de bienvenue ([13](13-factures-paiements.md)). Elle est plafonnée au prix restant après la fidélité (le pack ne descend jamais sous 0). Pas de déduction pour une commande enfant, ni quand la devise du pack n'est pas la devise par défaut. Un devis déjà calculé avant cette règle n'est pas recalculé ; il faut réassocier le pack (tant que rien n'est payé).
- **Associer un pack efface l'échéancier** (échéances et tranches), remet la remise à la seule remise fidélité (`discountPercent = null`) et remet le statut de paiement à `pending`. Refusé avec 409 si de l'argent a été reçu ou est en cours (`QUOTE_PAYMENT_RECEIVED`, `QUOTE_PAYMENT_IN_FLIGHT`), ou si une tranche a été débloquée à la main (`QUOTE_PLAN_BATCH_RELEASED`).
- **Modifier la remise ou les frais** (`QuotationService.update`) : seul un champ d'argent dont la valeur change recalcule les montants (`quoteMoneyEdited`). Un simple changement de notes ou de langue ne touche à rien. Les nouveaux totaux passent par `computeHtTotals(..., stored.studyDeductionHt)`.
- **Remise en %** : le montant = % du brut (pack + fabrication + livraison), arrondi comme le serveur (`resolveQuoteDiscount`). Si les frais changent ensuite, la remise suit (« 10 % » reste vrai).
- Si l'admin met une remise différente de la remise fidélité, la copie fidélité (`loyaltyDiscount*`, `loyaltySource*`) est effacée : le devis ne compte plus comme « remise fidélité utilisée ».

### 3. L'éditeur admin (onglet Devis)

Fichier : `quote-review.tsx` (`AdminLayout`) + `quote-pack-panel.tsx`.

- **Étape 1 Pack** : résumé du pack (nom, arcade, nombre d'aligneurs, corrections, prix HT) ; « Modifier » rouvre le sélecteur tant que rien n'est payé et qu'aucun paiement n'est en cours. Le texte « Changer de pack remplace le plan de paiement : vous le redéfinirez ensuite. » prévient que l'échéancier sera effacé. Le bouton « Mettre à jour » reste grisé si on choisit le même pack et la même arcade.
- **Étape 2 Ajustements** (facultatif) : frais de livraison et remise (TND ou %). Si le nouveau total passe sous ce qui a déjà été payé, un message rouge bloque l'enregistrement.
- **Étape 3 Paiement** : l'échéancier (section 4).
- **Notes** (facultatif) : « notes » et « message admin ». Les deux sont imprimés sur le PDF et montrés au dentiste (le message admin dans un encadré « De la part de l'équipe »).
- **Récapitulatif** (`QuoteSummary`) : collant à droite à partir de la largeur `xl`, sinon sous les étapes. Il contient le numéro, la commande, les dates, la langue du PDF, les totaux (`QuoteTotals`), et les boutons : « Enregistrer » (avec « Non enregistré » si des changements attendent), « Envoyer au praticien », « Générer / Régénérer le PDF », « Repasser en brouillon », « Télécharger le PDF », « Supprimer le devis ».
- **Un seul enregistrement** : pour le 1er échéancier, il n'y a pas de bouton à part. « Enregistrer » sauve d'abord le devis (`PUT`), puis l'échéancier (`PUT .../payment-plan`), avec un seul message. « Envoyer » enregistre d'abord ce qui n'est pas enregistré.
- **Téléphone (375 px)** : le récapitulatif est tout en bas, donc une barre collante (`SummaryBar`) montre le total et une seule action (« Enregistrer » ou « Envoyer au praticien »). Toucher le total ouvre le détail dans un tiroir du bas (`Drawer`). Les boutons font 44 px de haut sur téléphone (`TAP = 'h-11 sm:h-9 pointer-coarse:h-12'`).

### 4. L'échéancier (échéances et tranches)

Éditeur : `PlanBuilderCard` (`quote-pack-panel.tsx`), calculs dans `plan-rebalance.ts`. Validation finale côté serveur : `configurePaymentPlan`.

- **Deux modes** : « En une fois » (`full_payment`, exactement 1 échéance) ou « En plusieurs fois » (`installments`, au moins 2). Changer de mode repart d'un partage égal.
- **Nombre d'échéances** : boutons + / −. Pour un pack limité, pas plus d'échéances que d'étapes libres (chaque échéance débloque au moins une étape). Pour un pack illimité, 12 au plus dans l'interface (`STEPLESS_MAX_TRANCHES`). Le serveur accepte 1 à 24 lignes (`ConfigurePaymentPlanDto`).
- **Partage égal** (« Parts égales ») : le montant est divisé en millimes, la dernière échéance prend le reste de l'arrondi. Les étapes 1..`maxStepsPerArch` sont partagées en plages qui se suivent (les premières plages un peu plus longues). Exemple Express (7 étapes), 2 échéances sur 1 494,045 : 747,022 (étapes 1–4) + 747,023 (étapes 5–7).
- **Lignes fixées (pins)** : quand l'admin tape un montant ou des étapes dans une ligne, cette ligne est « fixée » (puce « Montant fixé » / « Aligneurs fixés ») et les autres lignes se recalculent autour. Le cadenas libère la ligne. Les pins restent dans l'interface, ils ne sont pas envoyés au serveur.
- **Erreurs affichées** : somme différente du total, montant ≤ 0, échéance sans étapes, plages qui se chevauchent, étape au-delà du pack, étapes non couvertes, tranches dans le désordre (l'échéance n doit débloquer des aligneurs après ceux de l'échéance n−1).
- **Pack illimité** (`isUnlimitedSteps`, ex. Intégral) : pas d'étapes à partager ; chaque échéance reçoit une étape distincte (1, 2, 3…), car le serveur veut une tranche par échéance. « Marquer livré » sur une telle tranche la passe directement à `delivered`.
- **Quand le total change** (remise ou frais modifiés après coup) :
  - dans l'éditeur, les lignes suivent tout de suite le nouveau total (même nombre, pins gardés quand c'est possible) ;
  - côté serveur, `planRebalance` (`quote-money.ts`) répartit ce qui reste à payer sur les échéances **non payées**, au prorata de leurs montants actuels. Les échéances payées et leurs tranches ne bougent jamais. S'il ne reste rien à payer, les échéances ouvertes passent à `cancelled` à 0 et leurs tranches sont débloquées (source `installment_cancelled`). Si tout était payé et que le total monte, une échéance en plus est créée, sans tranche.
  - Refus : 400 `QUOTE_TOTAL_BELOW_PAID` (total sous ce qui est déjà payé), 409 `QUOTE_PAYMENT_IN_FLIGHT` (un paiement est en cours sur une échéance ouverte).
- **Refaire l'échéancier** (« Modifier l'échéancier ») : les échéances payées ou annulées sont **gardées** avec leurs tranches ; le nouvel échéancier ne contient que les lignes nouvelles, qui doivent faire `totalPrice − somme des échéances gardées` et ne pas toucher les étapes gardées. La numérotation continue après les lignes gardées. Refusé si une tranche ouverte a été débloquée à la main.
- **Tolérance** : 0,001 (un millime) partout (`MONEY_EPSILON`).

> **B tounsi :** Rod belek : el remise mta3 el fidélité w el remise elli ykteb'ha el admin houma nafs el champ (`discountAmount`). Ki tbaddel el remise, ta3ti el montant el kamel (fidélité + zeyda). W ki tbaddel el pack, el échéancier yetna7a w el remise traja3 lel fidélité bark.

### 5. Ce que voit le dentiste

`DoctorLayout` (`quote-review.tsx`) + `DoctorPlanView` (`quote-pack-panel.tsx`) :

- Devis en `draft` : une carte « Devis en attente ».
- Devis envoyé : bouton PDF, choix de la langue de lecture (FR / EN / AR) avec « Régénérer et télécharger ». **Attention** : ce choix change `quote.language` sur le devis pour tout le monde (`regeneratePdfInLanguage`).
- Le pack avec son prix TTC, puis le détail `StudyDeductionBreakdown` quand une étude a été déduite : « Prix du forfait », « Remise », « Étude du cas, déduite », « Reste à payer sur le forfait » (HT).
- « Calendrier de paiement » : chaque échéance, ses étapes, sa date. « Payer maintenant » sur la première échéance payable ; « Tout payer maintenant » quand plusieurs sont payables. Le paiement lui-même (carte, virement, retenue, timbre) est expliqué dans [13](13-factures-paiements.md).
- Pas de bouton « Refuser » : le dentiste qui n'est pas d'accord contacte le labo (support).

### 6. Le PDF du devis

- Fait par le backend : `quotation-pdf.service.ts` construit une page HTML (CSS dans une chaîne de caractères) et l'imprime en PDF A4 avec Chromium (`puppeteer-core`). Chemin de Chromium : variables `PUPPETEER_EXECUTABLE_PATH`, `CHROME_BIN` ou `CHROMIUM_PATH`, sinon chemins connus. Le service a son propre navigateur (il n'utilise pas `common/pdf/pdf-renderer.service.ts`).
- Fichier : `uploads/orders/<orderId>/quotes/<numéro>.pdf`, chemin gardé dans `pdfFilePath`. Téléchargement seulement par `GET quotations/:id/pdf` (droits vérifiés), jamais par l'URL publique `/uploads`.
- Rendu : à l'envoi (forcé), à chaque modification si un PDF existe déjà, à la demande (`generate-pdf`), et au téléchargement si le fichier manque (devis déjà envoyé). Après un envoi ou une modification, une erreur de rendu est seulement écrite dans les logs : l'action métier est déjà enregistrée, et « Régénérer le PDF » permet de réessayer.
- Lignes : « Pack : … », frais de livraison, « Remise (x %) », « Déduction de l'étude (honoraires + CBCT) » (négative), puis Total HT, TVA, Total TTC, la note « Prix HT : TVA 19 % ajoutée. » et la phrase sur le timbre ajouté à chaque paiement, puis retenue estimée et « Déjà réglé / Reste à payer ». Le message admin et les notes sont imprimés en blocs de texte.
- **Arabe** : l'image Docker installe `font-noto-arabic` (`oralign-backend/Dockerfile`). Le paquet `ttf-dejavu` seul n'a pas de lettres arabes (carrés vides). On peut aussi déposer `Amiri-Regular.ttf` dans `oralign-backend/assets/fonts/` (ou la variable `ORALIGN_ARABIC_FONT_PATH`) : elle est alors intégrée au PDF. Textes du PDF : `quotation-i18n.ts`.

### 7. Les packs (catalogue)

- L'admin gère le catalogue sur `/dashboard/packs`, onglet « Forfaits » : créer, modifier (formulaire avec nom FR/EN, description, aligneurs par arcade ou illimité, corrections, validité, prix deux arcades, prix une arcade), activer / désactiver, archiver (`deletedAt`), restaurer, supprimer définitivement un pack archivé, changer l'ordre (flèches, `PUT admin/packs/order`).
- **Prix** : modifier le prix dans le formulaire **remplace le prix actif sur place** (`reconcileArchPrice`). La route `POST admin/packs/:id/prices` et le seed, eux, archivent l'ancien prix et créent un nouveau. Dans tous les cas, les devis existants gardent leur copie : seul un nouveau devis (ou une nouvelle association de pack) prend le nouveau prix.
- Dans le formulaire, vider le prix « une arcade » d'un pack existant archive ce prix : le pack ne propose plus l'arcade unique. Un prix « deux arcades » laissé vide est ignoré (l'ancien est gardé). Par l'API, `null` ou 0 retire le prix de n'importe quelle arcade.
- **Grille 2026** (`prisma/seeds/packs.seed.ts`, prix HT en TND) :

| Pack | Aligneurs / arcade | Validité | Finitions | 1 arcade | 2 arcades |
|---|---|---|---|---|---|
| Express | 7 | 1 an | 1 | 1 190 | 1 690 |
| Léger | 14 | 2 ans | 2 | 2 250 | 3 190 |
| Modéré | 20 | 2 ans | 2 | 2 850 | 3 690 |
| Intégral | selon le plan (illimité) | 3 ans | 3 | — | 4 990 |

  Le seed désactive les anciens packs (LITE, ESSENTIAL, SMART, PRO, PRO+), ne réactive jamais un pack désactivé par l'admin, et n'est **pas** lancé automatiquement au déploiement : on le lance à la main (`run-seeds.ts`, voir l'en-tête du fichier et [3. Base de données](../03-base-de-donnees.md)). Le seed de fidélité remplit aussi l'étude (300), le CBCT (50) et les tarifs hors forfait, mais seulement les champs encore à 0.
- **Sélecteur de pack** (`pack-picker.tsx`, aussi dans l'éditeur de factures) : une option par (pack, arcade active), dans l'ordre du catalogue. La recherche (`pack-search.ts`) ignore accents et majuscules, cherche dans toutes les langues, ignore les petits mots (« pack », « le », « de »…), accepte une faute de frappe sur le nom (2 pour un mot de 7 lettres ou plus), et ne montre les résultats trouvés seulement dans la description que si rien ne correspond au nom, à l'arcade ou au prix.
- **Page du dentiste** (`DoctorPacksCatalogue` dans `packs-content.tsx`) : bloc « étude » (`study-overview-card.tsx`) avec le bandeau défilant du propriétaire « Le coût de l'étude est intégralement déduit du prix du forfait. » puis « Il ne vous coûte rien dès lors que le cas est validé. » (dire « validé », jamais « lancé ») ; puis les packs actifs avec prix HT et TTC (`available-packs.tsx`) ; puis les « tarifs hors forfait ». Le tableau de bord du dentiste a aussi une diapositive qui mène à cette page (`dashboard-promo-slider.tsx`).
- Le site vitrine lit `GET packs/public` (packs actifs et prix actifs seulement), voir [16](16-site-vitrine-blog-marketing.md).

### 8. La fidélité

```mermaid
flowchart LR
    A["Commandes initiales créées au trimestre T<br/>statut finished, sans remise fidélité"] --> B["Compte par dentiste"]
    B --> C["Plus haut palier atteint<br/>grille figée du trimestre"]
    C --> D["LoyaltyQuarterResult du trimestre T"]
    D --> E["Remise en % sur les packs<br/>associés pendant T+1"]
```

- **Ce qui compte** (`loyalty.rules.ts`, règle `completed_orders_v2`) : une commande `initial` (pas les demandes supplémentaires), non supprimée, au statut `finished`, **créée** pendant le trimestre (date `createdAt`, en UTC). Une commande compte une fois, quel que soit le nombre de plans ou de packs. Une commande dont le devis a reçu une remise fidélité est **exclue** (comptée à part comme « remisée »).
- **Paliers** par défaut (`loyalty.seed.ts`) : 8 commandes → 5 %, 12 commandes → 10 %. L'admin les change dans l'onglet « Fidélité » (`PUT admin/loyalty/tiers`) : seuils différents, % qui ne baisse pas quand le seuil monte (sinon 400 `LOYALTY_TIERS_DUPLICATE` / `LOYALTY_TIERS_NOT_MONOTONIC`), 10 paliers au plus.
- **Clôture du trimestre** (`ensureQuarterClosed`) : lancée 30 s après le démarrage du backend, puis toutes les 6 h, et aussi à la demande (ouverture de l'onglet Fidélité, association d'un pack, bouton « Recalculer le trimestre précédent »). Elle écrit un `LoyaltyQuarterResult` par dentiste. La **grille de paliers est figée** dans `tierSnapshot` au premier calcul : changer les paliers après coup ne change pas ce que le trimestre rapporte. `updateTiers` clôture d'abord le trimestre précédent avec l'ancienne grille.
- **Attention** : le nombre de commandes d'un trimestre passé est **recalculé** à chaque clôture (`upsert` avec mise à jour). Une commande créée en mars et terminée en mai compte pour le 1er trimestre : le compte (et donc le % gagné) de ce trimestre peut monter après sa fin. Les devis déjà faits gardent leur % figé.
- **Application** : uniquement dans `attachPack`, avec le résultat du trimestre **précédent** la date d'association. Seuls les résultats `completed_orders_v2` donnent une remise. Interrupteur général : `CompanyBillingSettings.loyaltyEnabled` (réglages de facturation) ; s'il est coupé, aucune nouvelle remise.

### 9. Déblocage des tranches (lien avec la production)

- Une tranche commence `locked`. Elle passe à `unlocked` quand son échéance est payée (source `payment`), quand une modification du total annule l'échéance à 0 (source `installment_cancelled`), ou à la main par un admin avec une raison de 3 à 500 caractères (source `manual`, route `.../unlock`, seulement si le devis est `sent` ou `approved` ; le dentiste n'est pas prévenu). Un seul fichier écrit ce changement : `oralign-backend/src/production/batch-unlock.ts`.
- La production refuse à un technicien tout acte sur des étapes non débloquées : 409 `STEPS_NOT_RELEASED` (`assertTechnicianGates`, `oralign-backend/src/production/production.rules.ts`). Un admin voit un avertissement qu'il peut confirmer. Détails dans [14. Production au labo](14-production-labo.md) ; paiements et encaissements dans [13](13-factures-paiements.md).

### 10. Le passage aux prix HT (décembre 2026)

La migration `20261204000000_ht_pricing` a recalculé en HT + TVA les devis à pack non payés, au démarrage. Le service `ht-switch-followup.service.ts` termine le travail pendant 7 jours (devis que la migration n'a pas pu traiter, cloches aux dentistes). Variables d'environnement : `HT_SWITCH_DISABLED`, `HT_SWITCH_BELLS_DISABLED`, `HT_SWITCH_BOOT_DELAY_MS`, `HT_SWITCH_RETRY_MS`. Un devis payé, en cours de paiement ou facturé n'est jamais recalculé. Le détail argent est au [13](13-factures-paiements.md).

## API

Préfixe `/api`. Rôles : ADMIN = `admin` + `super_admin`.

### Devis

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| POST | `orders/:orderId/quotations` | ADMIN | Crée le devis (brouillon). 400 si un devis existe déjà ou si la commande n'est pas `initial`. |
| GET | `orders/:orderId/quotation` | ADMIN, DENTIST (sa commande), DESIGNER (assigné) | Lit le devis avec les infos du pack et les drapeaux `receivedAmount`, `hasPaymentInFlight`, `canDelete`, `canRecall`, `freeStepsForReplan`. |
| PUT / PATCH | `quotations/:id` | ADMIN | Modifie frais, remise, langue, notes. Erreurs : 400 `QUOTE_TOTAL_BELOW_PAID`, 409 `QUOTE_PAYMENT_IN_FLIGHT`, 400 `QUOTE_NOT_EDITABLE`. |
| POST | `quotations/:id/send` | ADMIN | Envoie : numéro, snapshots, PDF, commande → `quotation_sent`. |
| POST | `quotations/:id/generate-pdf?lang=fr\|en\|ar` | ADMIN, DENTIST (sa commande) | Rend le PDF ; avec `lang`, change la langue du devis. |
| GET | `quotations/:id/pdf` | ADMIN, DENTIST, DESIGNER (droits sur la commande) | Télécharge le PDF (le rend s'il manque sur un devis envoyé). |
| POST | `quotations/:id/revert-to-draft` | ADMIN | Repasse en brouillon. 409 `QUOTE_PAYMENT_RECEIVED` / `QUOTE_PAYMENT_IN_FLIGHT`. |
| POST | `quotations/:id/cancel` | ADMIN | Supprime le devis (vraie suppression). Mêmes 409. |
| POST | `quotations/:id/approve` | ADMIN, DENTIST (sa commande) | Approbation explicite. Pas utilisée par l'interface. |
| POST | `quotations/:id/reject` | ADMIN, DENTIST (sa commande) | Refus avec raison, commande → `canceled`. Pas utilisée par l'interface. |
| GET | `admin/quotations` | ADMIN | Liste filtrée des devis. Aucun écran ne l'utilise aujourd'hui. |

### Pack et échéancier

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| PATCH | `quotations/:id/attach-pack` | ADMIN | Associe `{ packId, archType? }` (deux arcades par défaut), calcule le prix, efface l'échéancier. |
| PUT | `quotations/:id/payment-plan` | ADMIN | Enregistre `{ paymentMode, installments: [{ amount, availableFrom?, dueDate?, batch: { fromStep, toStep } }] }`. |
| GET | `quotations/:id/installments` | ADMIN, DENTIST, DESIGNER | Les échéances (avec le dernier virement déclaré). |
| GET | `quotations/:id/step-batches` | ADMIN, DENTIST, DESIGNER | Les tranches. |
| POST | `quotations/:quotationId/step-batches/:batchId/unlock` | ADMIN | Déblocage manuel `{ reason }`. 400 `UNLOCK_REASON_REQUIRED`. |
| POST | `quotations/:quotationId/step-batches/:batchId/deliver` | ADMIN | Marque une tranche débloquée comme livrée (via la production pour un pack limité). |

### Packs

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `admin/packs?includeInactive=&search=&page=&limit=` | ADMIN | Liste des packs avec tous leurs prix. |
| POST / PATCH | `admin/packs`, `admin/packs/:id` | ADMIN | Créer / modifier (prix `priceTwoArches`, `priceSingleArch`). |
| PUT | `admin/packs/order` | ADMIN | Nouvel ordre `{ packIds }` ; les packs absents gardent leur place. |
| PATCH | `admin/packs/:id/activate`, `.../deactivate` | ADMIN | Activer / désactiver. |
| DELETE | `admin/packs/:id`, `admin/packs/:id/permanent` | ADMIN | Archiver ; supprimer définitivement un pack archivé (les devis gardent leur copie). |
| POST | `admin/packs/:id/restore` | ADMIN | Désarchiver (reste inactif). |
| POST / PATCH / DELETE | `admin/packs/:id/prices[/:priceId]` | ADMIN | Ajouter un prix (archive l'ancien), modifier, archiver. |
| GET | `doctor/dashboard/available-packs` | DENTIST | Catalogue du dentiste : prix HT, TTC, taux de TVA. |
| GET | `packs/public` | Public | Catalogue du site vitrine. |

### Fidélité

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `admin/loyalty/overview` | ADMIN | Trimestre en cours, paliers, chiffres, tableau des praticiens. |
| GET / PUT | `admin/loyalty/tiers` | ADMIN | Lire / remplacer toute la liste des paliers `{ tiers: [{ minTreatments, discountPercent }] }`. |
| POST | `admin/loyalty/recompute` | ADMIN | Recalcule le trimestre précédent tout de suite. |

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Un seul devis par commande ; un devis n'existe que sur une commande `initial`. | Les demandes supplémentaires sont payées par un autre chemin. | `Quotation.orderId @unique`, `quotation-eligibility.ts`, `QuotationService.create` |
| Un devis à pack ne part pas sans échéancier. | Sinon le dentiste ne peut pas payer et reste bloqué. | `QuotationService.send`, `tryApprovePackQuote` |
| Le devis garde une **copie** du pack et du prix ; modifier le catalogue ne change jamais un devis. | Un devis envoyé est un document. | `attachPack`, `PackService.getActivePriceForQuote` |
| Prix HT, TVA ajoutée par-dessus ; `pricesIncludeTax` n'est jamais changé par une modification. | Sinon un ancien devis perd ou gagne sa TVA en silence. | `QuotationService.editedMoney`, `isTtcPriced` (`quote-money.ts`) |
| La remise fidélité est appliquée **une seule fois**, dans `attachPack`, recalculée sur le prix brut. | Pas de remise cumulée quand on réassocie un pack. | `quotation-payment-plan.service.ts` |
| Ordre des remises : fidélité, puis étude, chacune plafonnée (jamais sous 0). Toute nouvelle façon de calculer un devis passe par `computeHtTotals(..., stored.studyDeductionHt)`. | Sinon la déduction de l'étude disparaît en silence à la modification. | `attachPack`, `QuotationService.computeHtTotals`, `study-deduction.rules.ts` |
| Les échéances payées (et annulées) et leurs tranches ne bougent jamais. | C'est de l'argent reçu et des aligneurs peut-être déjà fabriqués. | `planRebalance`, `configurePaymentPlan` (`KEPT_INSTALLMENT_STATUSES`) |
| Changer de pack, repasser en brouillon, supprimer : seulement si rien n'est reçu ni en cours. | Un paiement en cours a copié le montant d'une échéance. | `assertNoMoneyMoved` (`quote-money.ts`) |
| Somme des échéances = total à 0,001 près ; plages d'étapes disjointes, dans la limite du pack ; `full_payment` = 1 ligne, `installments` ≥ 2 (≥ 1 à côté de lignes gardées). | Chaque tranche doit correspondre à des aligneurs réels. | `configurePaymentPlan`, `assertPlanShape` |
| Toujours verrouiller dans le même ordre : échéances → devis → commande. | Évite les blocages entre une modification et un paiement. | `lockQuoteForEdit`, `production/batch-unlock.ts` |
| Une tranche passe à `unlocked` seulement par `unlockStepBatch(s)`. Une tranche `locked` ne peut jamais être livrée. | Un seul endroit écrit le journal et la projection production. | `production/batch-unlock.ts`, `deliverBatch` |
| `PackPrice` : au plus un prix actif et un prix archivé par (pack, arcade). Avant d'archiver, supprimer l'ancien archivé. | Contrainte unique `(packId, archType, isActive)`. | `PackService.addPrice`, `updatePrice`, `archivePrice`, `reconcileArchPrice`, seed |
| La grille de paliers d'un trimestre est figée (`tierSnapshot`) ; paliers à seuils différents et % croissants. | Changer les paliers ne doit pas réécrire une récompense gagnée. | `LoyaltyService.ensureQuarterClosed`, `updateTiers` |
| Seules les commandes `initial` `finished` comptent pour la fidélité, et pas celles qui ont déjà utilisé une remise fidélité. | Pas de récompense sur une garantie ou un remplacement, pas de double récompense. | `loyalty.rules.ts`, `loyalty-eligibility.service.ts` |

## Modifier ce module : recettes pas à pas

### Je veux changer le prix d'un pack

1. Pas de code : `/dashboard/packs` (admin) → onglet « Forfaits » → modifier le pack → nouveaux prix HT → enregistrer.
2. Les devis déjà faits gardent l'ancien prix. Pour un devis pas encore payé qui doit prendre le nouveau prix, il faut réassocier le pack. L'interface grise « Mettre à jour » quand on choisit le même pack et la même arcade : choisir un autre pack (ou l'autre arcade), valider, puis revenir au bon pack ; ou appeler `PATCH /api/quotations/:id/attach-pack` avec le même `packId`. Chaque association efface l'échéancier : le refaire ensuite.
3. Pour que les **nouvelles installations** aient le bon prix : changer aussi `PACKS` dans `oralign-backend/prisma/seeds/packs.seed.ts`.
4. Vérifier : la page packs du dentiste montre le nouveau HT et le bon TTC ; un nouveau devis prend le nouveau prix.

### Je veux ajouter une information à un pack (ex. « durée moyenne du traitement »)

1. `oralign-backend/prisma/schema.prisma` : ajouter le champ au modèle `Pack` (facultatif, `Json?` s'il doit être traduit, comme `treatmentExpirationLabel`).
2. Créer la migration (commande Prisma dans un conteneur, voir [3. Base de données](../03-base-de-donnees.md)).
3. `oralign-backend/src/packs/dto/pack.dto.ts` : ajouter le champ à `CreatePackDto` / `UpdatePackDto` avec ses validateurs.
4. `oralign-backend/src/packs/services/pack.service.ts` : l'écrire dans `create` et `update`.
5. Si le dentiste doit le voir : `oralign-backend/src/dashboard/services/available-pack.projection.ts` (`AVAILABLE_PACK_SELECT` + `AvailablePackDto`). S'il doit être figé sur le devis : ajouter une colonne à `Quotation` et la copier dans `attachPack`.
6. Frontend : types (`oralign-frontend/src/lib/types/billing.ts`, type `AvailablePack`), formulaire `PackFormDialog` dans `app/dashboard/packs/packs-content.tsx`, carte `components/dashboard/available-packs.tsx`.
7. Textes FR + EN dans `oralign-frontend/src/lib/i18n/dict.commerce-domain.ts`.
8. Vérifier : tsc, eslint, jest (`src/packs`, `src/dashboard`), puis l'écran à 375 px et sur PC.

### Je veux changer les paliers de fidélité

1. Pas de code : `/dashboard/packs` → onglet « Fidélité » → « Modifier les paliers ». Le trimestre précédent est clôturé avec l'ancienne grille avant le changement.
2. Le nouveau palier s'applique aux résultats des trimestres **pas encore calculés** ; les devis déjà faits gardent leur %.
3. Pour les nouvelles installations : `DEFAULT_TIERS` dans `oralign-backend/prisma/seeds/loyalty.seed.ts`.
4. Couper toute la fidélité : interrupteur « Programme de fidélité » dans `/account/billing-settings`.

### Je veux changer ce qui compte pour la fidélité (ex. compter aussi les commandes « livrées » ou les demandes supplémentaires)

1. `oralign-backend/src/loyalty/loyalty.rules.ts` : `LOYALTY_COUNTED_ORDER_TYPE` et `classifyOrderForQuarter`.
2. `oralign-backend/src/loyalty/services/loyalty-eligibility.service.ts` : le filtre `where` de la requête doit dire la même chose (sinon les commandes ne sont même pas lues).
3. Tests : `loyalty.rules.spec.ts` et `services/loyalty-eligibility.service.spec.ts` (ajouter un cas qui compte, un cas qui ne compte pas).
4. Textes de l'écran admin (`loyaltyAdmin.intro`, `loyaltyAdmin.*` dans `dict.ts`) si la règle affichée change.
5. Attention : les trimestres passés seront recalculés avec la nouvelle règle au prochain passage (la grille de paliers, elle, reste figée). Décider avec le propriétaire si c'est voulu.

### Je veux changer la règle de la déduction de l'étude (ex. ne plus déduire le CBCT)

1. `oralign-backend/src/quotations/study-deduction.rules.ts` : `studyValueHt` (et le commentaire en tête du fichier).
2. `oralign-backend/src/quotations/study-deduction.rules.spec.ts` et `services/quotation-payment-plan.service.study.spec.ts` : adapter les exemples.
3. Rien à changer dans `attachPack` si la signature reste la même. Les devis existants ne sont pas recalculés (il faut réassocier le pack d'un devis non payé).
4. Frontend : texte du bandeau et du bloc étude (`components/dashboard/study-overview-card.tsx`, clés `packEstimate.*` dans `dict.commerce-domain.ts`), note du dialogue de paiement de l'étude.
5. Vérifier : un nouveau devis sur un cas avec CBCT, ligne « Étude déduite » dans le récapitulatif, dans la vue dentiste et dans le PDF.

### Je veux changer un texte ou une ligne du PDF du devis

1. Texte seulement : `oralign-backend/src/quotations/services/quotation-i18n.ts` (FR, EN **et** AR).
2. Nouvelle ligne : `quotation-pdf.service.ts` (fonction qui construit les `QuoteLine`, à côté de la ligne `studyDeduction`). Le CSS est dans une chaîne de caractères : un `` ` `` ou un `${` de trop casse tout le fichier.
3. Tests : `quotation-pdf.service.spec.ts`, `quotation-pdf.service.money.spec.ts`.
4. Vérifier : `tsc`, jest, puis générer le PDF d'un devis de test en FR et en AR (bouton « Régénérer le PDF »). En local sans police arabe, l'arabe peut s'afficher dans une autre police : vérifier sur le conteneur.

### Je veux autoriser plus d'échéances

1. Backend : `@ArrayMaxSize(24)` sur `installments` dans `ConfigurePaymentPlanDto` (`oralign-backend/src/quotations/dto/quotation.dto.ts`).
2. Frontend : `STEPLESS_MAX_TRANCHES` (packs illimités) dans `quote-pack-panel.tsx`. Pour un pack limité, le maximum est le nombre d'étapes libres (règle voulue : une tranche = au moins un aligneur).
3. Tests : `quotation-payment-plan.service.plan.spec.ts`, `plan-rebalance.test.mjs`.
4. Vérifier l'écran à 375 px avec le nombre maximum de lignes.

## Demander à une IA

```text
Contexte : projet Oralign (NestJS + Prisma, Next.js 16 / React 19 / TanStack Query v5).
Je te colle le chapitre « 12. Devis, packs et fidélité » du manuel, puis ces fichiers :
- oralign-backend/prisma/schema.prisma (modèles Quotation, Pack, PackPrice, QuoteInstallment, QuoteStepBatch, LoyaltyTier, LoyaltyQuarterResult)
- oralign-backend/src/quotations/quote-money.ts
- oralign-backend/src/quotations/services/quotation-payment-plan.service.ts (attachPack, configurePaymentPlan)
- <le ou les fichiers que je veux changer>

Ce que je veux : <décrire le changement en une ou deux phrases, avec un exemple chiffré>.

Règles à respecter :
- Les prix du catalogue sont HT ; la TVA est ajoutée sur le net (remise fidélité puis déduction de l'étude). Montants en Decimal, 3 décimales, tolérance 0,001.
- Ne jamais modifier une échéance payée, un devis déjà payé ou une facture émise.
- Un devis garde une copie figée du pack ; ne pas lire le catalogue pour un devis existant.
- Toute nouvelle façon de recalculer un devis passe par QuotationService.computeHtTotals avec stored.studyDeductionHt.
- Textes d'interface en FR + EN dans oralign-frontend/src/lib/i18n/dict.commerce-domain.ts (pas dans dict.ts), pas de modification de src/components/ui/*.
- Écrans pensés d'abord pour un téléphone de 375 px.
- Garder les fins de ligne de chaque fichier (CRLF ou LF).

Donne-moi : la liste des fichiers à toucher dans l'ordre, le code modifié, les tests jest / node --test à ajouter, et comment vérifier à la main.
```

```text
J'ai un problème sur un devis Oralign. Voici le chapitre 12 du manuel et la réponse JSON de GET /api/orders/<id>/quotation, GET /api/quotations/<id>/installments et GET /api/quotations/<id>/step-batches.
Symptôme : <ex. « le bouton Envoyer est grisé », « le total ne correspond pas », « 409 QUOTE_PAYMENT_IN_FLIGHT »>.
Explique-moi pas à pas d'où vient le problème en t'appuyant sur les règles du chapitre (attachPack, planRebalance, configurePaymentPlan), et dis-moi quelle action faire dans l'interface avant de proposer un changement de code.
```

## Pièges connus

- **Remise fidélité et remise manuelle partagent `discountAmount`.** Le champ « Remise » de l'étape 2 montre déjà la remise fidélité. Taper un autre montant **remplace** la remise fidélité (et efface la copie `loyaltyDiscount*`). Pour ajouter une remise en plus, taper la somme.
- **Réassocier un pack** efface l'échéancier, remet la remise à la seule fidélité et oublie un % tapé. L'interface le dit (« Changer de pack remplace le plan de paiement »). Refaire l'échéancier et la remise ensuite. L'interface ne permet pas de réassocier le même pack et la même arcade (bouton grisé), voir la recette « changer le prix d'un pack ».
- **Une tranche débloquée à la main bloque** le changement de pack et la refonte de l'échéancier (409 `QUOTE_PLAN_BATCH_RELEASED`) : faire payer (ou encaisser) cette échéance d'abord.
- **Le dentiste qui change la langue de lecture change la langue du devis pour tout le monde** (`regeneratePdfInLanguage` écrit `quote.language`).
- **`canceled` et `rejected` n'arrivent presque jamais** : « Supprimer » efface la ligne, et aucun écran n'appelle `reject`. Ne pas construire un écran qui attend des devis `canceled`.
- **Commentaires anciens dans le code** : plusieurs commentaires disent encore « la fidélité compte les traitements par `doctorApprovedAt` » (`quotation.service.ts`) ou « prix TTC » (descriptions Swagger de `PUT quotations/:id` et `attach-pack`). La règle actuelle est : fidélité = commandes `finished` (règle v2), prix HT. Le schéma dit aussi « DEV-000001 » pour le numéro et « plusieurs prix archivés » pour `PackPrice` : c'est faux (voir « Les données »). Se fier au code, pas à ces commentaires.
- **Trimestre recalculé** : le résultat d'un trimestre fini peut encore changer quand d'autres commandes de ce trimestre passent à `finished`. Seule la grille de paliers est figée. Pour corriger un trimestre mal calculé sous l'ancienne règle, il faut supprimer ses lignes `LoyaltyQuarterResult` en SQL puis relancer `recompute` (à faire avec une sauvegarde).
- **Tests de fidélité et réveil du backend** : 30 s après le démarrage, le backend clôture le trimestre précédent. Un test qui insère des données antidatées pendant ce temps peut voir des lignes recréées : purger les `LoyaltyQuarterResult` des dentistes de test avant de recalculer.
- **PackPrice et la contrainte unique** : toute nouvelle façon d'archiver un prix doit d'abord supprimer l'ancien prix archivé (`deleteMany isActive:false`), sinon erreur de contrainte unique.
- **Seeds Prisma 7** : `new PrismaClient()` seul plante ; il faut l'adaptateur `PrismaPg` + `Pool` comme dans `run-seeds.ts`. Les seeds ne forcent jamais `isActive: true` sur un pack existant, et 0 veut dire « jamais réglé » pour les tarifs : un tarif mis exprès à 0 sera remis à la valeur de la grille si on relance le seed.
- **L'éditeur d'échéancier garde ses lignes en mémoire** (`useState`) : si on change la façon dont il suit le total (`rowsTotal` / `resizeRows`), tester le cas « remise tapée puis enregistrée » ; un ancien bug laissait le plan sur l'ancien total et bloquait l'enregistrement.
- **Grandes fenêtres et tiroirs** : le sélecteur de pack est un `Popover` en mode `modal`, sinon la liste ne défile pas à la molette dans une fenêtre de dialogue.
- **Pas de copie d'écran du PDF en direct** : le PDF est fait par le backend à partir d'un vrai devis ; on le vérifie en générant un devis de test, pas avec le serveur de dev du frontend.

## Tests

Backend (depuis `oralign-backend/`, ou dans le conteneur Node décrit dans [2. Installation et outils](../02-installation-et-outils.md)) :

```bash
npx jest src/quotations src/packs src/loyalty src/dashboard/services/available-pack.projection.spec.ts src/production/batch-unlock.spec.ts
```

Fichiers principaux :

- Devis : `quotation.service.create.spec.ts`, `quotation.service.edit.spec.ts` (modifications, rééquilibrage), `quotation.service.send.spec.ts`, `quote-money.spec.ts`, `quote-money.latest-transfers.spec.ts`, `quotation-eligibility.spec.ts`, `controllers/quotation.controller.pdf.spec.ts`.
- Pack + échéancier : `quotation-payment-plan.service.plan.spec.ts`, `.study.spec.ts`, `.unlock.spec.ts`, `.coverage.spec.ts`, `.get-plan.spec.ts`, `study-deduction.rules.spec.ts`.
- PDF : `quotation-pdf.service.spec.ts`, `.money.spec.ts`, `.stored-pdf.spec.ts`, `quote-document-money.spec.ts`.
- Passage HT : `ht-switch.rules.spec.ts`, `services/ht-switch-followup.service.spec.ts`.
- Packs : `src/packs/services/pack.service.reorder.spec.ts` (peu de tests sur le reste du catalogue).
- Fidélité : `src/loyalty/loyalty.rules.spec.ts`, `services/loyalty.service.spec.ts`, `services/loyalty-eligibility.service.spec.ts`.

Frontend (depuis `oralign-frontend/`) :

```bash
npx tsc --noEmit -p tsconfig.json
npx eslint
node --test src/components/orders/plan-rebalance.test.mjs src/components/orders/quote-retenue-estimate.test.mjs src/lib/billing/tax-split.test.mjs src/lib/packs/pack-estimate.test.mjs src/components/dashboard/pack-card-facts.test.mjs src/components/dashboard/dashboard-promo-slider.test.mjs
```

Scripts d'intégration (stack de dev lancée, API sur `http://127.0.0.1:3000/api`, depuis la racine du dépôt) :

- `bash scripts/test-packs-payments.sh` : pack → échéancier → paiements → déblocage → livraison.
- `bash scripts/test-packs-loyalty.sh` : grille 2026 et fidélité. **À vérifier** : ce script construit la fidélité avec des devis `approved` + `doctorApprovedAt` (ancienne règle `approved_quotes_v1`) ; ses tests de fidélité ne correspondent sans doute plus à la règle actuelle (commandes `finished`).
- Ces scripts se connectent plusieurs fois : la limite de 10 connexions par 15 minutes peut les faire échouer ; redémarrer le backend remet le compteur à zéro (voir [9. Pièges connus](../09-pieges-connus.md)).

Vérification à la main après un changement : créer un devis sur une commande de test, associer un pack, mettre une remise, faire un échéancier en 3 fois, enregistrer, envoyer, ouvrir la vue dentiste (375 px puis PC), télécharger le PDF en FR et en AR.
