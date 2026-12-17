# 13. Factures et paiements

> **B tounsi :** Hedha el module mta3 el flous ba3d el devis : el honoraires mta3 kol cas (m3a el CBCT), el échéances mta3 el pack, w kifech el docteur ykhallas (carte b ClicToPay, virement b reçu) walla el admin ysajjel (cash, chèque, virement). Kol paiement nej7 ya3ti facture FAC wa7da, b timbre 1 dinar zeyed, w el retenue à la source ken el docteur y5tarha w ken mfa3la fil paramètres.

## En bref

- Ce module gère **l'argent qui suit le devis** : les **honoraires de traitement** de chaque cas (l'« étude », plus le supplément CBCT), les **échéances** (tranches) du forfait, les **factures**, les **rapports** et les **paramètres de facturation** de la société.
- Deux circuits d'argent, jamais mélangés :
  - les **honoraires** vivent **sur la commande** (`DentalOrder.treatmentFee*`), sans ligne `Payment` sauf pour une tentative carte ;
  - les **échéances** sont des lignes `Payment` (`purpose = installment`) liées à une `QuoteInstallment`.
- Moyens de paiement : **carte** (page de paiement hébergée par ClicToPay, la banque), **virement** déclaré par le dentiste avec un reçu puis validé par l'admin, **virement saisi directement** par l'admin (« Saisir un virement »), **espèces** et **chèque** enregistrés par l'admin.
- Chaque paiement réussi produit **une facture** (FACTURE, série `FAC-`), créée automatiquement et envoyée en PDF par e-mail au praticien.
- Rôles : `dentist` paie (carte, virement) et voit ses paiements et ses factures ; `admin` et `super_admin` encaissent, valident ou refusent les virements, gèrent les factures, les rapports et les paramètres. `designer` et `technician` n'ont aucun écran d'argent.
- Objets principaux : `Payment`, les colonnes `treatmentFee*` de `DentalOrder`, `Invoice`, `InvoiceLine`, `InvoiceAuditLog`, `CompanyBillingSettings`, `BillingSettingsAuditLog`, et la marque du cadeau de bienvenue `User.welcomeGiftUsedAt`.

Mots à connaître :

| Mot | Sens |
|---|---|
| HT / TVA / TTC | Hors taxes / taxe sur la valeur ajoutée (19 % par défaut) / toutes taxes comprises. Les prix du catalogue sont **HT** depuis le 4 décembre 2026 ; la TVA est ajoutée au paiement. |
| Timbre (droit de timbre) | Taxe fiscale fixe (1,000 TND par défaut) **ajoutée à chaque paiement**, car chaque paiement a sa propre facture. |
| Retenue à la source | Petite part (1 % par défaut) que le praticien garde et verse lui-même à l'État. Il la choisit à chaque paiement, si la règle est active. |
| Millime | 1/1000 de dinar. Tous les montants ont 3 décimales (`Decimal(12,3)`). |
| Jour de Tunis | Les filtres de période coupent les journées à l'heure de Tunis (`Africa/Tunis`), jamais en UTC. |

## Les écrans

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Fiche commande (honoraires) | `/dashboard/orders/[id]` | DENTIST, ADMIN | Le dentiste ouvre « Payer les honoraires de traitement » (carte ou virement). L'admin encaisse (espèces, chèque), saisit un virement, valide ou refuse un reçu. |
| Onglet devis de la commande (échéances) | `/dashboard/orders/[id]?tab=quote` | DENTIST, ADMIN | Payer une échéance du forfait (carte, virement). L'admin a le menu « Encaisser » (espèces, chèque, virement saisi). |
| Retour de la banque | `/payment/return`, `/payment/fail` | DENTIST, ADMIN | Après la page ClicToPay : la page demande au serveur l'état réel du paiement (jusqu'à 4 vérifications auto, toutes les 3,5 s). |
| Paiements en attente | `/dashboard/payments/pending` | ADMIN | La file des virements : onglets Nouveaux, À vérifier, Validés, Refusés. Ouvrir le reçu, valider ou refuser. |
| Historique des paiements | `/dashboard/payments/history` | DENTIST (les siens), ADMIN | Période, 3 cartes d'encaissements, onglets « Honoraires de traitement » et « Paiements échelonnés », bouton du rapport PDF. |
| Facture d'un paiement | `/dashboard/payments/[paymentId]/invoice` | DENTIST, ADMIN | Voir et télécharger la facture d'une échéance. L'admin peut changer son numéro. |
| Facture des honoraires | `/dashboard/orders/[id]/treatment-fee-invoice` | DENTIST, ADMIN | Voir et télécharger la facture des honoraires. |
| Factures (bureau admin) | `/dashboard/invoices` (`?view=recap` ou `?view=list`) | ADMIN | Récapitulatif comptable de la période, liste des factures, exports CSV et ZIP. |
| Nouvelle facture / modifier | `/dashboard/invoices/new`, `/dashboard/invoices/[id]/edit` | ADMIN | Facture manuelle en 4 blocs (client, facture, lignes, notes) avec total en direct. |
| Paramètres de facturation | `/account/billing-settings` (onglet Configuration) | ADMIN | Société, TVA, honoraires, timbre, retenue, CBCT, coordonnées bancaires, cadeau de bienvenue. |
| Fiche praticien | `/dashboard/users` (panneau du praticien, partie Compte) | ADMIN | Interrupteur « Cadeau Oralign » : marquer le cadeau comme utilisé, ou le rendre à nouveau disponible. |

Anciennes adresses gardées en redirection vers `/dashboard/payments/history` : `/dashboard/payments`, `/dashboard/payments/mine`, `/account/billing`.

<img src="../images/d-fee-dialog-phone.jpg" alt="Le paiement des honoraires de traitement, côté praticien, sur téléphone." width="300">

*Le paiement des honoraires de traitement, côté praticien, sur téléphone.*

<img src="../images/a-payments-pending-desktop.jpg" alt="Les paiements en attente (admin)." width="820">

*Les paiements en attente (admin).*

<img src="../images/a-payments-history-desktop.jpg" alt="L'historique des paiements (admin)." width="820">

*L'historique des paiements (admin).*

<img src="../images/a-invoices-desktop.jpg" alt="La liste des factures (admin)." width="820">

*La liste des factures (admin).*

<img src="../images/a-invoice-new-desktop.jpg" alt="Le formulaire d'une nouvelle facture manuelle." width="820">

*Le formulaire d'une nouvelle facture manuelle.*

## Où est le code

### Backend

| Fichier / dossier | Rôle |
|---|---|
| `oralign-backend/src/common/billing/tax-split.ts` | **Les maths** : `addTax`, `addTaxPerComponent`, `paymentCharge`, `computeWithholding`, `withholdingIneligibility`, `splitInclusive`, `inclusiveInvoiceTotals`. Decimal, arrondi au millime. |
| `oralign-backend/src/common/billing/invoice-number.ts` | `assertInvoiceNumberFree` : le garde partagé des numéros de facture tapés à la main. |
| `oralign-backend/src/common/billing/money-limits.ts` | `MAX_PRICE_HT` (1 000 000) : plafond des prix HT saisis. |
| `oralign-backend/src/payments/services/payment-rules.ts` | Règles communes à tous les paiements : groupes de statuts, `resolvePaymentCharge`, `assertExpectedCash`, `assertNoOtherPaymentInFlight`, `DUPLICATE_CHARGE`. |
| `oralign-backend/src/payments/services/order-charge.ts` | Ce que doit une commande : honoraires + CBCT (cas initial) ou montant d'une demande supplémentaire, TVA par composant, instantanés. |
| `oralign-backend/src/payments/services/payments.service.ts` | Échéances : virement déclaré / confirmé / refusé / retiré, virement saisi, espèces et chèque, `handleSuccess` (le seul passage à « payé »), listes. |
| `oralign-backend/src/payments/services/clictopay-payments.service.ts` | Paiement carte : création de session, reprise d'une tentative vivante, vérification, expiration, règlement des honoraires. |
| `oralign-backend/src/payments/clictopay/clictopay.client.ts` | Appels HTTP à ClicToPay (`register.do`, `getOrderStatusExtended.do`), conversion en millimes, journal des échanges. |
| `oralign-backend/src/payments/services/clictopay-reconciliation.service.ts` | Balayage périodique des tentatives carte restées ouvertes. |
| `oralign-backend/src/payments/services/transfer-state.ts` | Les 5 états dérivés d'un virement (reçu attendu, reçu envoyé, à vérifier, payé, refusé). |
| `oralign-backend/src/payments/services/transfer-queue.*.ts` + `controllers/transfer-queue.controller.ts` | La file « Paiements en attente » (échéances + honoraires fusionnés). |
| `oralign-backend/src/payments/services/payments-summary.service.ts` | Les encaissements d'une période (`GET /payments/summary`) : la seule définition de « encaissé ». |
| `oralign-backend/src/payments/receipt-file.ts` | Reçus de virement : types acceptés, 10 Mo, écriture privée, envoi au navigateur. |
| `oralign-backend/src/payments/controllers/payments.controller.ts` | Routes des échéances, de la carte et des listes. |
| `oralign-backend/src/orders/services/treatment-fee.service.ts` + `treatment-fee-transfer.ts` | Honoraires : `getDue`, espèces / chèque, reçu de virement, validation, refus, virement saisi, listes. |
| `oralign-backend/src/orders/controllers/order.controller.ts` | Routes `orders/:id/treatment-fee/*` et `orders/admin/treatment-fees*`. |
| `oralign-backend/src/orders/services/welcome-gift.service.ts` + `controllers/welcome-gift.controller.ts` | Cadeau de bienvenue : application au dépôt du cas, marque du praticien. |
| `oralign-backend/src/treatment-plans/treatment-plan-gate.ts` | La porte : pas de plan de traitement tant que les honoraires ne sont ni payés ni offerts. |
| `oralign-backend/src/production/batch-unlock.ts` | Le seul code qui déverrouille une tranche d'étapes (après paiement de son échéance). |
| `oralign-backend/src/invoices/services/invoice-auto.service.ts` | Facture automatique de chaque paiement réussi (écoute les événements), `backfill`. |
| `oralign-backend/src/invoices/services/invoice.service.ts` | Factures manuelles : calcul, création, modification, archivage, suppression définitive. |
| `oralign-backend/src/invoices/services/invoice-pdf.service.ts` + `invoice-i18n.ts` | Le PDF de la facture (Puppeteer) et ses textes FR/EN. |
| `oralign-backend/src/invoices/services/invoice-accounting.*.ts` | Récapitulatif comptable de la période (écran + PDF). |
| `oralign-backend/src/invoices/services/invoice-mail.service.ts` | Envoi de la facture PDF par e-mail. |
| `oralign-backend/src/invoices/controllers/admin-invoice.controller.ts` + `invoices.controller.ts` | Routes `admin/invoices/*` et téléchargements côté praticien. |
| `oralign-backend/src/payments-report/` | Le rapport PDF des paiements (`POST /payments/report`). |
| `oralign-backend/src/quotations/services/company-billing-settings.service.ts` + `controllers/company-billing-settings.controller.ts` | Paramètres de facturation, compteurs de numéros, route publique `legal-info`. |
| `oralign-backend/CLICTOPAY.md` | Configuration et procédure de test ClicToPay. |

### Frontend

| Fichier / dossier | Rôle |
|---|---|
| `oralign-frontend/src/components/orders/treatment-fee-payment-dialog.tsx` | Dialogue de paiement des honoraires (dentiste et admin). |
| `oralign-frontend/src/components/orders/quote-pack-panel.tsx` | Panneau du devis : échéances, dialogue de paiement d'une échéance, menu admin « Encaisser ». |
| `oralign-frontend/src/components/orders/record-transfer-dialog.tsx`, `components/payments/record-transfer-fields.tsx` | « Saisir un virement » (admin). |
| `oralign-frontend/src/components/payments/clictopay-result.tsx` | Page de retour de ClicToPay (`/payment/return`, `/payment/fail`). |
| `oralign-frontend/src/components/payments/withholding.tsx` | Choix de la retenue et lignes HT / TVA / TTC du dialogue. |
| `oralign-frontend/src/components/payments/receipt-picker.tsx`, `lib/payments/compress-receipt.ts` | Choix du reçu (photo ou fichier), compression avant envoi. |
| `oralign-frontend/src/app/dashboard/payments/pending/pending-content.tsx`, `components/payments/pending/` | Écran « Paiements en attente » et dialogue de revue du virement. |
| `oralign-frontend/src/app/dashboard/payments/history/history-content.tsx`, `components/payments/history/` | Historique des paiements : période, cartes, onglets, filtres, `report-export.tsx`. |
| `oralign-frontend/src/app/dashboard/invoices/`, `components/invoices/` | Bureau des factures, `invoice-form.tsx`, `invoice-status-badge.tsx`, `accounting/` (récap comptable). |
| `oralign-frontend/src/components/billing/` | Formulaire des paramètres de facturation et ses cartes (retenue, cadeau, `discount-field.tsx`). |
| `oralign-frontend/src/components/welcome-gift/`, `components/users/welcome-gift-mark-section.tsx` | Bannière, dialogue et mentions du cadeau ; interrupteur admin. |
| `oralign-frontend/src/lib/billing/tax-split.ts` | **Copie d'affichage** des maths du backend (millimes entiers). |
| `oralign-frontend/src/lib/payments/` | Règles pures : `transfer-state.ts`, `fee-dialog-figures.ts`, `idempotency.ts`, `payment-refusals.ts`, `receipt-errors.ts`. |
| `oralign-frontend/src/lib/api/payments.service.ts`, `invoices.service.ts`, `admin-invoices.service.ts`, `company-billing.service.ts`, `welcome-gift.service.ts` | Appels API. |
| `oralign-frontend/src/lib/hooks/use-payments.ts`, `use-transfer-queue.ts`, `use-admin-invoices.ts`, `use-company-billing.ts`, `use-welcome-gift.ts`, `use-orders.ts` (`useOrderChargeDue`, `usePayTreatmentFee`) | Hooks TanStack Query. |
| `oralign-frontend/src/lib/types/billing.ts`, `lib/types/invoice.ts` | Types TypeScript. |
| `oralign-frontend/src/lib/i18n/dict.payments-desk-domain.ts`, `dict.transfers-domain.ts`, `dict.withholding-domain.ts`, `dict.commerce-domain.ts` (`invoiceDesk`, `feeUi`, `quoteUi`, `welcomeGift`) | Textes FR / EN. |
| `oralign-frontend/src/lib/utils/currency.ts`, `lib/utils/business-day.ts` | Format `1 234,500 TND` et jours de Tunis. |

## Les données

Détail de toutes les tables : [Base de données](../03-base-de-donnees.md). Ici, seulement ce qui compte pour l'argent.

### `Payment` (une tentative ou un paiement)

| Champ | Sens |
|---|---|
| `orderId`, `quotationId`, `installmentId` | La commande, le devis et l'échéance payés. Rien ne se supprime en cascade vers `Payment` : c'est le grand livre. |
| `purpose` | `installment` (échéance) ou `treatment_fee` (tentative carte des honoraires). |
| `paymentMethod` | `card`, `bank_transfer`, `cash`, `cheque`. |
| `provider` | `manual`, `mock`, `clictopay`. |
| `status` | `PaymentRecordStatus` (voir plus bas). |
| `amount` | **L'argent réellement payé (cash)** = dû + timbre − retenue. |
| `stampAmount`, `withholdingAmount`, `withholdingRate`, `withholdingThreshold` | Timbre ajouté, retenue gardée, taux et seuil en vigueur (instantanés). |
| `tvaRate`, `chargeHt`, `cbctHt` | Instantané TVA d'une tentative carte des honoraires. |
| `merchantOrderNumber` (`ORA-…`), `providerOrderId`, `paymentUrl`, `expiresAt`, `expiredAt`, `providerStatus`, `lastProviderCheckAt` | Suivi ClicToPay. |
| `idempotencyKey` | Clé anti-doublon de la session carte. |
| `declarationKey` + `initiatedById` | Clé anti-doublon d'une déclaration de virement (unique par auteur). |
| `proofUrl` | Chemin privé du reçu de virement (`uploads/orders/<orderId>/payment-proofs/…`). Jamais servi en public. |
| `reviewOpenedAt`, `confirmedAt/ById`, `rejectedAt/ById`, `rejectionReason`, `cancelledAt/ById` | Revue du virement par l'admin. |
| `invoiceNumber` | Numéro `FAC-…`, le même que celui de sa facture. |
| `paidAt` | Date de l'encaissement (sert aux périodes). |

> **B tounsi :** Ntebh : `Payment.amount` howa el flous elli da5let b7a9 (cash), mouch el mablagh mta3 el échéance. El échéance mkhalsa = `amount` + retenue − timbre. Ken tjma3 `amount` bech ta3mel chiffre d'affaires, raw ta3ti mablagh fih el timbre w mouch fih el retenue.

### Colonnes des honoraires sur `DentalOrder`

| Champ | Sens |
|---|---|
| `treatmentFeePaidAt` | Rempli quand les honoraires sont encaissés. Ouvre la création du plan de traitement. |
| `treatmentFeeAmount` | Cash reçu (dû + timbre − retenue). |
| `treatmentFeeStampAmount`, `treatmentFeeWithholdingAmount`, `treatmentFeeWithholdingRate`, `treatmentFeeWithholdingThreshold` | Timbre, retenue, taux, seuil. |
| `treatmentFeePaymentMethod`, `treatmentFeePaymentStatus` | Même énumérations que `Payment`. |
| `treatmentFeeTvaRate`, `treatmentFeeHt`, `treatmentFeeCbctHt` | Instantané TVA. `null` = prix d'avant le passage au HT. |
| `treatmentFeeProofPath`, `treatmentFeeDeclaredAt`, `treatmentFeeReviewOpenedAt`, `treatmentFeeRejected*`, `treatmentFeeDeclarationKey` | Virement des honoraires (pas de ligne `Payment`). |
| `treatmentFeeInvoiceNumber` | Numéro imprimé : `FAC-…`, ou un ancien `TF-…` gardé sur les vieilles commandes. |
| `cbctFeeAmount` | Supplément CBCT (HT) figé quand le dentiste demande le CBCT sur le brouillon. |
| `welcomeGiftAppliedAt`, `welcomeGiftTreatmentFee`, `welcomeGiftCbctFee`, `welcomeGiftCurrency`, `welcomeGiftFirstCase` | Cadeau de bienvenue appliqué à ce cas (montants TTC figés au dépôt). |

### `Invoice`, `InvoiceLine`, `InvoiceAuditLog`

| Champ | Sens |
|---|---|
| `invoiceNumber` | Unique. Pris sur le compteur `FAC` de `CompanyBillingSettings`. |
| `status` | `InvoiceStatus` : `draft`, `issued`, `paid`, `cancelled`. |
| `paymentId` (unique) | Facture automatique d'une échéance. C'est la clé anti-doublon. |
| `treatmentFeeOrderId` (unique) | Facture automatique des honoraires d'une commande. |
| `orderId`, `patientId`, `doctorId` | Liens optionnels. Jamais en cascade. |
| `client*`, `clientIsPractitioner`, `clientClinicName` | Bloc client **figé** (copie au moment de la facture). |
| `pricesIncludeTax` | `true` = lignes saisies TTC, HT et TVA calculés à l'envers. Toutes les factures automatiques. |
| `tvaRate`, `discountAmount`, `discountPercent`, `stampDuty`, `subTotalHt`, `tvaAmount`, `totalTtc` | Calculés **par le serveur**. |
| `withholdingRate`, `withholdingAmount`, `netPayable`, `withholdingThreshold` | Retenue et net à payer. |
| `quoteRemainingAfter` | « Reste à payer » du devis juste après ce paiement. |
| `companySnapshot` | En-tête de la société figé à l'émission. |
| `issuedAt`, `paidAt`, `deletedAt` | Émise le, réglée le, archivée le. |
| `emailedAt`, `emailedTo` | Dernier envoi par e-mail. |

`InvoiceLine` : `description`, `quantity`, `unitPrice` (HT), `unitPriceTtc` (le prix tapé, si TTC), `tvaRate` (sinon celui de la facture), `lineHt`.
`InvoiceAuditLog` : qui a changé quoi (`action`, `changes`) sur une facture émise ou payée.

### `CompanyBillingSettings` (une seule ligne active)

Société (nom, adresse, matricule fiscal, forme juridique, RC, hébergeur, domaine), `defaultTvaRate` (19), `defaultCurrency` (TND), `defaultTreatmentFee` (HT), `stampDuty` (1), `withholdingEnabled` (**false** par défaut), `withholdingRate` (1), `withholdingThreshold` (1 000), `cbctSupplementEnabled` + `cbctSupplementFee`, la grille hors forfait, `welcomeGiftEnabled`, `bankDetails` (JSON), compteurs `invoicePrefix`/`invoiceNextNumber` (`FAC`), `treatmentFeeInvoicePrefix`/`treatmentFeeInvoiceNextNumber` (`TF`, ancien), `devisPrefix`/`devisNextNumber`.
`BillingSettingsAuditLog` : une ligne par champ fiscal changé (TVA, timbre, retenue…), avec avant / après et l'admin. La ligne `field = 'priceBasis'` marque l'instant du passage des prix au HT.

### Énumérations

| Enum | Valeurs |
|---|---|
| `PaymentRecordStatus` | `pending`, `unknown`, `awaiting_confirmation`, `success`, `failed`, `rejected`, `cancelled`, `expired`. Groupes dans `payment-rules.ts` : reçu = `success` ; en cours = `pending`, `unknown`, `awaiting_confirmation` ; mort = `failed`, `rejected`, `cancelled`, `expired`. |
| `PaymentMethod` | `card`, `bank_transfer`, `cash`, `cheque`. |
| `PaymentPurpose` | `installment`, `treatment_fee`. |
| `InvoiceStatus` | `draft`, `issued`, `paid`, `cancelled`. |
| `InstallmentStatus` | `pending`, `paid`, `overdue`, `cancelled`. |
| `BatchStatus` / `BatchUnlockSource` | `locked`, `unlocked`, `delivered` / `payment`, `installment_cancelled`, `manual`. |

Les échéances (`QuoteInstallment`) et les tranches d'étapes (`QuoteStepBatch`) sont créées par le devis : voir [12. Devis, packs et fidélité](12-devis-packs-fidelite.md).

## Comment ça marche

### 1. Le calcul d'un paiement (TVA, timbre, retenue)

Règle unique, dans `common/billing/tax-split.ts` (copie d'affichage dans `oralign-frontend/src/lib/billing/tax-split.ts`) :

1. Les prix sont **HT**. La TVA se calcule **composant par composant** : `TVA = arrondi(HT × taux / 100)` au millime, arrondi « half-up » (0,0665 devient 0,067). On additionne ensuite. On ne taxe jamais une somme.
2. Le **dû** (TTC) = somme des TTC des composants (honoraires + CBCT), ou le montant de l'échéance.
3. Le **timbre** est ajouté : `total facture = dû + timbre`.
4. La **retenue** (si choisie et permise) se calcule sur le dû, **sans le timbre** : `retenue = arrondi(dû × taux %)`.
5. Le **cash** payé = `total − retenue`. C'est ce qui est stocké dans `Payment.amount` ou `treatmentFeeAmount`.
6. Ce qui est **réglé** sur le devis = `cash + retenue − timbre` = le dû.

Exemple chiffré 1, une échéance (tests « HT quote fixtures » de `common/billing/tax-split.spec.ts`) :

| Étape | Montant (TND) |
|---|---|
| Forfait 1 690,000 HT, TVA 19 % = 321,100 | devis 2 011,100 TTC |
| Échéancier en 2 parts | 1 005,550 + 1 005,550 |
| Paiement de l'échéance 1 : dû | 1 005,550 |
| + timbre | 1,000 → total facture 1 006,550 |
| Retenue 1 % choisie (1 005,550 ≥ seuil 1 000) : 10,0555 arrondi | 10,056 |
| Cash payé (`Payment.amount`) | 996,494 |
| Réglé sur le devis = 996,494 + 10,056 − 1,000 | 1 005,550 |
| Facture : HT (calculé à l'envers au taux du devis) / TVA / timbre / total TTC / net à payer | 845,000 / 160,550 / 1,000 / 1 006,550 / 996,494 |

Exemple chiffré 2, les honoraires (test « fee 300 + CBCT 50 @ 19 ») :

| Composant | HT | TVA 19 % | TTC |
|---|---|---|---|
| Honoraires | 300,000 | 57,000 | 357,000 |
| Supplément CBCT | 50,000 | 9,500 | 59,500 |
| Dû | 350,000 | 66,500 | 416,500 |

Total avec timbre : 417,500. Le test calcule aussi une retenue de 1 % (4,165, cash 413,335) pour l'arithmétique, mais **dans l'application cette retenue est refusée** : 416,500 est sous le seuil de 1 000 (`400 WITHHOLDING_BELOW_THRESHOLD`). La facture des honoraires a deux lignes TTC (357,000 et 59,500), remises en HT à partir de l'instantané TVA.

Pourquoi « par composant » : 0,35 + 0,35 HT à 19 % donnent 0,834 TTC (0,417 + 0,417), alors que taxer 0,700 donnerait 0,833.

Règle de la retenue (`withholdingIneligibility`) : elle n'est possible que si `withholdingEnabled = true`, le taux est au-dessus de 0, et le dû (TTC sans timbre) est **au moins** égal au seuil. Sinon : `400 WITHHOLDING_DISABLED` ou `400 WITHHOLDING_BELOW_THRESHOLD`. Le praticien coche ou non à chaque paiement ; un paiement sans retenue est toujours permis.

Le montant n'est **jamais** envoyé par le navigateur. Le client envoie seulement `applyWithholding` et, pour vérifier, `expectedCash` (le cash qu'il a affiché). Si le serveur calcule autre chose (prix, timbre ou taux changé entre-temps) : `409 PAYMENT_CHARGE_CHANGED` « Le montant à payer a changé. Rechargez la page. », et rien n'est écrit. Ce contrôle vaut pour le virement, les espèces, le chèque et le virement saisi ; pour la carte, c'est une tentative encore ouverte à un autre montant qui donne ce même code.

### 2. Les honoraires de traitement

- Le dû vient de `GET /api/orders/:id/treatment-fee/due` (`TreatmentFeeService.getDue`) : un statut (`none`, `waived`, `paid`, `awaiting`, `quoted`, `needs_amount`, `refused`, `payable`), les lignes HT / TVA / TTC, le timbre et les deux montants cash (avec et sans retenue) à renvoyer en `expectedCash`.
- Calcul : `defaultTreatmentFee` (HT, lu **en direct** dans les paramètres) + `cbctFeeAmount` (HT, figé sur la commande), chacun taxé (`order-charge.ts`). Une demande supplémentaire payante (commande « enfant ») paie ici son propre montant HT fixé par l'admin : voir [10. Commandes](10-commandes.md).
- Tant que les honoraires ne sont ni payés (`treatmentFeePaidAt`) ni offerts (`welcomeGiftAppliedAt`), **aucun plan de traitement** ne peut être créé (`treatment-plan-gate.ts`). Exception : si `defaultTreatmentFee = 0`, la porte est ouverte.
- Moyens :
  - **carte** : uniquement par ClicToPay (`POST /payments/clictopay/session`, `purpose = treatment_fee`). `POST …/treatment-fee/pay` avec `card` répond `400 CARD_PAYMENT_REQUIRES_HOSTED_CHECKOUT` ;
  - **virement** : le dentiste envoie le reçu (`POST …/treatment-fee/proof`), statut `awaiting_confirmation`, puis l'admin valide ou refuse ;
  - **espèces / chèque** : admin seulement, payé tout de suite ;
  - **virement saisi** : l'admin enregistre un virement déjà vu sur le relevé, payé tout de suite à la date du virement.
- Au règlement, l'événement `TreatmentFeePaid` ou `TreatmentFeeConfirmed` déclenche la facture.

### 3. Les échéances du forfait

- L'admin crée le devis et son échéancier ([chapitre 12](12-devis-packs-fidelite.md)). Chaque échéance (`QuoteInstallment`) est liée à une tranche d'étapes (`QuoteStepBatch`, `locked` au départ).
- Une échéance n'est payable que si le devis est `sent` ou `approved`, l'échéance n'est ni `paid` ni `cancelled`, et sa date `availableFrom` est passée (`assertPayable`, `payments.service.ts`).
- **Le premier paiement vaut acceptation du devis** : `approveOnFirstPayment` passe un devis `sent` en `approved`.
- Quand le paiement réussit, `PaymentsService.handleSuccess` (sous verrou `FOR UPDATE` de l'échéance) : passe le `Payment` en `success`, l'échéance en `paid`, **déverrouille la tranche** via `production/batch-unlock.ts` (source `payment`), recalcule `Quotation.paidAmount` / `remainingAmount` / `paymentStatus`, et fait avancer la commande (`fabrication` si tout est payé, sinon reste dans la phase de paiement). Les événements partent **après** la validation de la transaction.
- Un technicien ne peut pas déclarer la fabrication d'étapes dont la tranche est encore verrouillée : `409 STEPS_NOT_RELEASED`. L'admin peut déverrouiller à la main avec une raison. Voir [14. Production au labo](14-production-labo.md).

### 4. Le virement bancaire (déclaré par le dentiste)

```mermaid
stateDiagram-v2
    [*] --> awaiting_confirmation: le dentiste envoie le reçu
    awaiting_confirmation --> awaiting_confirmation: un admin ouvre le reçu (reviewOpenedAt)
    awaiting_confirmation --> success: l'admin valide
    awaiting_confirmation --> rejected: l'admin refuse (motif 3 à 500 caractères)
    awaiting_confirmation --> cancelled: le dentiste retire ou remplace le reçu
    rejected --> [*]: le dentiste peut redéclarer
    success --> [*]: facture FAC créée
```

- Le reçu est obligatoire pour un dentiste : JPEG, PNG, WebP ou PDF, 10 Mo au plus (`receipt-file.ts`, contrôle des octets réels). Un admin qui déclare sans reçu doit écrire une `overrideNote`.
- Le virement est refusé tant que les coordonnées bancaires (`bankDetails`) ne sont pas remplies dans les paramètres.
- États affichés (dérivés, `transfer-state.ts`) : « reçu attendu », « reçu envoyé » (personne n'a ouvert), « à vérifier » (un admin a ouvert), « payé », « refusé ».
- Un nouveau reçu sur une déclaration encore en attente **remplace** l'ancienne (`cancelled`, le fichier est gardé). L'admin ne voit jamais deux lignes en attente pour la même échéance.

### 5. La file « Paiements en attente » et le badge

- `GET /api/admin/payments/transfer-queue?filter=` fusionne les virements d'échéances (`Payment`) et d'honoraires (colonnes de `DentalOrder`).
- Onglets : `nouveau` (en attente et **je** ne l'ai pas encore ouvert), `a_verifier` (tous ceux en attente, onglet par défaut), `valide` et `refuse` (30 derniers jours).
- « Nouveau » est personnel : il vient des notifications non lues de l'admin (`payment_declared`, `treatment_fee_declared`), lues par `notifications/transfer-subject-reads.ts`.
- Le **badge** du menu « Paiements en attente » = `newTransfers` de `GET /api/admin/dashboard/sidebar-badges`, même calcul que l'onglet Nouveaux, rafraîchi toutes les 30 s.
- Ouvrir un reçu appelle `review-opened` : la première ouverture met `reviewOpenedAt` (« à vérifier »), et marque lues les notifications de cet admin.

### 6. Le paiement par carte (ClicToPay)

ClicToPay est la passerelle de paiement de la banque. La page de saisie de la carte est **chez ClicToPay** : aucune donnée de carte ne passe par Oralign.

```mermaid
sequenceDiagram
    participant D as Navigateur du dentiste
    participant B as Backend Oralign
    participant C as ClicToPay
    D->>B: POST /api/payments/clictopay/session (Idempotency-Key)
    B->>B: calcule le montant, crée Payment (ORA-...)
    B->>C: register.do (montant en millimes, returnUrl, failUrl)
    C-->>B: orderId + formUrl
    B-->>D: paymentUrl
    D->>C: saisie de la carte sur la page ClicToPay
    C-->>D: redirection /payment/return?paymentId=...
    D->>B: GET /api/payments/clictopay/:paymentId/status
    B->>C: getOrderStatusExtended.do
    C-->>B: orderStatus
    B->>B: si 2 : règlement + facture
    B-->>D: état du paiement
```

Points clés (`clictopay-payments.service.ts`) :

- **Seul `orderStatus = 2`** (payé) règle le paiement. Le retour du navigateur n'est jamais une preuve. Correspondance : 0, 1, 5 → `pending` ; 3, 4 → `cancelled` ; 6 → `failed` ; autre → `unknown`.
- Le serveur vérifie que le numéro, le montant et la devise (788 = TND) renvoyés par ClicToPay sont bien les siens, sinon `unknown` avec `PAYMENT_PROVIDER_DATA_MISMATCH`.
- **Anti-doublon** : la clé `Idempotency-Key` est stockée (`<userId>:clictopay:<clé>`) ; un même clic rejoué rend la même tentative. Deux index uniques partiels (`Payment_clictopay_live_installment_key`, `Payment_clictopay_live_treatment_fee_key`) interdisent deux tentatives vivantes (`pending`, `unknown`) pour la même échéance ou les mêmes honoraires.
- `register.do` n'est **jamais** relancé automatiquement. Une réponse « numéro déjà enregistré » (code 1) est réconciliée par la vérification, jamais par un second débit.
- **Expiration** : la session dure `CLICTOPAY_SESSION_TTL_MS` (15 min par défaut, envoyé aussi à ClicToPay comme `sessionTimeoutSecs`). Avant de retirer une tentative trop vieille, le serveur **demande d'abord** à ClicToPay (le client a peut-être payé à la dernière seconde), puis la passe en `expired` et en ouvre une nouvelle.
- **Réconciliation** : `ClicToPayReconciliationService` repasse toutes les 5 min (`CLICTOPAY_RECONCILE_INTERVAL_MS`) sur 25 tentatives `pending`/`unknown` au plus, pour le dentiste qui a payé puis fermé son navigateur. Elle ne tourne que si ClicToPay est configuré.
- **Pas de webhook** ClicToPay : aucun n'est configuré pour ce marchand, et une route non signée permettrait de fabriquer un faux paiement. La réconciliation couvre ce cas.
- **Paiement en double** : si une carte est débitée après que l'échéance ou les honoraires ont été payés autrement, la ligne est marquée `DUPLICATE_CHARGE` et les admins reçoivent une alerte. Il n'y a **pas** de remboursement automatique : l'admin rembourse à la main.
- Une carte ne peut pas démarrer pendant qu'un virement attend, et inversement (`409 PAYMENT_ATTEMPT_IN_PROGRESS`).

### 7. La facture automatique (une par paiement)

```mermaid
flowchart LR
    P[Paiement réussi] --> E{Événement}
    E -->|PaymentReceived / PaymentConfirmed / CashPaymentRecorded| I1[generateForPayment]
    E -->|TreatmentFeePaid / TreatmentFeeConfirmed| I2[generateForTreatmentFee]
    I1 --> F[Invoice FAC-, statut paid]
    I2 --> F
    F --> M[PDF envoyé par e-mail au praticien]
```

- `InvoiceAutoService` écoute les événements émis **après** la transaction du paiement. Si la facture échoue, le paiement reste valide ; l'erreur est journalisée.
- Une facture par paiement, garanti par les index uniques `Invoice.paymentId` et `Invoice.treatmentFeeOrderId`.
- Le numéro : celui déjà porté par le paiement, sinon un nouveau `FAC-000123` (`allocateInvoiceNumber`, incrément atomique). La facture et le paiement impriment **le même numéro**.
- Facture **toujours en français** (document fiscal tunisien). Seul l'e-mail d'accompagnement suit la langue du praticien.
- Statut `paid`, émise maintenant (`issuedAt`), réglée à la date du paiement (`paidAt`). Lignes TTC, HT et TVA calculés à l'envers, timbre et retenue copiés du paiement. Le client facturé est le praticien.
- Pas de facture pour une commande avec cadeau de bienvenue (rien n'a été payé).
- Une facture manquante est créée à la demande quand quelqu'un l'ouvre (sans e-mail), ou par `POST /api/admin/invoices/backfill`.

### 8. Les factures manuelles et le bureau des factures

- Création : `POST /api/admin/invoices`. Le serveur recalcule **tous** les totaux à partir des lignes (`InvoiceService.computeMoney`) ; le formulaire n'envoie aucun total.
- Lignes saisies **TTC** (`pricesIncludeTax = true`, valeur par défaut du formulaire pour une nouvelle facture) : HT et TVA sont calculés à l'envers, le timbre est ajouté, la retenue est prise sur le TTC sans timbre. Le mode HT (TVA et timbre ajoutés dessus) reste pour les anciennes factures. Attention : l'API, elle, prend `false` si le champ est absent.
- Remise en montant ou en % (`discountPercent`), retenue seulement si la règle le permet.
- Statuts : `draft` → `issued` → `paid`, ou `cancelled`. Un `PATCH` qui n'envoie que `status` est l'action « marquer émise / payée » : il ne recalcule pas l'argent et pose `issuedAt` / `paidAt`. L'argent n'est recalculé que si un champ d'argent est envoyé (lignes, taux, remise, timbre, TTC, retenue).
- Modifier une facture émise ou payée est permis mais **tracé** dans `InvoiceAuditLog`. Deux admins qui enregistrent en même temps : le second reçoit `409 INVOICE_MODIFIED`.
- « Supprimer » une facture émise = la passer en `cancelled` (elle garde son numéro). La suppression définitive ne marche que sur un **brouillon archivé jamais émis** (`409 INVOICE_ISSUED` sinon) : une série fiscale ne doit pas avoir de trous.
- Numéro tapé à la main : `assertInvoiceNumberFree` refuse un numéro déjà imprimé par une facture, un paiement ou des honoraires (`409 INVOICE_NUMBER_TAKEN`), et un numéro dans la zone future des compteurs `FAC-` / `TF-` (`409 INVOICE_NUMBER_RESERVED`). Même règle sur l'écran de facture d'un paiement (`PATCH /payments/:paymentId/invoice-number`), qui renomme paiement et facture ensemble.
- Récapitulatif comptable : par période en jours de Tunis (« Ce mois » par défaut). Compte les factures `issued` + `paid` non archivées ; brouillons et annulées à part. Export ZIP : PDF des factures + récap PDF + journal CSV.

### 9. Le cadeau de bienvenue

- Tant que `User.welcomeGiftUsedAt` est vide, le **prochain cas initial** que le praticien dépose a ses honoraires et son supplément CBCT offerts (montants TTC figés sur la commande).
- Conditions au dépôt (`WelcomeGiftService.applyOnSubmit`, dans la transaction du dépôt) : interrupteur `welcomeGiftEnabled` allumé, marque vide, aucun paiement d'honoraires commencé sur ce cas, montant offert au-dessus de 0. Verrou par praticien (`pg_advisory_xact_lock`) + « compare-and-set » sur la marque : un seul cadeau par marque.
- Sur une commande offerte : toute route de paiement répond `400 WELCOME_GIFT_NOTHING_DUE`, la porte du plan s'ouvre, pas de `treatmentFeePaidAt`, pas de facture, pas de chiffre d'affaires ; la commande ne peut pas changer de praticien (`400 WELCOME_GIFT_ORDER_REASSIGN`) ni être purgée.
- L'admin peut effacer la marque (`PATCH /api/welcome-gift/doctors/:doctorId` `{ used: false }`) : le praticien aura un nouveau cadeau sur son cas suivant.

### 10. Encaissements, historique et rapport PDF

- `GET /api/payments/summary?from&to&doctorId` : les encaissements de la période (aujourd'hui par défaut), par type et par moyen. Échéances = `Payment` `installment` `success` par `paidAt` ; honoraires = colonnes de la commande par `treatmentFeePaidAt`. Commandes archivées exclues. Montants = cash (timbre compris, retenue exclue), avec aussi brut et retenue. Un dentiste ne voit que ses commandes.
- L'historique (`/dashboard/payments/history`) : période globale, deux onglets avec leurs propres filtres dans l'URL, trois cartes d'encaissements qui ne suivent **que** la période et le praticien choisi.
- Rapport PDF : `POST /api/payments/report` (`kind` = `treatment_fee`, `installment` ou `consolidated`, période ou `allDates`, `lang`, filtres des onglets). Il additionne avec les **mêmes** fonctions que les cartes (`installmentsCollected`, `treatmentFeesCollected`). Au-delà de 5 000 lignes : `400 REPORT_TOO_LARGE`. Limite : 6 rapports par 10 s, 30 par minute.

### 11. Paramètres de facturation et pages légales

- L'admin les modifie sur `/account/billing-settings` (`PUT /api/admin/company-billing-settings`). Chaque changement d'un champ fiscal laisse une ligne d'historique (`GET …/history`).
- Les valeurs sont **copiées** (instantanés) sur chaque paiement et chaque facture : changer le timbre ou la TVA ne réécrit jamais le passé.
- `GET /api/company-billing-settings/legal-info` est **public** (sans connexion) : identité légale pour les pages légales du site vitrine (mentions légales, conditions de vente…). Jamais de coordonnées bancaires, compteurs ou tarifs dedans. Voir [16. Site vitrine](16-site-vitrine-blog-marketing.md).

## API

Toutes les routes commencent par `/api`. « Dentiste » = seulement ses propres commandes (contrôlé dans le service).

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `/orders/:id/treatment-fee/due` | dentist, admin | Ce que la commande doit (lignes, timbre, cash avec / sans retenue). |
| POST | `/orders/:id/treatment-fee/pay` | dentist, admin | `cash`/`cheque` (admin), `bank_transfer` sans reçu (admin + `overrideNote`). `card` refusé. |
| POST | `/orders/:id/treatment-fee/proof` | dentist, admin | Envoyer le reçu de virement des honoraires (multipart `proof`). |
| DELETE | `/orders/:id/treatment-fee/proof` | dentist, admin | Retirer le virement en attente. |
| GET | `/orders/:id/treatment-fee/proof` | dentist (le sien), admin | Lire le reçu (privé, `no-store`). |
| POST | `/orders/:id/treatment-fee/review-opened` | admin | Noter que l'admin a ouvert le reçu. |
| POST | `/orders/:id/treatment-fee/confirm` / `reject` | admin | Valider / refuser le virement des honoraires. |
| POST | `/orders/:id/treatment-fee/record-bank-transfer` | admin | « Saisir un virement » des honoraires (payé tout de suite). |
| GET | `/orders/admin/treatment-fees` | dentist, admin | Liste des honoraires (historique). |
| GET | `/orders/admin/treatment-fees/pending` | admin | Honoraires en attente de validation. |
| POST | `/payments/clictopay/session` | dentist, admin | Créer ou reprendre une session carte (`orderId`, `purpose`, `installmentId`, `applyWithholding`). |
| GET | `/payments/clictopay/:paymentId/status` | dentist, admin | Vérifier le paiement chez ClicToPay. |
| POST | `/quotations/:qid/installments/:iid/pay-by-card` | dentist, admin | Ancienne entrée carte d'une échéance (passe aussi par ClicToPay). |
| POST | `/quotations/:qid/installments/:iid/declare-bank-transfer` | dentist, admin | Déclarer un virement d'échéance (multipart `proofFile`). |
| POST | `/payments/:paymentId/withdraw` | dentist, admin | Retirer une déclaration en attente. |
| GET | `/payments/:paymentId/proof` | dentist (le sien), admin | Lire le reçu. |
| POST | `/admin/quotations/:qid/installments/:iid/record-cash` | admin | Espèces ou chèque (`method`). |
| POST | `/admin/quotations/:qid/installments/:iid/record-bank-transfer` | admin | « Saisir un virement » d'échéance. |
| POST | `/admin/payments/:paymentId/review-opened` / `confirm` / `reject` | admin | Revue d'un virement d'échéance. |
| GET | `/admin/payments/transfer-queue` | admin | File fusionnée (onglets `nouveau`, `a_verifier`, `valide`, `refuse`). |
| GET | `/admin/payments`, `/payments/mine` | admin / dentist, admin | Listes paginées des paiements d'échéances. |
| GET | `/payments/summary` | dentist, admin | Encaissements de la période. |
| GET | `/payments/practitioners?purpose=` | admin | Praticiens ayant des paiements (filtre). |
| POST | `/payments/report` | dentist, admin | Rapport PDF des paiements. |
| GET | `/payments/:paymentId/invoice` | dentist, admin | PDF de la facture d'une échéance (créée si absente). |
| GET | `/orders/:orderId/treatment-fee/invoice` | dentist, admin | PDF de la facture des honoraires. |
| PATCH | `/payments/:paymentId/invoice-number` | admin | Changer le numéro (paiement + facture). |
| GET | `/admin/invoices`, `/admin/invoices/summary`, `/admin/invoices/:id` | admin | Liste, totaux du filtre, détail + journal. |
| GET | `/admin/invoices/accounting-summary` (`/pdf`) | admin | Récapitulatif comptable (écran / PDF). |
| POST / PATCH | `/admin/invoices`, `/admin/invoices/:id` | admin | Créer / modifier une facture. |
| DELETE / PATCH / DELETE | `/admin/invoices/:id`, `/:id/restore`, `/:id/permanent` | admin | Archiver, restaurer, supprimer (brouillon archivé jamais émis). |
| GET / POST | `/admin/invoices/:id/pdf`, `/:id/email` | admin | Télécharger, (r)envoyer par e-mail. |
| GET / POST | `/admin/invoices/export/csv`, `/export/zip`, `/bulk/archive`, `/backfill` | admin | Exports, archivage groupé, factures manquantes. |
| GET / PUT | `/admin/company-billing-settings` (+ `/history`, `/logo`) | admin | Paramètres de facturation. |
| GET | `/company-billing-settings/public-defaults` | dentist, admin | Réglages sans secret pour les dialogues : honoraires, CBCT, TVA, timbre, règle de retenue, coordonnées bancaires. |
| GET | `/company-billing-settings/legal-info` | public | Identité légale pour le site vitrine. |
| GET | `/welcome-gift` | dentist | État du cadeau pour la bannière. |
| PATCH | `/welcome-gift/doctors/:doctorId` | admin | Marquer le cadeau utilisé / disponible. |
| GET | `/admin/dashboard/sidebar-badges` | admin | Compteurs du menu, dont `newTransfers`. |

Hors production seulement : `POST /dev/mock-simulate-callback` et `POST /dev/mock-force-installment-available` (`payments/controllers/dev.controller.ts`).

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Le montant d'un paiement est calculé par le serveur, jamais lu du client. `expectedCash` sert seulement à comparer. | Un navigateur trafiqué ne doit pas choisir son prix. | `payments/services/payment-rules.ts` (`resolvePaymentCharge`, `assertExpectedCash`), `orders/services/treatment-fee.service.ts` |
| Une seule formule de calcul (TVA par composant, arrondi half-up au millime, « reste » pour TVA et net). Le frontend ne fait qu'afficher avec la copie. | Ce que le dialogue annonce doit être ce que la facture imprime, au millime. | `common/billing/tax-split.ts`, `oralign-frontend/src/lib/billing/tax-split.ts` |
| `amount` = cash ; réglé = `amount + retenue − timbre`. | Les encaissements comptent le cash, le devis compte le réglé. | `payment-rules.ts` (`paymentSettled`), `payments.service.ts` (`settledTotal`) |
| Seul `orderStatus = 2` de ClicToPay règle une carte ; le retour du navigateur n'est pas une preuve. | Sinon on pourrait « payer » en ouvrant une URL. | `payments/services/clictopay-payments.service.ts` (`verify`) |
| Une seule tentative carte vivante par échéance / honoraires ; jamais carte et virement en même temps. | Sinon un même dû est payé deux fois. | Index partiels (migration `20260920000001_clictopay_hosted_payments`), `assertNoOtherPaymentInFlight` |
| Le passage à « payé » se fait une seule fois, sous verrou `FOR UPDATE`, avec contrôle du statut. Les événements partent après la transaction. | Double clic, rejeu, réconciliation en parallèle. | `payments.service.ts` (`settleWithin`), `clictopay-payments.service.ts` (`settleTreatmentFee`) |
| Espèces et chèque : admin seulement. | Un dentiste ne doit pas se déclarer payé. | `payment-rules.ts` (`ADMIN_RECORDED_METHODS`), `treatment-fee.service.ts` |
| Une facture par paiement, même numéro que le paiement ; la facture ne bloque jamais le paiement. | Document fiscal pour chaque encaissement, sans risquer l'argent. | `invoices/services/invoice-auto.service.ts`, index uniques de `Invoice` |
| Une facture émise ou payée n'est jamais supprimée : on l'annule. | La série fiscale `FAC-` ne doit pas avoir de trous. | `invoices/services/invoice.service.ts` (`permanentDelete`) |
| Numéro tapé à la main : libre partout et hors zone future des compteurs. | Sinon une future facture automatique ne pourrait pas être créée. | `common/billing/invoice-number.ts` |
| Les tentatives carte des honoraires (`Payment` `treatment_fee`) ne sont jamais additionnées comme argent. | Les honoraires sont comptés sur la commande : sinon double comptage. | `payments/services/payments-summary.service.ts` |
| Les paramètres sont copiés sur chaque paiement / facture (timbre, taux, seuil, TVA, en-tête). | Changer un réglage ne réécrit pas le passé fiscal. | `payment-rules.ts` (`paymentChargeData`), `invoice-auto.service.ts` (`companySnapshot`) |
| Les périodes se coupent en jours de Tunis. | Un paiement à 23 h 30 à Tunis appartient à ce jour-là. | `common/time/business-day.ts`, `oralign-frontend/src/lib/utils/business-day.ts` |
| Pas de plan de traitement sans honoraires payés ou offerts (sauf honoraires à 0). | Règle commerciale du labo. | `treatment-plans/treatment-plan-gate.ts` |
| Une tranche d'étapes se déverrouille uniquement par `unlockStepBatch`. | Un seul ordre d'écriture et un journal fiable. | `production/batch-unlock.ts` |
| Cadeau : la marque seule décide, réclamée sous verrou ; rien n'est payé ni facturé sur une commande offerte. | Un cadeau par marque, pas de faux chiffre d'affaires. | `orders/services/welcome-gift.service.ts` |
| Retenue : interrupteur, taux > 0 et dû ≥ seuil. Ne jamais l'activer en production sans le comptable. | Règle fiscale à valider. | `common/billing/tax-split.ts` (`withholdingIneligibility`) |
| Ne jamais modifier les factures anciennes ou les paiements réglés pour « corriger » un calcul. | Ce sont des documents fiscaux déjà remis. | Toute la base |

## Modifier ce module : recettes pas à pas

### Je veux changer les honoraires, le timbre, la TVA ou le supplément CBCT

1. Pas de code : `/account/billing-settings`, onglet Configuration, puis Enregistrer.
2. Effet : seulement sur les **nouveaux** paiements (les anciens ont leur instantané). Le CBCT est figé quand le dentiste le demande sur un brouillon : une commande déjà déposée garde l'ancien prix.
3. Vérifier : l'historique des réglages (bloc d'historique du formulaire, ou `GET /api/admin/company-billing-settings/history`), puis ouvrir le dialogue des honoraires d'un cas de test.
4. Ne jamais écrire un montant en dur dans le code : tout passe par `CompanyBillingSettings`.

### Je veux activer la retenue à la source

1. Obtenir l'accord écrit du comptable sur le taux, le seuil et la règle « ≥ seuil ».
2. `/account/billing-settings` : carte de la retenue (`withholding-settings-card.tsx`), allumer, régler taux et seuil, confirmer.
3. Vérifier sur un cas de test : une échéance ≥ seuil propose la case ; sous le seuil, la case est remplacée par une ligne d'explication (`WithholdingChoice` dans `components/payments/withholding.tsx`) et l'API répond `400 WITHHOLDING_BELOW_THRESHOLD` si on force la demande.
4. Vérifier la facture : ligne « Retenue à la source » et « Net à payer » = cash payé.

### Je veux ajouter un moyen de paiement (exemple : « traite »)

1. `oralign-backend/prisma/schema.prisma` : ajouter la valeur à `enum PaymentMethod`.
2. Migration : `ALTER TYPE "PaymentMethod" ADD VALUE 'traite';` dans un nouveau dossier `prisma/migrations/<date>_payment_method_traite/` (voir [Base de données](../03-base-de-donnees.md) pour la création d'une migration).
3. Si seul l'admin l'enregistre : `payments/services/payment-rules.ts` → `ADMIN_RECORDED_METHODS`, et `RECORDED_PAYMENT_METHODS` dans `payments/dto/payment.dto.ts` (le `method` de « record-cash »). Pour les honoraires : `PayTreatmentFeeDto` dans `orders/dto/order.dto.ts`.
4. Encaissements : `payments-summary.service.ts` (`METHOD_ORDER`, compteurs par moyen) et les DTO `PaymentMethodBucketsDto`. Rapport : `payments-report/payments-report.i18n.ts`. Facture : `paymentMethodLabel` dans `invoices/services/invoice-pdf.service.ts` et les libellés `method*` de `invoice-i18n.ts`. TypeScript signale les `Record<PaymentMethod, …>` incomplets : lancer `npx tsc --noEmit` côté backend aide à n'oublier aucun endroit.
5. Frontend : `lib/types/billing.ts` (`enum PaymentMethod`), la liste `METHODS` de `treatment-fee-payment-dialog.tsx`, le menu « Encaisser » de `quote-pack-panel.tsx`, `METHOD_OPTIONS` de `components/invoices/invoice-form.tsx`, les filtres de `components/payments/history/`.
6. Textes : `dict.payments-desk-domain.ts` et `dict.commerce-domain.ts` (FR + EN). Pas dans le gros `dict.ts`.
7. Tests : `payments-summary.service.spec.ts`, `payments-report.service.spec.ts`, specs de `record-cash`. Lancer jest + `tsc --noEmit` frontend.

### Je veux changer la présentation du PDF de facture

1. Gabarit : `oralign-backend/src/invoices/services/invoice-pdf.service.ts`. Textes FR / EN : `invoice-i18n.ts`.
2. Les factures stockées lisent leurs **colonnes figées** (client, société, montants) : ne pas relire le profil en direct.
3. Garder les polices et le moteur Puppeteer existants (l'arabe n'est pas utilisé sur les factures).
4. Vérifier : `GET /api/admin/invoices/:id/pdf` sur une facture automatique et une manuelle, en `?lang=fr` et `?lang=en` pour la route praticien.
5. Tests : `invoice-pdf.totals.spec.ts`.

### Je veux ajouter une colonne au rapport PDF des paiements

1. Modèle : `oralign-backend/src/payments-report/payments-report.model.ts`.
2. Lecture des données : `payments-report.service.ts` (`feeRow` / ligne d'échéance, `select`).
3. Gabarit : `payments-report.template.ts` (penser à la largeur A4). Libellé : `payments-report.i18n.ts`.
4. Tests : `payments-report.template.spec.ts`, `payments-report.service.spec.ts`.
5. Vérifier depuis `/dashboard/payments/history`, bouton du rapport, en FR et EN.

### Je veux corriger une facture déjà émise

1. Petite correction (client, notes, ligne) : `/dashboard/invoices/[id]/edit`. La modification est tracée dans le journal d'audit.
2. Facture fausse à remplacer : la passer en « Annulée » (elle garde son numéro) puis créer une nouvelle facture.
3. Ne jamais supprimer en base une facture émise, ni changer `invoiceNextNumber` vers l'arrière.

### Je veux changer le préfixe ou le prochain numéro FAC

1. Ces champs (`invoicePrefix`, `invoiceNextNumber`) **ne sont pas** dans le formulaire ni dans le DTO des paramètres (seul le préfixe devis l'est). Changement par SQL seulement, sur la ligne active de `CompanyBillingSettings`.
2. Ne jamais mettre un numéro plus petit qu'un numéro déjà utilisé : la création automatique échouerait sur l'index unique.
3. Pour l'exposer dans l'écran : ajouter les champs à `quotations/dto/company-billing-settings.dto.ts`, au service, puis à `components/billing/company-billing-settings-form.tsx` et au dictionnaire `dict.settings-desk-domain.ts`.

## Demander à une IA

```text
Contexte : projet Oralign (NestJS + Prisma côté backend, Next.js 16 + TanStack Query côté frontend).
Je te colle le chapitre « 13. Factures et paiements » du manuel, puis ces fichiers :
- oralign-backend/src/common/billing/tax-split.ts
- oralign-backend/src/payments/services/payment-rules.ts
- <le service que je veux changer, par ex. oralign-backend/src/orders/services/treatment-fee.service.ts>
- les parties utiles de oralign-backend/prisma/schema.prisma (Payment, DentalOrder treatmentFee*, Invoice)

Ma demande : <décrire le changement en une ou deux phrases>.

Règles à respecter :
- Le montant d'un paiement est toujours calculé par le serveur ; ne jamais le lire du client.
- Toute la TVA / timbre / retenue passe par tax-split.ts (Decimal, arrondi half-up au millime, TVA par composant). Mets à jour la copie frontend lib/billing/tax-split.ts si la formule change.
- Payment.amount = cash ; réglé = amount + retenue - timbre. Ne jamais additionner les Payment purpose=treatment_fee comme argent.
- Ne jamais réécrire un paiement réglé ni une facture émise ; une facture émise s'annule, ne se supprime pas.
- Jours de Tunis pour toute période. Textes UI dans les dict.*-domain.ts (FR + EN), pas dans dict.ts. Ne pas toucher components/ui/*.
- Garder les fins de ligne de chaque fichier (beaucoup sont en CRLF). Écran pensé d'abord pour 375 px de large.
Donne-moi : la liste des fichiers à changer dans l'ordre (schéma → migration → DTO → service → contrôleur → type frontend → hook → composant → dictionnaire → tests), le code, et comment vérifier.
```

```text
J'ai un problème de paiement en production sur Oralign. Je te colle le chapitre « 13. Factures et paiements » du manuel et oralign-backend/CLICTOPAY.md.
Symptôme : <ex. « le dentiste dit avoir payé par carte mais la commande n'est pas payée »>.
Ce que je vois : <statut du Payment en base (status, providerStatus, providerErrorCode, expiresAt, lastProviderCheckAt), lignes de docker logs oralign-backend avec "ClicToPay">.
Aide-moi à comprendre l'état exact, sans rien modifier en base pour l'instant. Ne propose jamais de passer un paiement en success à la main sans preuve ClicToPay orderStatus 2, et rappelle-moi qu'il n'y a pas de remboursement automatique (DUPLICATE_CHARGE).
```

## Pièges connus

- **Variables ClicToPay ignorées en production.** `CLICTOPAY_SESSION_TTL_MS` et `CLICTOPAY_RECONCILE_INTERVAL_MS` ne sont **pas** listées dans `docker-compose.production.yml` : en production les valeurs par défaut (15 min, 5 min) s'appliquent toujours. Pour les changer, les ajouter au bloc `environment:` ([6. Déploiement](../06-deploiement.md)).
- **ClicToPay non configuré** (une variable vide) : la carte répond `503 PAYMENT_PROVIDER_NOT_CONFIGURED` et la réconciliation ne tourne pas. En production, `CLICTOPAY_RETURN_URL` et `CLICTOPAY_FAIL_URL` doivent être des adresses HTTPS publiques (l'exemple montre `localhost:3001`).
- **Recette ClicToPay** : la banque refuse les résultats produits avec Postman. Utiliser `oralign-backend/scripts/clictopay-acceptance.js` **dans** le conteneur (`docker cp`, puis `docker exec oralign-backend node /app/clictopay-acceptance.js …`) et lire le JSON dans `docker logs`. Les cartes de test se tapent à la main sur la page ClicToPay. Une commande créée par ce script arrive sur « Référence de paiement manquante » : normal (la page lit `?paymentId=`).
- **Virement refusé en local** : tant que `bankDetails` est vide dans les paramètres, toute déclaration de virement répond 400.
- **`applyWithholding` en multipart** : la chaîne `"false"` deviendrait `true` avec la conversion implicite. Les DTO utilisent `rawBoolean` (`common/dto/query-transforms.ts`) ; garder ce helper sur tout nouveau champ booléen multipart.
- **Double comptage des honoraires** : une tentative carte d'honoraires laisse une ligne `Payment` (`purpose = treatment_fee`). Ne jamais l'additionner ni la lister comme une échéance.
- **Factures toujours en français** : `preferredLanguage` vaut `en` par défaut pour tout le monde, donc il ne dit rien du vrai choix. Seul l'e-mail suit la langue.
- **`PATCH` d'une facture** : envoyer un champ d'argent (même inchangé, par ex. `lines`) recalcule tout ; pour changer le statut, n'envoyer que `status`.
- **Commentaires périmés** dans le code : `payments.module.ts` dit que `MockPaymentGateway` « ships today », et le commentaire de `DentalOrder` dit que la carte est « instant in the existing mock flow ». En réalité la carte passe **uniquement** par ClicToPay ; le `MockPaymentGateway` est injecté mais n'est plus utilisé (`_cardGateway` dans `payments.service.ts`).
- **Ancienne série `TF-`** : `allocateTreatmentFeeInvoiceNumber` n'est plus appelée nulle part. Les vieilles commandes gardent leur `TF-…` ; leur facture `FAC-` dit « Remplace le reçu TF-… ». Le garde de numéro protège encore la zone future `TF-`.
- **Données anciennes** : factures automatiques d'avant le 20/11/2026 à TVA 0 avec timbre ; honoraires déclarés avant la ligne `priceBasis` (passage au HT du 04/12/2026) lus comme TTC (`readHtPricingSince`). Ne pas les « corriger ».
- **Paiement carte en retard** (`DUPLICATE_CHARGE`) : pas de remboursement dans l'application. L'admin rembourse le praticien à la main et garde la trace.
- **Ordre des routes** : `TransferQueueController` est déclaré avant `PaymentsController` (sinon `admin/payments/:paymentId` avale `admin/payments/transfer-queue`) ; `payments/summary` et `payments/practitioners` doivent rester avant toute route `payments/:paymentId`.
- **Codes d'erreur** : `new ConflictException(message, 'CODE')` : le filtre renvoie `errorCode`, et le frontend traduit par ce code (`lib/payments/payment-refusals.ts`, `receipt-errors.ts`). Ne pas changer un code sans changer le frontend.
- **Format d'argent** : `1 234,500 TND` (fr-FR) même en anglais. C'est voulu (`lib/utils/currency.ts`).
- **Textes** : l'ancien bloc `invoicesAdmin` est dans le gros `dict.ts` ; les nouvelles clés vont dans `invoiceDesk` (`dict.commerce-domain.ts`).
- **Données de test** : un dentiste de test sans téléphone, pays, cabinet géolocalisé et horaires est bloqué par l'écran d'accueil, et les scripts qui se connectent souvent atteignent la limite de 10 connexions / 15 min (`docker restart oralign-backend`).
- **Route dev** : `POST /dev/mock-simulate-callback` ne marche que pour une tentative d'**échéance** (`handleSuccess` exige une `installmentId`).

## Tests

Backend (jest), depuis `oralign-backend/` :

```bash
npx jest src/common/billing
npx jest src/payments src/payments-report
npx jest src/invoices
npx jest src/orders/services/treatment-fee src/orders/services/welcome-gift src/orders/dto/treatment-fee.dto.spec.ts
npx jest src/treatment-plans/treatment-plan-gate.spec.ts src/production/batch-unlock.spec.ts
```

Fichiers clés : `common/billing/tax-split.spec.ts` (tous les exemples chiffrés), `invoice-number.spec.ts`, `payments/services/clictopay-payments.service.spec.ts`, `payment-rules.spec.ts`, `payments.service.settlement.spec.ts`, `payments.service.transfers.spec.ts`, `payments.service.record-transfer.spec.ts`, `payments-summary.service.spec.ts`, `transfer-queue.*.spec.ts`, `invoices/services/invoice-auto.service.spec.ts`, `invoice.service.money.spec.ts`, `invoice.service.number.spec.ts`, `invoice-pdf.totals.spec.ts`, `payments-report/*.spec.ts`, `orders/services/treatment-fee.service.*.spec.ts`, `welcome-gift.service.spec.ts`, `treatment-plans/treatment-plan-gate.spec.ts`, `production/batch-unlock.spec.ts`.

Frontend (`node --test`, Node 22.18 ou plus), depuis `oralign-frontend/` :

```bash
node --test src/lib/billing/*.test.mjs src/lib/payments/*.test.mjs src/components/invoices/*.test.mjs src/components/payments/pending/*.test.mjs
npx tsc --noEmit -p tsconfig.json
npx eslint src/components/payments src/components/invoices src/components/billing
```

Tests d'intégration contre la pile qui tourne (API sur `127.0.0.1:3000`), depuis la racine : `bash scripts/test-auto-invoices.sh`, `bash scripts/test-admin-invoices.sh`, `bash scripts/test-welcome-gift.sh`, `bash scripts/test-packs-payments.sh`. Ce dernier attend encore, à son étape 11, un paiement carte « mock » (en-tête `X-Mock-Outcome` sur `pay-by-card`), alors que cette route ouvre maintenant une session ClicToPay : il est probablement périmé à cette étape (« À vérifier »). Il appelle aussi `localhost` au lieu de `127.0.0.1` (blocage IPv6 sous Windows, voir [9. Pièges connus](../09-pieges-connus.md)). Ces scripts se connectent plusieurs fois : attention à la limite de connexions.

La version Docker de ces commandes (conteneur `node:22`, à cause de l'antivirus sur le PC) est dans [2. Installation et outils](../02-installation-et-outils.md).
