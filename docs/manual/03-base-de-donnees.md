# 3. Base de données

> **B tounsi :** Hedha el chapitre mta3 el base : win yetsajjel kol chay (comptes, patients, commandes, devis, flous, production labo). PostgreSQL yokhzen, Prisma howa elli yekteb w ya9ra men el code. Ki tbaddel table, dima a3mel migration jdida, w 9bal ma tdeployi a3mel sauvegarde.

## En bref

| Sujet | Ce qu'il faut savoir |
|---|---|
| Moteur | **PostgreSQL 17** (image Docker `postgres:17-alpine`, conteneur `oralign-postgres`). Base par défaut `oralign_db`, utilisateur par défaut `oralign` (variables `DB_NAME`, `DB_USER`, `DB_PASSWORD` du fichier `.env` / `.env.production`). |
| ORM | **Prisma 7.10.1** (`prisma`, `@prisma/client`, `@prisma/adapter-pg`). Un ORM est la bibliothèque qui traduit le code TypeScript en requêtes SQL. Générateur `prisma-client-js` : le client généré va dans `node_modules/.prisma/client`. |
| Schéma | `oralign-backend/prisma/schema.prisma` : un seul fichier, environ 3 430 lignes, **47 modèles** (= 47 tables) et **72 enums** (listes de valeurs fixes). Les commentaires du schéma expliquent beaucoup de règles : lisez-les. |
| Migrations | `oralign-backend/prisma/migrations/` : 78 dossiers `<horodatage>_<nom>/migration.sql` + `migration_lock.toml`. Une migration est un script SQL qui fait passer la base d'une version du schéma à la suivante. |
| Config CLI | `oralign-backend/prisma.config.ts` : chemin du schéma, dossier des migrations, URL lue dans `DATABASE_URL`. Avec Prisma 7, l'URL n'est plus dans `schema.prisma`. |
| Connexion du backend | `oralign-backend/src/prisma/prisma.service.ts` (`PrismaService`) : un pool `pg` (20 connexions max, timeout de connexion 2 s) + l'adaptateur `PrismaPg`, enveloppé par `withSerializedTransactions` (`src/prisma/serialized-transactions.ts`, qui envoie les requêtes d'une transaction une par une). Chaque modèle est exposé par un getter (`this.prisma.dentalOrder`, …). L'URL vient de la variable `DATABASE_URL` (en Docker : `postgresql://<DB_USER>:<DB_PASSWORD>@postgres:5432/<DB_NAME>`). |
| Redis | **Redis 7** (conteneur `oralign-redis`). C'est **seulement un cache** (via `@nestjs/cache-manager` + `@keyv/redis`, configuré dans `src/app.module.ts`, TTL par défaut 5 min). Il garde : les agrégats des tableaux de bord (`dashboard/services/*`), l'annuaire et les horaires des cabinets (`dentist-profile`, `working-hours`), les slides actives (`slider-media`), la page publique du plan (`treatment-viewer:<token>`), la clé anti-doublon de création de commande (`orders:create:<userId>:<clé>`). Rien d'important ne vit seulement dans Redis : on peut le vider. La limite de requêtes (throttler) est en mémoire, pas dans Redis. |
| Fichiers | Les fichiers (photos, scans, PDF) ne sont **pas** dans la base. Ils sont sur disque dans `uploads/` (volume Docker `uploads_data` en local, dossier `UPLOADS_HOST_DIR` en production). La base garde seulement des chemins relatifs. |
| Données de départ | `oralign-backend/prisma/seeds/` : `packs.seed.ts` (catalogue de packs 2026), `loyalty.seed.ts` (paliers de fidélité), `run-seeds.ts` (lance les deux). Pas de seed d'utilisateurs : le premier compte se crée avec le script `create-super-admin` (`src/scripts/create-super-admin.ts`). |
| Outil pour regarder les données | Prisma Studio : `docker compose --profile tools up prisma-studio` puis http://localhost:5555 (local seulement), ou `psql` (voir [Requêtes SQL utiles](#requêtes-sql-utiles)). |

Mots utiles :

- **Modèle** : un bloc `model X { … }` du schéma. Ici, le nom de la table est exactement le nom du modèle (aucun `@@map` ni `@map` dans le schéma) et le nom d'une colonne est exactement le nom du champ.
- **Enum** : un type PostgreSQL avec une liste fermée de valeurs (ex. `OrderStatus`).
- **Soft delete** (« archivage ») : on remplit `deletedAt` au lieu d'effacer la ligne.
- **Snapshot** (« copie figée ») : on recopie un prix ou une adresse au moment de l'action, pour que l'historique ne change plus si le réglage change plus tard.
- **Append-only** : on ajoute des lignes, on ne les modifie ni ne les efface jamais.

## Carte des domaines

Les 47 tables, groupées par sujet. Les chapitres « modules » détaillent la logique ; ce chapitre décrit les données.

| Domaine | Tables | Code backend principal (`oralign-backend/src/`) | Chapitre |
|---|---|---|---|
| A. Comptes et cabinets | `User`, `DentistProfile`, `WorkingHours`, `Appointment`, `AccountActivityEvent` | `auth`, `users`, `dentist-profile`, `working-hours`, `appointments` | [15](modules/15-comptes-patients-utilisateurs.md) |
| B. Patients | `Patient` | `patients` | [15](modules/15-comptes-patients-utilisateurs.md) |
| C. Commandes et fichiers | `DentalOrder`, `OrderToothInstruction`, `OrderFile`, `UploadSession`, `OrderAuditLog`, `AlignerDelivery` | `orders`, `aligner-deliveries`, `media` | [10](modules/10-commandes.md) |
| D. Demandes complémentaires | `SupplementalOrderRequest`, `SupplementalToothSelection`, `SupplementalToothContact` | `orders/supplemental` | [10](modules/10-commandes.md) |
| E. Plans de traitement | `TreatmentPlan`, `TreatmentPlanDocument`, `TreatmentPlanIpr`, `TreatmentMessage`, `TreatmentMessageAttachment` | `treatment-plans` | [11](modules/11-plans-de-traitement.md) |
| F. Devis, packs, fidélité | `Quotation`, `QuoteInstallment`, `QuoteStepBatch`, `Pack`, `PackPrice`, `LoyaltyTier`, `LoyaltyQuarterResult` | `quotations`, `packs`, `loyalty` | [12](modules/12-devis-packs-fidelite.md) |
| G. Paiements et factures | `Payment`, `Invoice`, `InvoiceLine`, `InvoiceAuditLog` | `payments`, `invoices`, `payments-report` | [13](modules/13-factures-paiements.md) |
| H. Production labo | `ProductionEvent`, `ProductionNotice`, `ProductionAdminDigest`, `ProductionProgress` | `production` | [14](modules/14-production-labo.md) |
| I. Notifications et support | `Notification`, `SupportConversation`, `SupportMessage` | `notifications`, `support` | [15](modules/15-comptes-patients-utilisateurs.md) |
| J. Contenu du site | `SliderMedia`, `Blog`, `BlogImage`, `CommunitySubmission`, `CommunitySubmissionMedia` | `slider-media`, `blog`, `community`, `media` | [16](modules/16-site-vitrine-blog-marketing.md) |
| K. Réglages et journaux techniques | `CompanyBillingSettings`, `BillingSettingsAuditLog`, `MarketingSettings`, `DataMigrationRun` | `quotations/services` (réglages), `marketing` | [13](modules/13-factures-paiements.md), [16](modules/16-site-vitrine-blog-marketing.md) |

Vue d'ensemble (un cas, de la commande à la livraison) :

```mermaid
flowchart LR
    A[A. Comptes] --> B[B. Patients]
    B --> C[C. Commandes]
    C --> D[D. Demandes complémentaires]
    C --> E[E. Plans]
    C --> F[F. Devis et échéances]
    F --> G[G. Paiements et factures]
    C --> H[H. Production labo]
    F -. tranches débloquées .-> H
    C --> I[I. Notifications]
    K[K. Réglages] -. prix, TVA, compteurs .-> F
```

Dans les diagrammes ci-dessous : `||--o{` = « un … plusieurs », `||--o|` = « un … zéro ou un », `|o--o{` = lien facultatif. Le mot entre parenthèses est le comportement à la suppression du parent (`Cascade` = les enfants partent avec, `Restrict` = suppression refusée tant qu'il y a des enfants, `SetNull` = le lien est vidé).

### A. Comptes et cabinets

```mermaid
erDiagram
    User ||--o| DentistProfile : "cabinet (Cascade)"
    DentistProfile ||--o{ WorkingHours : "un par jour (Cascade)"
    DentistProfile ||--o{ Appointment : "demandes publiques (Cascade)"
    User ||--o{ AccountActivityEvent : "son journal (Cascade)"
    User |o--o{ AccountActivityEvent : "admin acteur (SetNull)"
    User {
        string id PK
        string email UK
        string phone UK "unique si rempli"
        enum role "UserRole"
        enum verificationStatus
        bool isActive "false = bloqué"
        datetime inactiveSince "dormant"
        datetime welcomeGiftUsedAt
        datetime deletedAt
    }
    DentistProfile {
        string id PK
        string userId FK,UK
        string clinicName
        string clinicEmail UK
        float latitude
        float longitude
        bool isListedPublicly
    }
    WorkingHours {
        string dentistProfileId FK
        enum dayOfWeek
        string openTime "HH:mm"
        string closeTime "HH:mm"
    }
    Appointment {
        string dentistProfileId FK
        datetime requestedAt
        enum status
        string actionToken UK
    }
    AccountActivityEvent {
        string userId FK
        enum kind
        datetime anchorAt "clé de cycle"
        string actorId FK "null = système"
    }
```

### B. Patients

```mermaid
erDiagram
    User ||--o{ Patient : "dentiste (Restrict)"
    Patient ||--o{ DentalOrder : "cas (Restrict)"
    Patient |o--o{ Invoice : "factures (Restrict)"
    Patient {
        string id PK
        string doctorId FK
        string fullName
        string email
        string phone
        datetime dateOfBirth
        string_list clinicalConditions
        datetime deletedAt
    }
```

### C. Commandes et fichiers

```mermaid
erDiagram
    Patient ||--o{ DentalOrder : "Restrict"
    DentalOrder ||--o{ DentalOrder : "cas initial vers enfants (Restrict)"
    DentalOrder ||--o{ OrderToothInstruction : "Cascade"
    DentalOrder ||--o{ OrderFile : "Cascade"
    DentalOrder ||--o{ UploadSession : "Cascade"
    DentalOrder ||--o{ OrderAuditLog : "Cascade"
    DentalOrder ||--o{ AlignerDelivery : "Restrict"
    DentalOrder {
        string id PK
        string orderCode UK
        string doctorId FK
        string patientId FK
        enum status "OrderStatus"
        enum orderType
        string parentOrderId FK "null pour un cas initial"
        decimal cbctFeeAmount "snapshot"
        decimal studyFeeHt "snapshot"
        datetime treatmentFeePaidAt
        int totalAligners
        datetime deletedAt
    }
    OrderFile {
        string orderId FK
        enum category
        string relativePath
        json variants
        datetime deletedAt
    }
    AlignerDelivery {
        string orderId FK
        int fromAligner
        int toAligner
        date deliveredAt
    }
    OrderAuditLog {
        string orderId FK
        string action
        json changes
        string paymentId "sans FK"
    }
```

### D. Demandes complémentaires

```mermaid
erDiagram
    DentalOrder ||--o| SupplementalOrderRequest : "réponses de l'enfant (Cascade)"
    SupplementalOrderRequest ||--o{ SupplementalToothSelection : "dents (Cascade)"
    SupplementalOrderRequest ||--o{ SupplementalToothContact : "contacts (Cascade)"
    TreatmentPlan |o--o{ SupplementalOrderRequest : "plan source (SetNull)"
    DentalOrder |o--o| SupplementalOrderRequest : "remplacement converti (SetNull)"
    SupplementalOrderRequest {
        string orderId FK,UK
        enum coverageStatus
        enum reviewStatus
        int correctionNumber
        decimal chargeHt "prix HT"
        string idempotencyKey
    }
    SupplementalToothSelection {
        string requestId FK
        enum purpose
        int toothNumber "FDI"
    }
    SupplementalToothContact {
        string requestId FK
        enum purpose
        int fromTooth
        int toTooth
        decimal amountMm
    }
```

Un diagramme plus complet existe dans `docs/supplemental-orders-erd.md`.

### E. Plans de traitement

```mermaid
erDiagram
    DentalOrder ||--o{ TreatmentPlan : "versions (Restrict)"
    TreatmentPlan ||--o{ TreatmentPlanDocument : "PDF d'analyse (Cascade)"
    TreatmentPlan ||--o{ TreatmentPlanIpr : "IPR par contact et étape (Cascade)"
    TreatmentPlan ||--o{ TreatmentMessage : "discussion (Cascade)"
    TreatmentMessage ||--o{ TreatmentMessageAttachment : "pièces jointes (Cascade)"
    TreatmentPlan {
        string id PK
        string orderId FK
        int version "unique par commande"
        enum status
        int totalUpperAligners
        int totalLowerAligners
        string publicToken UK
    }
    TreatmentPlanIpr {
        string treatmentPlanId FK
        int fromTooth
        int toTooth
        string value "mm en texte"
        int step
    }
    TreatmentPlanDocument {
        string treatmentPlanId FK
        enum kind
        string storagePath
    }
```

### F. Devis, packs, fidélité

```mermaid
erDiagram
    DentalOrder ||--o| Quotation : "un devis par commande (Restrict)"
    Pack |o--o{ Quotation : "pack copié (SetNull)"
    Pack ||--o{ PackPrice : "prix par arcade (Cascade)"
    Quotation ||--o{ QuoteInstallment : "échéances (Cascade)"
    QuoteInstallment ||--o| QuoteStepBatch : "tranche liée (Cascade)"
    Quotation ||--o{ QuoteStepBatch : "Cascade"
    User ||--o{ LoyaltyQuarterResult : "trimestres (Restrict)"
    Quotation {
        string orderId FK,UK
        string quotationNumber UK "DEV-"
        enum status
        decimal totalPrice "TTC"
        decimal paidAmount
        decimal loyaltyDiscountAmount
        decimal studyDeductionHt
    }
    QuoteInstallment {
        string quotationId FK
        int installmentNumber
        decimal amount "TTC"
        enum status
    }
    QuoteStepBatch {
        string installmentId FK,UK
        int fromStep
        int toStep
        enum status
    }
    PackPrice {
        string packId FK
        enum archType
        decimal price "HT"
        bool isActive
    }
    LoyaltyTier {
        int minTreatments
        decimal discountPercent
    }
```

### G. Paiements et factures

```mermaid
erDiagram
    DentalOrder ||--o{ Payment : "Restrict"
    Quotation |o--o{ Payment : "Restrict"
    QuoteInstallment |o--o{ Payment : "SetNull"
    Payment |o--o| Invoice : "facture auto (SetNull)"
    DentalOrder |o--o{ Invoice : "Restrict"
    User |o--o{ Invoice : "praticien facturé (SetNull)"
    Invoice ||--o{ InvoiceLine : "Cascade"
    Invoice ||--o{ InvoiceAuditLog : "Cascade"
    Payment {
        string orderId FK
        string installmentId FK
        decimal amount "argent reçu"
        decimal withholdingAmount
        decimal stampAmount
        enum status
        enum paymentMethod
        string invoiceNumber UK "FAC-"
    }
    Invoice {
        string invoiceNumber UK "FAC-"
        enum status
        string paymentId FK,UK
        string treatmentFeeOrderId UK "sans FK"
        decimal totalTtc
        decimal netPayable
    }
```

### H. Production labo

```mermaid
erDiagram
    DentalOrder ||--o{ ProductionEvent : "actes (Restrict)"
    DentalOrder ||--o{ ProductionNotice : "avis praticien (Cascade)"
    DentalOrder ||--o{ ProductionAdminDigest : "mail admins (Cascade)"
    DentalOrder ||--o| ProductionProgress : "projection (Cascade)"
    ProductionEvent }o..o{ ProductionNotice : "eventIds, sans FK"
    ProductionEvent }o..o{ ProductionAdminDigest : "eventIds, sans FK"
    User |o--o{ ProductionEvent : "auteur (SetNull)"
    ProductionEvent {
        string orderId FK
        string declarationId "1 ou 2 lignes"
        enum type
        enum arch
        int stepFrom
        int stepTo
        datetime performedAt
        datetime cancelledAt
    }
    ProductionNotice {
        string dedupeKey UK
        enum channel
        enum status
        int attempts
    }
    ProductionProgress {
        string orderId PK
        int deliveredUpper
        int deliveredLower
    }
```

### I. Notifications et support

```mermaid
erDiagram
    User ||--o{ Notification : "destinataire (Cascade)"
    User ||--o{ SupportConversation : "dentiste (Cascade)"
    User |o--o{ SupportConversation : "admin assigné (SetNull)"
    SupportConversation ||--o{ SupportMessage : "Cascade"
    User |o--o{ SupportMessage : "auteur (SetNull)"
    Notification {
        string recipientId FK
        enum type
        string link "chemin seul"
        datetime readAt
        string subjectKey
    }
    SupportConversation {
        string doctorId FK
        enum status
        int unreadByAdmin
        int unreadByDoctor
    }
```

### J. Contenu du site

```mermaid
erDiagram
    BlogImage |o--o{ Blog : "couverture (SetNull)"
    User |o--o{ Blog : "auteur (SetNull)"
    User |o--o{ BlogImage : "SetNull"
    User |o--o{ SliderMedia : "SetNull"
    User |o--o{ CommunitySubmission : "relecteur (SetNull)"
    CommunitySubmission ||--o{ CommunitySubmissionMedia : "Cascade"
    Blog {
        string slug UK
        json title "fr et en"
        json content
        enum audience
        enum status
    }
    SliderMedia {
        enum mediaType
        enum_list deviceTargets
        enum status
        int displayOrder
    }
    CommunitySubmission {
        enum format
        enum status
        bool consent
        bool contactConsent
    }
```

### K. Réglages et journaux techniques

```mermaid
erDiagram
    User |o--o{ BillingSettingsAuditLog : "admin (SetNull)"
    CompanyBillingSettings {
        decimal defaultTreatmentFee "HT"
        float defaultTvaRate "pourcent"
        decimal stampDuty
        int devisNextNumber
        int invoiceNextNumber
        bool isActive "une seule ligne active"
    }
    BillingSettingsAuditLog {
        string field
        json before
        json after
    }
    MarketingSettings {
        json integrations
        bool consentRequired
    }
    DataMigrationRun {
        string key PK
        datetime finishedAt
        json report
    }
```

## Fiche de chaque table

Lecture des fiches :

- Les chemins de la ligne « Écrit par » sont relatifs à `oralign-backend/src/`.
- « Snapshot » = valeur recopiée et figée.
- Tous les `id` sont des UUID en texte, sauf mention contraire. Toutes les dates sont en UTC (voir [Conventions](#conventions)).
- Les contraintes « SQL seulement » (CHECK, index partiels) n'existent que dans les migrations : Prisma ne les connaît pas.

### A. Comptes et cabinets

#### `User` — un compte qui se connecte

| | |
|---|---|
| Rôle | Tout compte : dentiste, admin, super admin, designer, technicien (`role`). |
| Champs clés | `email` (unique) · `phone` (unique quand il est rempli) · `passwordHash` (mot de passe haché) · `role` (`UserRole`) · `isActive` (`false` = « Bloqué ») · `verificationStatus` (validation du compte par un admin) · `isEmailVerified`, `emailVerificationCode`, `emailVerificationExpiry` · `failedLoginAttempts`, `lockedUntil`, `failedVerificationAttempts` (anti force brute) · `tokenVersion` (augmenté = toutes les sessions deviennent invalides) · `mustChangePassword`, `temporaryPasswordIssuedAt`, `temporaryPasswordIssuedById` · `preferredLanguage` (`"fr"` ou `"en"`, défaut `"en"`) · `welcomeGiftUsedAt` (null = le prochain cas envoyé reçoit le cadeau) · `inactiveSince`, `activityResetAt`, `approvedAt` (règle d'inactivité) · `lastLoginAt` · `deletedAt`. |
| Relations | Un `DentistProfile` ; des `Patient` et des `DentalOrder` (comme dentiste : `Restrict`) ; beaucoup de liens « acteur » depuis d'autres tables (toujours `SetNull` + nom recopié). |
| Unicité / index | `email`, `phone` uniques ; index sur `role`, `verificationStatus`, `isActive`, `deletedAt`, `lockedUntil`, `(role, inactiveSince)`. |
| Écrit par | `auth/services/auth.service.ts` (inscription, vérification, verrouillage) · `users/repositories/user.repository.ts` (via `users/services/user.service.ts`) · `orders/services/welcome-gift.service.ts` · `users/activity/doctor-activity.service.ts` et `doctor-inactivity-sweep.service.ts` · scripts `scripts/create-super-admin.ts`, `scripts/create-demo-technician.ts`. |
| À savoir | Soft delete. Un compte qui possède des patients ou des commandes ne peut jamais être purgé (`Restrict`). « Dormant » (`inactiveSince` rempli : plus de nouvelles commandes) est différent de « Bloqué » (`isActive = false` : plus rien). |

#### `DentistProfile` — le cabinet d'un dentiste

| | |
|---|---|
| Rôle | Fiche du cabinet : nom, adresse, position GPS, contacts, présence dans l'annuaire public. |
| Champs clés | `userId` (unique) · `clinicName` · `clinicAddress`, `city`, `country` · `latitude`, `longitude` (Float) · `clinicPhone` · `clinicEmail` (unique) · `taxId` (matricule fiscal, privé) · `registrationNumber` (numéro d'ordre, privé) · `specialty` · `isListedPublicly` (défaut `true` : le cabinet est listé sauf s'il se retire) · `logoUrl` · `deletedAt`. |
| Relations | `User` (`Cascade`) ; `WorkingHours` et `Appointment` (`Cascade`). |
| Unicité / index | `userId`, `clinicEmail` uniques ; index `city`, `country`, `(latitude, longitude)`, `isListedPublicly`, `deletedAt`. |
| Écrit par | `dentist-profile/services/dentist-profile.service.ts`, `dentist-profile/repositories/dentist-profile.repository.ts`. |
| À savoir | L'annuaire public est mis en cache dans Redis. `taxId` et `registrationNumber` ne sortent jamais sur l'annuaire. Les factures recopient les infos du cabinet (snapshot), elles ne relisent pas cette table. |

#### `WorkingHours` — horaires d'ouverture

| | |
|---|---|
| Rôle | Une ligne par jour de la semaine et par cabinet. |
| Champs clés | `dentistProfileId` · `dayOfWeek` (`DayOfWeek`) · `openTime`, `closeTime` (texte `"HH:mm"`) · `isClosed`. |
| Unicité / index | `(dentistProfileId, dayOfWeek)` unique. |
| Écrit par | `dentist-profile/services/dentist-profile.service.ts`, `working-hours/repositories/working-hours.repository.ts`. |
| À savoir | Lu en cache Redis (`working-hours/services/working-hours.service.ts`). |

#### `Appointment` — demande de rendez-vous publique

| | |
|---|---|
| Rôle | Un visiteur du site demande un rendez-vous à un cabinet listé. Ce visiteur n'est **pas** un `User`. |
| Champs clés | `dentistProfileId` · `patientName`, `patientEmail`, `patientPhone`, `patientAddress`, `message` · `requestedAt` (créneau choisi) · `status` (`AppointmentStatus`) · `actionToken` (unique, mis dans les liens accepter / refuser du mail) · `respondedAt` · `patientLang` (défaut `"fr"`). |
| Unicité / index | `actionToken` unique ; index `(dentistProfileId, requestedAt)`, `status`. |
| Écrit par | `appointments/appointments.service.ts`. |
| À savoir | Le cabinet répond par un lien sans connexion. Une fois `status` sorti de `pending`, les liens ne font plus rien. Données personnelles d'un tiers. |

#### `AccountActivityEvent` — journal d'inactivité d'un dentiste

| | |
|---|---|
| Rôle | Historique de la règle d'inactivité : avertissements à 30 et 7 jours, passage en dormant, réactivation, blocage, déblocage. |
| Champs clés | `userId` · `kind` (`AccountActivityEventKind`) · `anchorAt` (clé du cycle) · `deadlineAt` · `actorId` (null = le balayage automatique) + `actorName`, `actorRole` · `reason` · `metadata` (JSON). |
| Unicité / index | `(userId, kind, anchorAt)` unique = clé anti-doublon du balayage quotidien ; index `(userId, createdAt desc)`, `(kind, createdAt)`. |
| Écrit par | `users/activity/doctor-activity.service.ts`, `users/activity/doctor-inactivity-sweep.service.ts`. |
| À savoir | Append-only (pas de `updatedAt`). La règle est activée par `CompanyBillingSettings.inactivityRuleEnabled` (défaut off). |

### B. Patients

#### `Patient` — un patient d'un dentiste

| | |
|---|---|
| Rôle | La racine du dossier clinique et financier. |
| Champs clés | `doctorId` · `fullName` · `email`, `phone`, `gender`, `dateOfBirth`, `address`, `notes`, `profilePhotoUrl` · `clinicalConditions` (liste de textes, limitée par le frontend) · `clinicalConditionsOther` (texte quand « Other » est coché) · `deletedAt`. |
| Relations | `User` (dentiste, `Restrict`) ; `DentalOrder` (`Restrict`) ; `Invoice` (`Restrict`). |
| Unicité / index | Index `doctorId`, `deletedAt`, `fullName`, `email`, `phone`. |
| Écrit par | `patients/services/patient.service.ts`. |
| À savoir | Soft delete. Purge impossible tant qu'il reste une commande (même archivée) ou une facture : `assertNoDependents` dans le service. |

### C. Commandes et fichiers

#### `DentalOrder` — un cas (commande d'aligneurs)

La plus grosse table. Un cas initial a `orderType = initial` et pas de parent. Une demande complémentaire (aligneurs supplémentaires, remplacement, gouttière de transfert, garantie) est une commande **enfant** qui pointe vers le cas initial.

| | |
|---|---|
| Rôle | Le cas d'un patient, du brouillon à la fin du traitement, avec ses frais d'étude, son cadeau de bienvenue, sa période de couverture. |
| Identité | `orderCode` (unique ; cas : `<Nom_Patient>_<AAAAMMJJ>` en UTC, plus `-02`, `-03`… si le même patient a déjà un cas ce jour-là ; enfant : `<code du parent>-ADD-NN`, `-REP-NN`, `-TRF-NN` ou `-WAR-NN`) · `doctorId` · `patientId` · `assignedDesignerId` · `status` (`OrderStatus`) · `orderType` · `parentOrderId`. |
| Formulaire clinique | `patientStage`, `chiefComplaint` (plusieurs choix rangés dans un seul texte, voir `oralign-frontend/src/lib/chief-complaint.ts`), `archTreatment`, `treatBothArch`, puis des champs texte libres (`treatmentPlan`, `dontMoveOption`, `apRelationship`, `elastics`, `openBite`, `midline`, `ipr`, `biteRamps`, `expansion`, `crossbite`, `spaces`, `extractions`, `specialInstructions`, …) · `useCbctWithScans` · `wantsManufacturing` · `materials` (liste). |
| Dates | `createdAt`, `updatedAt`, `submittedAt`, `termsAcceptedAt` (CGV acceptées à l'envoi), `adminSeenAt` (null = « nouvelle » dans le badge admin), `deletedAt`. |
| Frais d'étude (« treatment fee ») | `treatmentFeePaidAt` · `treatmentFeeAmount` = **argent réellement encaissé** (dû TTC + timbre − retenue) · `treatmentFeeWithholdingRate/Amount` (retenue à la source) · `treatmentFeeStampAmount` (timbre) · `treatmentFeePaymentMethod`, `treatmentFeePaymentStatus` · `treatmentFeeProofPath` (reçu de virement) · `treatmentFeeDeclaredAt`, `treatmentFeeReviewOpenedAt`, `treatmentFeeRejectedAt/ById/ByName`, `treatmentFeeRejectionReason`, `treatmentFeeDeclarationKey` · `treatmentFeeWithholdingThreshold` (snapshot du seuil) · `treatmentFeeTvaRate`, `treatmentFeeHt`, `treatmentFeeCbctHt` (snapshot HT + taux) · `treatmentFeeInvoiceNumber` (ancien numéro `TF-`, unique). |
| Snapshots de prix | `cbctFeeAmount`, `cbctFeeCurrency` (supplément CBCT, figé quand le cas quitte le brouillon) · `studyFeeHt` (valeur de l'étude HT, figée à l'envoi, déduite plus tard du pack). |
| Cadeau de bienvenue | `welcomeGiftAppliedAt`, `welcomeGiftTreatmentFee`, `welcomeGiftCbctFee`, `welcomeGiftCurrency`, `welcomeGiftFirstCase`. |
| Suivi | `approvedTreatmentPlanId` (texte, sans clé étrangère) · `totalAligners` (taille de la série remise au patient) · `coverageStartedAt`, `coverageExpiresAt` (période de couverture, cas initial seulement) · `draftRemindersSent` (0 à 2), `lastDraftReminderAt`. |
| Relations | `Restrict` vers dentiste, patient et parent. Enfants supprimés avec la commande (`Cascade`) : `OrderToothInstruction`, `OrderFile`, `UploadSession`, `SupplementalOrderRequest`, `OrderAuditLog`, `ProductionNotice`, `ProductionAdminDigest`, `ProductionProgress`. Bloquent la purge (`Restrict`) : `TreatmentPlan`, `Quotation`, `Payment`, `Invoice`, `AlignerDelivery`, `ProductionEvent`, les enfants. |
| Unicité / index | `orderCode`, `treatmentFeeInvoiceNumber` uniques ; index sur `doctorId`, `patientId`, `status`, `orderType`, `parentOrderId`, `(status, createdAt, deletedAt)`, `(treatmentFeePaymentStatus, treatmentFeePaidAt)`, `(treatmentFeePaymentStatus, treatmentFeeDeclaredAt)`, `(doctorId, submittedAt)`, `(status, draftRemindersSent, updatedAt)`, etc. |
| Contraintes SQL seulement | `DentalOrder_order_type_parent_check` (cas initial ⇔ pas de parent) · `DentalOrder_fee_snapshot_check` (taux et HT remplis ensemble ou vides ensemble) · `DentalOrder_draft_reminders_sent_check` (0 à 2). |
| Écrit par | `orders/services/order.service.ts` (création, modification, envoi, statut forcé, archivage, purge) · `orders/services/treatment-fee.service.ts`, `treatment-fee-transfer.ts` (frais d'étude) · `orders/services/welcome-gift.service.ts` · `orders/coverage-window.ts` · `orders/supplemental/*` · `orders/draft-reminders/draft-reminder.repository.ts` (UPDATE SQL qui ne touche pas `updatedAt`) · `treatment-plans/services/treatment-plan.service.ts` (statut) · `quotations/services/quotation.service.ts`, `quotation-payment-plan.service.ts`, `quotations/quote-money.ts` (statut) · `payments/services/payments.service.ts`, `clictopay-payments.service.ts`, `transfer-transitions.ts` · `production/production-batch-projection.ts` (`finished`) · `aligner-deliveries/services/aligner-delivery.service.ts` (`totalAligners`) · `invoices/services/*` (numéro). |
| À savoir | Soft delete. Les écritures d'argent et de production verrouillent la ligne (`SELECT id FROM "DentalOrder" WHERE id = … FOR UPDATE`) pour éviter deux écritures en même temps. `Quotation.treatmentFees` n'a rien à voir avec les frais d'étude de cette table (voir Pièges). |

#### `OrderToothInstruction` — consigne sur une dent

| | |
|---|---|
| Rôle | Ce que le dentiste demande sur une dent (pas d'attachement, ne pas bouger, pas d'IPR, extraction) et le marqueur « attachement » posé par le planificateur. |
| Champs clés | `orderId` · `toothNumber` (numérotation FDI : 11 à 48) · `type` (`ToothInstructionType`) · `value` (texte, ex. mm) · `note` · `createdById` (`SetNull`). |
| Unicité / index | `(orderId, toothNumber, type)` unique. |
| Écrit par | `orders/services/order.service.ts`. |
| À savoir | Les consignes des demandes complémentaires ne sont **pas** ici mais dans `SupplementalToothSelection`. La valeur d'enum `precision_cut` est réservée : ne jamais l'écrire. |

#### `OrderFile` — fichier envoyé pour un cas

| | |
|---|---|
| Rôle | Une photo, une radio, un scan STL/PLY/OBJ, un ZIP, un PDF ou une vidéo d'un cas. |
| Champs clés | `orderId` · `category` (`OrderFileCategory`) · `originalName` (nom envoyé par le client, il sert aussi à relier le fichier à sa case d'upload : ne pas le modifier) · `fileName` · `relativePath` (chemin sous `uploads/`, jamais renvoyé tel quel par l'API) · `mimeType` · `size` (octets, Int) · `generatedName` (nom propre `Patient_categorie_NNN.ext`) · `orderIndex` · `width`, `height` · `processingStatus` · `variants` (JSON des versions réduites) · `mediaMetadata` (JSON) · `processedAt` · `deletedAt`. |
| Unicité / index | Index `orderId`, `category`, `deletedAt`, `processingStatus`. |
| Écrit par | `orders/services/order-files.service.ts`, `orders/services/order.service.ts`, `media/media-processing.service.ts`, `media/media-reconciliation.service.ts`, `orders/services/upload-cleanup.service.ts`. |
| À savoir | Soft delete : le fichier reste sur disque ; un balayage purge les fichiers dans la corbeille depuis 30 jours (`upload-cleanup.service.ts`). Pas de `updatedAt`. |

#### `UploadSession` — envoi d'un gros fichier par morceaux

| | |
|---|---|
| Rôle | Suit un upload découpé (fichiers de plus de 32 Mio, morceaux de 8 Mio, typiquement un ZIP CBCT) pour pouvoir reprendre après une coupure. |
| Champs clés | `orderId` · `uploaderId` · `category` · `originalName` · `totalBytes` (BigInt) · `chunkSize`, `totalChunks` · `receivedChunks` (liste des numéros reçus) · `status` (`UploadSessionStatus`). |
| Écrit par | `orders/services/chunked-upload.service.ts`, `orders/services/order.service.ts`. |
| À savoir | Table temporaire. Les morceaux sont dans `uploads/tmp/chunked/<id>/`. À la fin, le fichier devient un `OrderFile` et la session est effacée. Les sessions abandonnées (plus de 24 h) sont effacées par `upload-cleanup.service.ts`. |

#### `OrderAuditLog` — historique d'une commande

| | |
|---|---|
| Rôle | L'onglet « Historique » : qui a fait quoi sur le cas. |
| Champs clés | `orderId` · `actorId` (`SetNull`) + `actorName`, `actorRole` · `action` (clé stable, ex. `status_changed` ; la liste est dans `common/audit/order-audit-actions.ts`, les libellés sont côté frontend) · `changes` (JSON `{ champ: { from, to } }`) · `metadata` (JSON ; jamais un chemin de fichier) · `paymentId` (texte indexé, **sans** clé étrangère). |
| Unicité / index | `(orderId, createdAt desc)`, `actorId`, `(paymentId, createdAt desc)`. |
| Écrit par | `orders/services/order-audit.service.ts`, `common/audit/order-audit-entry.ts`, et les services qui y passent (commandes, frais d'étude, cadeau, devis, échéancier, demandes complémentaires, bascule HT). |
| À savoir | Append-only (pas de `updatedAt`). |

#### `AlignerDelivery` — aligneurs remis au patient par le cabinet

| | |
|---|---|
| Rôle | Journal « aligneurs 1 à 3 remis le 07/09, 4 à 7 le 20/09 ». Une ligne par remise. |
| Champs clés | `orderId` · `fromAligner`, `toAligner`, `quantity` (= to − from + 1, calculé par le serveur) · `deliveredAt` (type `DATE`, sans heure) · `createdById` (`SetNull`) + `createdByName`. |
| Unicité / index | `(orderId, fromAligner)` unique (filet de sécurité contre les doublons) ; index `(orderId, deliveredAt)`. |
| Écrit par | `aligner-deliveries/services/aligner-delivery.service.ts` (sous verrou de la commande). |
| À savoir | Append-only, pas de `updatedAt`. Les plages d'une commande ne se chevauchent jamais et restent ≤ `DentalOrder.totalAligners`. Différent de `QuoteStepBatch` (échéancier) et de `ProductionEvent` (labo → praticien). Bloque la purge de la commande. |

### D. Demandes complémentaires

#### `SupplementalOrderRequest` — les réponses d'une demande complémentaire

| | |
|---|---|
| Rôle | Une ligne par commande enfant : réponses typées du formulaire, couverture (incluse / payante / garantie), décision de l'admin, prix. |
| Champs clés | `orderId` (unique) · `createdById` + `createdByName`, `reviewedById` + `reviewedByName` · `idempotencyKey` · `coverageStatus`, `coverageReason` · `reviewStatus`, `reviewReason`, `reviewedAt`, `submittedAt` · `correctionNumber` (rang de la correction incluse dans le pack) · `chargeHt` (prix HT fixé par l'admin, Decimal), `chargeNote`, `chargeSetAt/ById/ByName` · réponses « aligneurs supplémentaires » (questions 1 à 13 : `reason`, `currentUpperAligner`, `clinicalObjective`, `apOptions`, `iprPolicy`, …) · « remplacement » (`replacementFromAligner`, `replacementToAligner`, `quantity`, `replacementReason`, `urgency`) · « gouttière de transfert » (`sourceTreatmentPlanId`, `sourceTreatmentPlanVersion`, `transferPurpose`, `transferNotes`) · « garantie » (`defectiveAligners` liste d'entiers, `warrantyDefectCategory`, `warrantyDiscoveredAt`, `warrantyLotReference`, `warrantyComments`, `convertedReplacementOrderId`). |
| Unicité / index | `orderId`, `convertedReplacementOrderId` uniques ; `(createdById, idempotencyKey)` unique ; index `(reviewStatus, submittedAt)`, `coverageStatus`. |
| Contraintes SQL seulement | `SupplementalOrderRequest_charge_check` : `chargeHt` vide, ou `coverageStatus = 'chargeable'` et `chargeHt > 0`. |
| Écrit par | `orders/supplemental/supplemental-order.service.ts`, `supplemental-order.repository.ts`, `supplemental-review.service.ts`, `supplemental-charge.service.ts`, `orders/services/order.service.ts`. |
| À savoir | Une seule demande ouverte par type et par cas. Détails : `docs/supplemental-orders-erd.md` et [Commandes](modules/10-commandes.md). |

#### `SupplementalToothSelection` — dent choisie dans une demande complémentaire

| | |
|---|---|
| Rôle | Une dent (FDI) et la raison (`purpose` : ne pas bouger, pas d'attachement, retirer l'attachement, pas d'IPR, découpe, gouttière de transfert). |
| Unicité | `(requestId, purpose, toothNumber)`. |
| Écrit par | `orders/supplemental/supplemental-order.repository.ts`. |
| À savoir | Pas de `createdAt`. Supprimée avec la demande (`Cascade`). |

#### `SupplementalToothContact` — contact entre deux dents voisines

| | |
|---|---|
| Rôle | IPR déjà faite ou espace résiduel à fermer, entre deux dents adjacentes, avec une quantité en mm. |
| Champs clés | `requestId` · `purpose` · `fromTooth` < `toTooth` · `amountMm` (Decimal(4,2)). |
| Unicité | `(requestId, purpose, fromTooth, toTooth)`. |
| Contraintes SQL seulement | `SupplementalToothContact_pair_check` (ordre des dents et quantité positive). |
| Écrit par | `orders/supplemental/supplemental-order.repository.ts`. |

### E. Plans de traitement

#### `TreatmentPlan` — une version du plan de traitement

| | |
|---|---|
| Rôle | Ce que le labo propose au dentiste pour un cas : lien du visualiseur 3D, tableaux, nombre d'aligneurs. Une nouvelle version est créée quand le dentiste refuse. |
| Champs clés | `orderId` · `version` (1, 2, 3… par commande) · `name` · `status` (`TreatmentPlanStatus`) · `resultViewUrl` (visualiseur 3D) · `filePath` · `movementTableImagePath/Name/MimeType/SizeBytes` (tableau des mouvements) · `dentalTreatmentTableImagePath/…` (tableau des soins dentaires) · `totalUpperAligners`, `totalLowerAligners` (obligatoires pour les arcades traitées quand le plan passe « prêt ») · `issuedUpperAligners`, `issuedLowerAligners` (écrits par l'éditeur, lus par aucun écran : À vérifier) · `createdById` + `createdByName` · `approvedAt`, `rejectedAt` · `publicToken` (unique), `publicExpiresAt` (lien public du plan pour le patient) · `deletedAt`. |
| Unicité / index | `(orderId, version)` unique ; `publicToken` unique ; index `status`, `deletedAt`. |
| Écrit par | `treatment-plans/services/treatment-plan.service.ts`. |
| À savoir | `Restrict` vers la commande : c'est le dossier clinique. La page publique est en cache Redis (`treatment-viewer:<token>`), le service vide le cache quand il le faut. |

#### `TreatmentPlanDocument` — PDF d'analyse d'une version

| | |
|---|---|
| Rôle | Analyse CBCT ou analyse céphalométrique (`kind`), une case par type. |
| Champs clés | `treatmentPlanId` · `kind` · `storagePath` (sous `uploads/`, jamais exposé) · `fileName`, `mimeType`, `sizeBytes` · `uploadedById` + `uploadedByName`. |
| Unicité / index | `(treatmentPlanId, kind)` unique ; index `storagePath`. |
| Écrit par | `treatment-plans/services/treatment-plan-document.service.ts`, `treatment-plan.service.ts` (copie vers la nouvelle version). |
| À savoir | Les copies d'une version à l'autre pointent vers le **même** fichier. Un fichier n'est effacé du disque que quand plus aucune ligne n'y fait référence (`treatment-plans/documents/plan-file-store.ts`). |

#### `TreatmentPlanIpr` — réduction inter-proximale (IPR)

| | |
|---|---|
| Rôle | Quantité d'émail retirée entre deux dents voisines, à une étape donnée. |
| Champs clés | `treatmentPlanId` · `fromTooth`, `toTooth` · `value` (texte, pour garder `"0.20"` tel quel) · `step` (étape d'aligneur, null = ancienne ligne sans étape) · `note` (anciennes lignes seulement). |
| Unicité / index | `(treatmentPlanId, fromTooth, toTooth, step)` unique. |
| Contraintes SQL seulement | Index unique partiel `TreatmentPlanIpr_contact_unstaged_key` (au plus une ligne sans étape par contact) ; `TreatmentPlanIpr_step_check` (`step` null ou ≥ 1). |
| Écrit par | `treatment-plans/services/treatment-plan-ipr.service.ts` (`replaceContact` remplace toutes les lignes d'un contact dans une transaction), `treatment-plan.service.ts` (copie). |

#### `TreatmentMessage` — message de la discussion du plan

| | |
|---|---|
| Rôle | Discussion dentiste ↔ labo sur une version du plan, plus les messages système (envoi, approbation, refus). |
| Champs clés | `treatmentPlanId` · `senderId` (`SetNull`) + `senderName`, `senderRole` · `message` · `type` (`TreatmentMessageType`) · `deletedAt`. |
| Écrit par | `treatment-plans/services/treatment-message.service.ts`, `treatment-plan.service.ts`. |

#### `TreatmentMessageAttachment` — pièce jointe d'un message

| | |
|---|---|
| Rôle | Fichier joint à un message (image, STL, ZIP, PDF, résultat du traitement…). |
| Champs clés | `messageId` · `uploadedById` (`SetNull`) · `fileName` · `filePath` (sous `uploads/`) · `mimeType`, `sizeBytes` · `category` · `width`, `height`, `processingStatus`, `variants`, `mediaMetadata` · `deletedAt`. |
| Écrit par | `treatment-plans/services/treatment-message.service.ts`, `media/media-processing.service.ts`, `media/media-reconciliation.service.ts`. |

### F. Devis, packs, fidélité

#### `Quotation` — le devis d'une commande

| | |
|---|---|
| Rôle | Un seul devis par commande. Il copie le pack choisi, les prix, la remise fidélité, la déduction de l'étude, et porte l'état du paiement. |
| Champs clés (anciens, Float) | `treatmentFees` (pour un devis avec pack : **le prix brut du pack HT**), `fabricationFees`, `deliveryFees`, `discountAmount`, `subTotalHt`, `tvaRate`, `tvaAmount`, `totalTtc` (nombres à virgule flottante). |
| Champs clés (Decimal) | `discountPercent` · `totalPrice` (total TTC que les échéances doivent couvrir) · `paidAmount` (ce qui est réglé, recalculé depuis les paiements réussis) · `remainingAmount` · `loyaltyDiscountPercent`, `loyaltyDiscountAmount`, `loyaltySourceYear`, `loyaltySourceQuarter` · `studyDeductionHt`. |
| Autres champs | `quotationNumber` (unique, `DEV-000001`, donné à la sortie du brouillon ou à la première génération du PDF) · `language` (`fr`, `en`, `ar`) · `status` · `pricesIncludeTax` (`false` = prix HT, TVA ajoutée ; `null` = ancien devis) · `currency` · `notes`, `adminMessage` · `companySnapshot`, `clinicSnapshot` (JSON figés pour le PDF) · `pdfFilePath` · `sentAt`, `approvedAt`, `rejectedAt`, `rejectionReason` · `createdById/Name`, `approvedById`, `rejectedById` · copie du pack (`packId`, `packName`, `archType`, `maxStepsPerArch`, `includedCorrections`, `treatmentValidityMonths`, `isUnlimitedSteps`, `isUnlimitedCorrections`, `isForOrthodontists`) · `paymentMode`, `paymentStatus`, `doctorApprovedAt` · `deletedAt`. |
| Unicité / index | `orderId`, `quotationNumber` uniques ; index `status`, `language`, `deletedAt`, `createdAt`, `packId`, `paymentStatus`. |
| Contraintes SQL seulement | `Quotation_loyaltySourceQuarter_check` (1 à 4) et `Quotation_loyaltySource_pair_check` (année et trimestre remplis ensemble). |
| Écrit par | `quotations/services/quotation.service.ts` (création, envoi, rappel, refus, suppression) · `quotation-payment-plan.service.ts` (`attachPack`, échéancier) · `quotation-pdf.service.ts` (numéro, chemin du PDF) · `payments/services/payments.service.ts` (`paidAmount`, `paymentStatus`) · `quotations/services/ht-switch-followup.service.ts`. |
| À savoir | « Annuler » un devis = **suppression réelle** de la ligne, permise seulement si aucun argent n'a bougé (`QuotationService.cancel`) ; les tentatives de paiement mortes sont détachées avant. Tout nouveau calcul de prix doit passer par `computeHtTotals` avec `studyDeductionHt`, sinon la déduction disparaît. |

#### `QuoteInstallment` — une échéance

| | |
|---|---|
| Rôle | Une ligne de l'échéancier (argent). |
| Champs clés | `quotationId` · `installmentNumber` · `amount` (Decimal, TTC ; la somme des échéances = `Quotation.totalPrice`) · `availableFrom` (à partir de quand le dentiste peut payer) · `dueDate` (indicatif) · `status` · `paidAt`. |
| Unicité / index | `(quotationId, installmentNumber)` unique ; index `status`. |
| Écrit par | `quotations/services/quotation-payment-plan.service.ts`, `quotation.service.ts` (modification du total), `payments/services/payments.service.ts` (`paid`), `ht-switch-followup.service.ts`. |
| À savoir | `overdue` n'est jamais enregistré : il est calculé à la lecture (`readInstallments`). |

#### `QuoteStepBatch` — une tranche d'étapes d'aligneurs

| | |
|---|---|
| Rôle | Le calendrier de livraison : les étapes `[fromStep, toStep]` débloquées quand l'échéance liée est payée. |
| Champs clés | `quotationId` · `installmentId` (unique : 1 tranche par échéance) · `batchNumber` · `fromStep`, `toStep` · `status` (`locked` → `unlocked` → `delivered`) · `unlockedAt`, `unlockedById/Name`, `unlockSource`, `unlockReason` · `deliveredAt`, `deliveredById` · `deliveredByProduction`. |
| Unicité / index | `installmentId` unique ; `(quotationId, batchNumber)` unique ; index `status`. |
| Écrit par | `production/batch-unlock.ts` (le **seul** endroit qui débloque) · `production/production-batch-projection.ts` (passe à `delivered` et revient en arrière) · `quotations/services/quotation-payment-plan.service.ts` (crée et réécrit l'échéancier). |
| À savoir | Les lignes sont effacées et recréées quand l'échéancier change : ne jamais garder un `id` de tranche ailleurs (la production travaille sur les numéros d'étape). Une tranche `locked` ne peut jamais être livrée. |

#### `Pack` — un forfait du catalogue

| | |
|---|---|
| Rôle | Offre commerciale (Express, Léger, Modéré, Intégral…). |
| Champs clés | `name`, `description` (repli en français) · `nameI18n`, `descriptionI18n`, `treatmentExpirationLabel`, `finishingIncludedLabel` (JSON `{ fr, en }`) · `maxStepsPerArch`, `includedCorrections`, `treatmentValidityMonths` (null quand illimité) · `isUnlimitedSteps`, `isUnlimitedCorrections` (les vrais drapeaux) · `isForOrthodontists` · `isActive` · `displayOrder` · `deletedAt`. |
| Écrit par | `packs/services/pack.service.ts` ; seed `prisma/seeds/packs.seed.ts`. |
| À savoir | Les devis copient le pack : modifier le catalogue ne change jamais un devis existant. |

#### `PackPrice` — prix d'un pack par type d'arcade

| | |
|---|---|
| Rôle | Prix HT d'un pack pour une arcade ou deux arcades (`archType`). |
| Champs clés | `packId` · `archType` · `price` (Decimal(12,3), HT) · `currency` · `isActive`. |
| Unicité | `(packId, archType, isActive)` unique : au plus **un** prix actif et **un** prix archivé par couple (pack, arcade). |
| Écrit par | `packs/services/pack.service.ts` (efface l'ancien prix archivé avant d'en archiver un nouveau). |

#### `LoyaltyTier` — palier de fidélité

| | |
|---|---|
| Rôle | « N commandes terminées dans un trimestre donnent X % sur les packs du trimestre suivant ». |
| Champs clés | `minTreatments` (nom historique : c'est le nombre de **commandes terminées**) · `discountPercent` (Decimal(5,2)) · `isActive`. |
| Écrit par | `loyalty/services/loyalty.service.ts` (`updateTiers`) ; seed `prisma/seeds/loyalty.seed.ts`. |

#### `LoyaltyQuarterResult` — résultat de fidélité d'un dentiste pour un trimestre

| | |
|---|---|
| Rôle | Le palier atteint par un dentiste sur un trimestre fini. |
| Champs clés | `doctorId` · `year`, `quarter` (1 à 4, trimestre UTC de `createdAt` des commandes) · `treatmentCount` (pour `completed_orders_v2` : commandes initiales terminées éligibles) · `excludedDiscountedOrderCount` · `calculationBasis` · `tierSnapshot` (JSON : l'échelle de paliers figée) · `legacyTreatmentCount`, `legacyDiscountPercent` · `tierMinTreatments` · `discountPercent` · `computedAt`. |
| Unicité / index | `(doctorId, year, quarter)` unique ; index `(year, quarter)`. |
| Écrit par | `loyalty/services/loyalty.service.ts` (`ensureQuarterClosed`, upsert). |
| À savoir | `Restrict` vers le dentiste. Le recalcul relit les commandes mais garde l'échelle de `tierSnapshot` : changer les paliers ne change pas une récompense déjà gagnée. |

### G. Paiements et factures

#### `Payment` — une tentative de paiement

| | |
|---|---|
| Rôle | Une ligne par tentative, quelle que soit la méthode (carte, virement, espèces, chèque). C'est le grand livre de l'argent reçu. |
| Montants | `amount` = **argent réellement payé** = dû (TTC) + `stampAmount` − `withholdingAmount` · `withholdingRate`, `withholdingAmount` (retenue à la source) · `stampAmount` (droit de timbre, ajouté à chaque paiement) · `currency` · `withholdingThreshold` (snapshot du seuil) · `tvaRate`, `chargeHt`, `cbctHt` (snapshot, seulement pour une tentative carte de frais d'étude). |
| Liens | `orderId` (`Restrict`) · `quotationId` (`Restrict`, facultatif) · `installmentId` (`SetNull`, facultatif). |
| État | `status` (`PaymentRecordStatus`) · `paymentMethod` · `purpose` (`installment` ou `treatment_fee`) · `provider` (`manual`, `mock`, `clictopay`). |
| ClicToPay | `merchantOrderNumber` (unique, notre référence) · `providerOrderId` (unique, référence ClicToPay) · `paymentUrl` · `attemptNumber` · `providerStatus`, `providerErrorCode`, `providerErrorMessage` · `lastProviderCheckAt`, `verificationCount` · `expiresAt`, `expiredAt`. |
| Virement | `proofUrl` (chemin privé du reçu) · `declaredAt` · `declarationKey` · `reviewOpenedAt/ById/ByName` · `cancelledAt/ById/ByName` · `rejectedAt/ById`, `rejectionReason`. |
| Autres | `invoiceNumber` (unique, `FAC-`, partagé avec la facture) · `transactionId` · `idempotencyKey` (unique, retours carte) · `notes` · `paidAt` · `confirmedAt/ById` · `initiatedById`. |
| Unicité / index | `merchantOrderNumber`, `providerOrderId`, `invoiceNumber`, `idempotencyKey` uniques ; `(initiatedById, declarationKey)` unique ; une dizaine d'index pour les listes (`(status, paidAt)`, `(paymentMethod, status, declaredAt desc)`, `(provider, status, lastProviderCheckAt)`…). |
| Contraintes SQL seulement | `Payment_fee_snapshot_check` · index uniques partiels `Payment_clictopay_live_installment_key` et `Payment_clictopay_live_treatment_fee_key` : une seule session ClicToPay vivante (`pending`/`unknown`) par échéance et par frais d'étude. |
| Écrit par | `payments/services/payments.service.ts` (dont `handleSuccess`, le seul passage vers `success`) · `payments/services/clictopay-payments.service.ts` · `payments/services/transfer-transitions.ts` · `invoices/services/invoice-auto.service.ts`, `invoice.service.ts`, `invoice-pdf.service.ts` (numéro) · `quotations/services/quotation.service.ts` (détache les tentatives mortes). |
| À savoir | Jamais supprimée. Les frais d'étude payés en espèces ou par virement n'ont **pas** de ligne `Payment` : ils sont sur `DentalOrder`. Les frais d'étude payés par carte ont une ligne `Payment` (`purpose = 'treatment_fee'`) **et** les colonnes de `DentalOrder`. |

#### `Invoice` — une facture

| | |
|---|---|
| Rôle | Facture automatique (une par paiement, une par frais d'étude) ou facture manuelle du bureau des factures. |
| Champs clés | `invoiceNumber` (unique ; même compteur `FAC-` que les paiements) · `status` · `orderId` (`Restrict`), `paymentId` (unique, `SetNull`), `patientId` (`Restrict`), `doctorId` (`SetNull`) · bloc client figé (`clientName`, `clientEmail`, `clientPhone`, `clientAddress`, `clientCity`, `clientCountry`, `clientTaxId`, `clientClinicName`, `clientIsPractitioner`, `clientRegistrationNumber`) · `issueDate`, `dueDate`, `currency` · `tvaRate` (Float) · `discountAmount`, `discountPercent` · `stampDuty` (snapshot) · `subTotalHt`, `tvaAmount`, `totalTtc` (timbre compris) · `pricesIncludeTax` · `paymentMethod`, `paymentReference` · `withholdingRate`, `withholdingAmount`, `netPayable` (= `totalTtc` − retenue) · `withholdingThreshold` · `quoteRemainingAfter` (« Reste à payer » figé) · `treatmentFeeOrderId` (unique, sans clé étrangère) · `emailedAt`, `emailedTo` · `notes`, `language` · `companySnapshot` · `createdById/Name` · `issuedAt`, `paidAt`, `deletedAt`. |
| Unicité / index | `invoiceNumber`, `paymentId`, `treatmentFeeOrderId` uniques ; index `(status, deletedAt, issueDate desc)`, `issueDate`, `orderId`, `patientId`, `doctorId`, `deletedAt`. |
| Écrit par | `invoices/services/invoice.service.ts` (bureau des factures) · `invoices/services/invoice-auto.service.ts` (factures automatiques) · `invoices/services/invoice-mail.service.ts` (`emailedAt`) · `payments/services/payments.service.ts`. |
| À savoir | Tous les montants sont calculés par le serveur. `paymentId` et `treatmentFeeOrderId` uniques = jamais deux factures pour le même paiement. Une facture émise ou payée n'est jamais purgée : on la passe en `cancelled` et elle garde son numéro. Seul un brouillon jamais émis peut être supprimé (`permanentDelete`). |

#### `InvoiceLine` — ligne d'une facture

| | |
|---|---|
| Rôle | Une ligne (description, quantité, prix). |
| Champs clés | `invoiceId` · `position` · `description` · `quantity` (Decimal) · `unitPrice` (HT) · `unitPriceTtc` (prix tapé quand la facture est en TTC) · `tvaRate` (Float, null = taux de la facture) · `lineHt`. |
| Écrit par | `invoices/services/invoice.service.ts`. |

#### `InvoiceAuditLog` — historique d'une facture

| | |
|---|---|
| Rôle | Qui a modifié une facture, et quoi. |
| Champs clés | `invoiceId` · `actorId` (`SetNull`) + `actorName` · `action` (`updated`, `status_changed`, `lines_changed`…) · `changes` (JSON). |
| Écrit par | `invoices/services/invoice.service.ts`, `invoice-mail.service.ts`, `payments/services/payments.service.ts`. |
| À savoir | Append-only. |

### H. Production labo

#### `ProductionEvent` — un acte du labo

| | |
|---|---|
| Rôle | Ce que le labo a fait pour un cas, acte par acte : modèles imprimés, aligneurs thermoformés, découpés, livrés au praticien. **Une ligne = une arcade** ; « les deux arcades » = deux lignes avec le même `declarationId`. |
| Champs clés | `orderId` · `declarationId` · `type` (`ProductionEventType`) · `arch` (`upper` / `lower`) · `stepFrom`, `stepTo` · `quantity` · `performedAt` (heure de Tunis saisie, stockée en UTC) · `createdAt` (heure serveur ; la fenêtre d'annulation de 24 h part d'ici) · `createdById` + `createdByName`, `createdByRole` · `deliveredTo`, `deliveredToName` (livraisons seulement) · `note` · `warnings` (codes d'écart confirmés, voir `production/production.contract.ts`) · `origin` (`declared` / `legacy_batch`) · `idempotencyKey` · `notifiedAt` · `cancelledAt`, `cancelledById/Name`, `cancelReason`. |
| Unicité / index | `(declarationId, arch)` unique ; `(createdById, idempotencyKey, arch)` unique ; index `(orderId, type, arch)`, `(performedAt, type)`, `(createdById, createdAt)`, `cancelledById`. |
| Contraintes SQL seulement | `ProductionEvent_steps_check` (étapes ≥ 0, `stepTo` ≥ `stepFrom`, quantité 1 à 500) · `ProductionEvent_recipient_check` (destinataire si et seulement si livraison) · `ProductionEvent_cancel_check` (annulation ⇔ motif) · `ProductionEvent_warnings_check`. |
| Écrit par | `production/production-events.service.ts` (déclarer, annuler) · `production/notifications/production-notice.store.ts` (`notifiedAt`) · script `scripts/import-production-history.ts` (lignes `legacy_batch`). |
| À savoir | Append-only : on n'efface jamais, on annule (colonnes d'annulation remplies une seule fois). Bloque la purge de la commande. |

#### `ProductionNotice` — avis au praticien (boîte d'envoi)

| | |
|---|---|
| Rôle | File d'envoi des avis « aligneurs livrés » et « correction », une ligne par déclaration et par canal (`in_app`, `email`). Écrite dans la **même** transaction que la livraison. |
| Champs clés | `orderId` · `declarationId` · `eventIds` (liste d'ids, sans clé étrangère) · `kind` · `channel` · `status` · `dedupeKey` (unique) · `skipReason` · `recipientAddress` (snapshot à l'envoi) · `attempts` (5 essais max, `NOTICE_MAX_ATTEMPTS`) · `lastError` · `notBefore` (délai de grâce, 10 min par défaut, variable `PRODUCTION_NOTICE_DELAY_MINUTES`) · `sentAt`. |
| Contraintes SQL seulement | `ProductionNotice_attempts_check`, `ProductionNotice_eventIds_check` (jamais vide). |
| Écrit par | `production/production-outbox.ts` (création) · `production/notifications/production-notice.store.ts` (prise en charge, envoyé, échec) · `production/reports/production-notices.service.ts` (suppression par un admin). |

#### `ProductionAdminDigest` — mail groupé aux admins (boîte d'envoi)

| | |
|---|---|
| Rôle | Un mail aux admins qui résume les actes d'un technicien sur un cas, une ligne par cas et par fenêtre de temps. |
| Champs clés | `orderId` · `eventIds` · `status` · `sentToIds` (admins déjà servis, pour ne pas renvoyer) · `skipReason`, `attempts`, `lastError` · `notBefore`, `sentAt`. |
| Contraintes SQL seulement | Index unique partiel `ProductionAdminDigest_open_order_key` (une seule ligne `pending` par commande) · trois CHECK (`attempts`, `eventIds`, `sentToIds`). |
| Écrit par | `production/notifications/admin-digest.store.ts`. |

#### `ProductionProgress` — avancement de production (projection)

| | |
|---|---|
| Rôle | Une ligne par commande : nombre d'étapes distinctes faites, par acte et par arcade, pour les écrans de liste. |
| Champs clés | `orderId` (clé primaire) · `printedUpper/Lower`, `thermoformedUpper/Lower`, `cutUpper/Lower`, `deliveredUpper/Lower` · `firstActionAt`, `lastActionAt`. |
| Contraintes SQL seulement | `ProductionProgress_counters_check` (jamais négatif). |
| Écrit par | `production/production-state.ts` (recalcul complet à chaque déclaration ou annulation, jamais un `+1`) · `production/production-progress-rebuild.ts` (script `npm run production:rebuild-progress`). |

### I. Notifications et support

#### `Notification` — notification dans l'application (cloche)

| | |
|---|---|
| Rôle | Une ligne par destinataire et par événement. Pour les admins : une ligne par admin. |
| Champs clés | `recipientId` · `type` (`NotificationType`) · `title`, `message` · `link` (chemin seul, jamais une URL complète) · `metadata` (JSON, jamais une source de vérité) · `readAt` · `subjectKey` (construit seulement par `notifications/notification-subject.ts`, ex. `installment:<paymentId>`). |
| Index | `(recipientId, readAt)`, `(recipientId, createdAt)`, `(recipientId, subjectKey, readAt)`, `subjectKey`. |
| Écrit par | `notifications/services/notifications.service.ts` (appelé par les listeners de `notifications/listeners/`). |
| À savoir | Pas de statut d'envoi ici. Les e-mails ordinaires ne laissent aucune trace en base ; seuls les avis de production (`ProductionNotice`, `ProductionAdminDigest`) gardent un statut d'envoi. |

#### `SupportConversation` — fil de support dentiste ↔ admin

| | |
|---|---|
| Rôle | Un fil de discussion ouvert par un dentiste. |
| Champs clés | `doctorId` · `subject` · `status`, `priority` · `assignedAdminId` (`SetNull`) · `unreadByAdmin`, `unreadByDoctor` (compteurs pour le badge) · `lastMessageAt`, `lastMessagePreview` · `resolvedAt`, `closedAt` · `deletedAt`, `deletedById`. |
| Écrit par | `support/services/support.service.ts`. |
| À savoir | Un fil archivé par un admin depuis plus de 30 jours est purgé (`purgeExpiredDeletedConversations`). |

#### `SupportMessage` — message de support

| | |
|---|---|
| Rôle | Un message (texte et/ou **une** pièce jointe). |
| Champs clés | `conversationId` · `senderId` (`SetNull`) + `senderName`, `senderRole` · `body` · `attachmentRelativePath` (sous `uploads/support/<idConversation>/`), `attachmentMime`, `attachmentName`, `attachmentSize`, `attachmentVariants` · `readAt` · `deletedAt`. |
| Écrit par | `support/services/support.service.ts`. |

### J. Contenu du site

#### `SliderMedia` — slide du tableau de bord dentiste

| | |
|---|---|
| Rôle | Image ou vidéo du carrousel, versions ordinateur et téléphone. |
| Champs clés | `title` · `mediaType` · `sourceType` (`upload` ou `external`) · `desktopUrl`, `mobileUrl` · `desktopVariants`, `mobileVariants` · `deviceTargets` (liste `desktop` / `mobile`) · `status` · `displayOrder` · `linkUrl` · `createdById` · `deletedAt`. |
| Écrit par | `slider-media/services/slider-media.service.ts`. |
| À savoir | Les slides actives sont en cache Redis par appareil. |

#### `BlogImage` — image de la médiathèque du blog

| | |
|---|---|
| Rôle | Image partagée par les articles (couverture, blocs). |
| Champs clés | `originalName`, `generatedName` · `url` (toujours relative, `/uploads/blog/<uuid>.ext`) · `alt` · `mimeType`, `sizeBytes`, `width`, `height` · `processingStatus`, `variants`, `mediaMetadata`, `processedAt` · `createdById` · `deletedAt`. |
| Écrit par | `blog/services/blog.service.ts`, `media/media-processing.service.ts`, `media/media-reconciliation.service.ts`. |

#### `Blog` — article de blog

| | |
|---|---|
| Rôle | Article du blog public (patients ou praticiens). |
| Champs clés | `title`, `excerpt`, `coverImageAlt`, `seoTitle`, `seoDescription`, `seoKeywords`, `readingTime` (JSON par langue `{ en, fr }`) · `slug` (unique) · `content` (JSON : blocs par langue) · `audience` · `views` · `coverImageId` (`SetNull`) · `category` · `authorId` (`SetNull`) + `authorName` · `status` · `publishedAt` (rempli une seule fois) · `deletedAt`. |
| Écrit par | `blog/services/blog.service.ts`. |
| À savoir | Une des deux seules tables avec une vraie suppression définitive (après la corbeille). La purge d'un article ne touche pas `BlogImage`. |

#### `CommunitySubmission` — témoignage envoyé depuis le site

| | |
|---|---|
| Rôle | Histoire d'un patient (texte, photo ou vidéo), relue par un admin avant publication. |
| Champs clés | `format`, `status` · `firstName`, `lastNameInitial`, `phone`, `email`, `city` · `role`, `childName`, `childAge`, `treatmentStatus` · `why`, `journey`, `satisfied`, `message` · `consent`, `contactConsent` · `reviewNote`, `reviewedAt`, `reviewedById` · `publishedAt` · `deletedAt`. |
| Écrit par | `community/services/community-submission.service.ts`. |
| À savoir | Données personnelles (dont un enfant) : la suppression définitive existe pour répondre à une demande d'effacement, elle enlève aussi les médias. Voir Pièges pour `contactConsent`. |

#### `CommunitySubmissionMedia` — média d'un témoignage

| | |
|---|---|
| Rôle | Photo ou vidéo jointe. |
| Champs clés | `submissionId` · `relativePath` · `originalName`, `mimeType`, `sizeBytes`, `width`, `height`, `durationSeconds`. |
| Écrit par | `community/services/community-submission.service.ts`. |

### K. Réglages et journaux techniques

#### `CompanyBillingSettings` — réglages de l'entreprise (une ligne active)

| | |
|---|---|
| Rôle | Identité légale, banque, prix par défaut, fiscalité, interrupteurs, compteurs de numéros. Une seule ligne avec `isActive = true`. |
| Identité | `companyName`, `companyLogoPath`, `companyAddress`, `companyCity`, `companyCountry`, `companyPhone`, `companyEmail`, `taxRegistrationNumber`, `tradeName`, `legalForm`, `registreDeCommerce`, `hostingProvider`, `hostingProviderUrl`, `websiteDomain` · `legalTextTranslations`, `footerTextTranslations`, `bankDetails` (JSON). |
| Fiscalité | `defaultTvaRate` (Float, en %, défaut 19) · `defaultCurrency` (défaut `TND`) · `stampDuty` (timbre, défaut 1) · `withholdingEnabled` (défaut off), `withholdingRate`, `withholdingThreshold`. |
| Prix (HT) | `defaultTreatmentFee` (frais d'étude) · `cbctSupplementEnabled`, `cbctSupplementFee` · `refinementTwoArchesFee`, `refinementSingleArchFee`, `replacementAlignerFee`, `retainersFee`, `transferTemplateFee`. |
| Interrupteurs | `loyaltyEnabled`, `welcomeGiftEnabled`, `draftReminderEnabled`, `inactivityRuleEnabled`, `inactivityMonths`, `inactivityRuleEnabledAt`. |
| Compteurs | `devisPrefix` / `devisNextNumber` (`DEV-`) · `invoicePrefix` / `invoiceNextNumber` (`FAC-`, factures et reçus) · `treatmentFeeInvoicePrefix` / `treatmentFeeInvoiceNextNumber` (`TF-`, ancien). |
| Écrit par | `quotations/services/company-billing-settings.service.ts` (les compteurs sont augmentés dans des transactions par les services qui donnent les numéros). |
| À savoir | Modifier un prix ici ne change que les **nouveaux** cas et devis (snapshots partout). |

#### `BillingSettingsAuditLog` — historique des réglages fiscaux

| | |
|---|---|
| Rôle | Une ligne par champ modifié parmi les réglages surveillés (retenue, timbre, TVA, règle d'inactivité, rappels de brouillon…). |
| Champs clés | `actorId` (`SetNull`) + `actorName` · `field` · `before`, `after` (JSON). |
| Écrit par | `quotations/services/billing-settings-audit.ts` ; aussi certaines migrations (ex. ligne `draftReminderEnabled`, ligne `priceBasis`). |
| À savoir | Append-only. La ligne `field = 'priceBasis'` (créée par la migration `20261204000000_ht_pricing`) **date le passage aux prix HT** : `readHtPricingSince` (`payments/services/payment-rules.ts`) la lit pour savoir si un ancien frais était TTC. Ne jamais la supprimer. |

#### `MarketingSettings` — balises marketing du site public

| | |
|---|---|
| Rôle | Les identifiants des balises (Google, Meta, TikTok…) chargées par le site vitrine. Une seule ligne. |
| Champs clés | `integrations` (JSON `{ fournisseur: { id, enabled } }`, vérifié contre `marketing/marketing-providers.ts` à l'écriture et à la lecture) · `consentRequired` · `updatedById` (texte, sans clé étrangère). |
| Écrit par | `marketing/marketing-settings.service.ts`. |

#### `DataMigrationRun` — trace des tâches de données uniques

| | |
|---|---|
| Rôle | Une ligne par tâche ponctuelle lancée par l'application après une mise en production (quand une migration SQL ne suffit pas). |
| Champs clés | `key` (clé primaire texte, ex. `ht_switch_followup_2026_12`) · `startedAt`, `finishedAt` · `report` (JSON). |
| Écrit par | `quotations/services/ht-switch-followup.service.ts` (`INSERT … ON CONFLICT DO NOTHING RETURNING` : une seule instance gagne). |
| À savoir | Pas de getter dans `PrismaService` : on y accède par le client de transaction (`tx.dataMigrationRun`). |

## Les statuts et enums

Il y a 72 enums. Voici ceux qui pilotent le comportement. Le frontend a ses copies dans `oralign-frontend/src/lib/types/` (`enums.ts`, `quotation.ts`, `billing.ts`, `invoice.ts`, `notifications.ts`, `production.ts`…) : elles doivent rester identiques.

### `UserRole`

| Valeur | Sens |
|---|---|
| `dentist` | Praticien : patients, cas, plans, devis, paiements. |
| `admin` | Labo / administration. |
| `super_admin` | Admin au-dessus des admins (hiérarchie vérifiée sur les routes `users`). |
| `designer` | Planificateur assignable à une commande (`assignedDesignerId`). |
| `technician` | Atelier : déclare les actes de production, rien d'autre. Jamais dans `ADMIN_ROLES`. |

`ADMIN_ROLES` = `admin` + `super_admin` (`oralign-backend/src/common/access/caller.ts`). `VerificationStatus` : `pending` → `approved` ou `rejected` (décision d'un admin).

### `OrderStatus` (statut d'une commande)

Il n'y a **pas** de machine d'état stricte : un admin peut forcer n'importe quel statut (`overrideStatus` dans `orders/services/order.service.ts`). Seule exception : une commande enfant dont le prix est payé, en attente ou en cours de paiement carte ne peut pas revenir à `draft`, `submitted` ou `rejected` (409 `SUPPLEMENTAL_CHARGE_LOCKED`). Le tableau dit qui pose chaque valeur **automatiquement**.

| Valeur | Sens | Posée automatiquement par |
|---|---|---|
| `draft` | Brouillon | Création (`order.service.ts`) |
| `submitted` | Envoyée par le dentiste | `order.service.ts` (envoi) ; `supplemental/supplemental-order.service.ts` (enfant) |
| `under_review` | En étude | Personne (forçage admin seulement) |
| `treatment_planning` | Plan en préparation | `treatment-plan.service.ts` (premier plan, nouvelle version après refus) |
| `treatment_plan_ready` | Plan envoyé au dentiste | `treatment-plan.service.ts` (envoi du plan) |
| `revision_requested` | Le dentiste a refusé le plan | `treatment-plan.service.ts` |
| `treatment_approved` | Plan validé | `treatment-plan.service.ts` ; `quotations/quote-money.ts` `resetOrderBeforeQuote` (devis rappelé ou supprimé) |
| `quotation_sent` | Devis envoyé | `quotation.service.ts` (`send`) |
| `payment_plan_selected` | Devis accepté, échéancier choisi | `quotation-payment-plan.service.ts` |
| `payment_pending` | Accepté, argent pas encore reçu | `quotation.service.ts` (`approveOnFirstPayment`) ; `payments/services/transfer-transitions.ts` |
| `payment_review` | Virement déclaré, à vérifier | `payments.service.ts` ; `transfer-transitions.ts` |
| `paid` | Ancienne valeur « payé, pas commencé » | Personne (anciennes lignes, forçage) |
| `fabrication` | En fabrication | `quote-money.ts` `advanceOrderWhenPaid` (devis payé en entier) ; `quotation.service.ts` (approbation explicite) ; `treatment-plan.service.ts` et `supplemental/supplemental-charge.rules.ts` (enfant déjà payé) |
| `ready_to_ship`, `shipped` | Prêt / expédié | Personne (forçage admin) |
| `finished` | Terminé | `production/production-batch-projection.ts` (toutes les tranches livrées) ; `quotation-payment-plan.service.ts` (ancien « Marquer livré », rattrapage au démarrage) |
| `canceled` | Annulée | `quotation.service.ts` (devis refusé par le dentiste) |
| `in_review`, `approved`, `rejected`, `cancelled` | Anciennes valeurs | Gardées pour les vieilles lignes. `rejected` et `cancelled` comptent comme fermées. |

Groupes utiles dans le code : `orders/order-status-groups.ts` (`CLOSED_ORDER_STATUSES` = `finished`, `canceled`, `cancelled`, `rejected`), `quotations/quote-money.ts` (`QUOTE_PHASE_ORDER_STATUSES` = `quotation_sent` … `paid`), `production/production.constants.ts` (`PRODUCTION_STATUSES` = `paid`, `fabrication`, `ready_to_ship`, `shipped`).

`OrderType` : `initial` (cas), `additional_aligners`, `replacement`, `transfer_template`, `warranty` (enfants).

### Plans : `TreatmentPlanStatus`

`pending` (en préparation) → `ready` (envoyé) → `approved` ou `rejected`. Après un refus, une **nouvelle version** repart en `pending` (`treatment-plan.service.ts`). `TreatmentMessageType` : `message`, `system`, `approval`, `rejection`, `file`, `treatment_result`.

### Devis : `QuotationStatus` et `QuotationPaymentStatus`

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> sent : send (admin)
    sent --> approved : approve ou 1er paiement
    sent --> rejected : refus du dentiste
    sent --> draft : recall (aucun argent reçu)
    approved --> draft : recall (aucun argent reçu)
    draft --> [*] : cancel = suppression de la ligne
    sent --> [*] : cancel = suppression de la ligne
```

- Fichier : `quotations/services/quotation.service.ts` (`send`, `transitionSentToApproved`, `approveOnFirstPayment`, `reject`, `recall`, `cancel`) et `quotation-payment-plan.service.ts` (approbation avec échéancier).
- La valeur `canceled` existe mais le code actuel ne l'écrit pas : annuler un devis supprime la ligne.
- `QuotationPaymentStatus` : `pending` → `partially_paid` → `paid` (recalculé par `payments.service.ts`). `failed` et `cancelled` ne sont pas écrits par le code actuel (À vérifier).
- `PaymentMode` : `full_payment`, `installments`. `ArchType` : `single_arch`, `two_arches`. `DevisLanguage` : `fr`, `en`, `ar`.

### Échéances et tranches

| Enum | Valeurs et passages |
|---|---|
| `InstallmentStatus` | `pending` → `paid` (`payments.service.ts`) ou `cancelled` (total du devis baissé, `quotation.service.ts`). `overdue` est calculé à la lecture, jamais stocké. |
| `BatchStatus` | `locked` → `unlocked` (`production/batch-unlock.ts`) → `delivered` (`production/production-batch-projection.ts`). Retour `delivered` → `unlocked` seulement si `deliveredByProduction = true` (annulation d'une livraison labo). |
| `BatchUnlockSource` | `payment` (échéance payée), `installment_cancelled` (échéance annulée à 0), `manual` (admin, avec motif). |

### Paiements : `PaymentRecordStatus`

| Méthode | Parcours |
|---|---|
| Carte (ClicToPay) | `pending` → `success`, `failed` ou `expired`. `unknown` = la banque n'a pas répondu : la réconciliation (`clictopay-reconciliation.service.ts`) repasse plus tard. |
| Virement | `awaiting_confirmation` → `success` (admin confirme) ou `rejected` (admin refuse, motif obligatoire) ou `cancelled` (le dentiste retire, ou une nouvelle déclaration remplace l'ancienne). |
| Espèces, chèque | Enregistré par un admin, directement `success`. |

Groupes (`payments/services/payment-rules.ts`) : reçu = `success` ; en cours = `pending`, `unknown`, `awaiting_confirmation` ; mort = `failed`, `rejected`, `cancelled`, `expired`. Les 5 états d'un virement affichés à l'écran (`awaiting_receipt`, `receipt_sent`, `to_verify`, `paid`, `refused`) ne sont **pas** stockés : ils sont calculés par `payments/services/transfer-state.ts` à partir de `status` + `reviewOpenedAt`. `PaymentMethod` : `card`, `bank_transfer`, `cash`, `cheque`. `PaymentProvider` : `manual`, `mock` (passerelle de test), `clictopay`. `PaymentPurpose` : `installment`, `treatment_fee`.

### Factures : `InvoiceStatus`

`draft` (modifiable) → `issued` (envoyée, `issuedAt` rempli) → `paid` (`paidAt` rempli tant que le statut reste `paid`) ; `cancelled` = annulée, garde son numéro. Règles dans `invoices/services/invoice.service.ts`.

### Production

| Enum | Valeurs |
|---|---|
| `ProductionEventType` | `model_printed`, `aligner_thermoformed`, `aligner_cut`, `aligner_delivered` (livraison labo → praticien). |
| `ProductionArch` | `upper`, `lower`. |
| `DeliveryRecipient` | `practitioner`, `courier`, `patient`. |
| `ProductionEventOrigin` | `declared` (saisi), `legacy_batch` (importé au démarrage du module, n'envoie jamais d'avis). |
| `ProductionNoticeKind` / `Channel` | `delivered`, `correction` / `in_app`, `email`. |
| `ProductionNoticeStatus` | `pending` → `sending` → `sent`, `failed` (nouvel essai jusqu'à 5) ou `skipped` (`skipReason`). Une ligne bloquée en `sending` plus de 10 min repasse `failed` avec `lastError = 'interrupted'`. |

### Notifications : `NotificationType`

| Pour qui | Valeurs |
|---|---|
| Admins | `user_registered`, `order_created`, `order_submitted`, `payment_received`, `payment_declared`, `cash_payment_recorded`, `treatment_fee_declared`, `treatment_fee_paid`, `doctor_deactivated_inactivity`, `production_act_declared`, `production_act_cancelled` |
| Dentistes | `order_status_changed`, `treatment_plan_ready`, `treatment_plan_updated`, `quotation_sent`, `quotation_canceled`, `quotation_recalled`, `quotation_repriced`, `payment_confirmed`, `payment_rejected`, `treatment_fee_confirmed`, `treatment_fee_rejected`, `batch_unlocked`, `batch_delivered`, `installment_overdue`, `production_delivered`, `production_delivery_cancelled`, `account_inactivity_warning`, `account_deactivated`, `account_reactivated`, `order_draft_reminder`, `supplemental_charge_set` |
| Général | `system_message` |

### Autres enums qui comptent

| Enum | Valeurs et sens |
|---|---|
| `AccountActivityEventKind` | `warning_30d`, `warning_7d`, `deactivated` (balayage automatique) ; `reactivated`, `blocked`, `unblocked` (admin). |
| `SupplementalReviewStatus` | `draft` → `pending` (envoi) → `approved` ou `rejected` (admin, `supplemental-review.service.ts`). |
| `SupplementalCoverageStatus` | `review_required` (à décider), `included` (dans le pack), `chargeable` (payant), `warranty_approved`, `warranty_rejected`. |
| `AppointmentStatus` | `pending` → `accepted` ou `declined` (lien du mail). `cancelled` et `expired` existent mais ne sont écrits par aucun code actuel (À vérifier). |
| `SupportConversationStatus` | `open`, `pending`, `resolved` (une réponse du dentiste rouvre en `open`), `closed` (plus de messages). `SupportPriority` : `low`, `normal`, `high`, `urgent`. |
| `BlogStatus` / `BlogAudience` | `draft`, `published`, `archived` / `patient`, `practitioner`. |
| `CommunitySubmissionStatus` | `pending` → `approved` (publié) ou `rejected`. |
| `SliderMediaStatus` | `active`, `inactive`. |
| `MediaProcessingStatus` | `pending` → `processing` → `completed` ou `failed` ; null = pas de traitement (servir l'original). |
| `UploadSessionStatus` | `active` → `assembling` → `completed` ou `failed`. |
| `ToothInstructionType` | Dentiste : `no_attachments`, `do_not_move`, `no_ipr`, `extract`. Planificateur : `attachment`, `ipr_value`. `precision_cut` : réservé, ne jamais écrire. |
| `OrderFileCategory` | Photos (`right_photo`, `front_photo`, `left_photo`, `upper_photo`, `lower_photo`), `orthopantomography`, `stl`, `ply`, `obj`, `zip`, `pdf`, `image`, `video`, `other`. |
| `LoyaltyCalculationBasis` | `approved_quotes_v1` (ancien calcul), `completed_orders_v2` (calcul actuel). |

Les autres enums décrivent des réponses de formulaire et n'ont pas de passage d'état : `Gender`, `DayOfWeek`, `PatientStage`, `ArchTreatment`, `TreatmentAttachmentCategory`, `TreatmentPlanDocumentKind`, les autres enums `Supplemental*` (réponses et choix du formulaire complémentaire), `ReplacementReason`, `TransferTemplatePurpose`, `WarrantyDefectCategory`, `SliderMediaType`, `SliderMediaSourceType`, `SliderMediaDeviceTarget`, `CommunitySubmissionFormat`, `CommunitySubmissionRole`, `CommunitySubmissionTreatmentStatus`.

## Conventions

| Sujet | Règle | Où le voir |
|---|---|---|
| Noms | Modèle en PascalCase au singulier = nom de table ; champ en camelCase = nom de colonne. En SQL, **toujours** entre guillemets doubles : `"DentalOrder"."orderCode"`. Valeurs d'enum en minuscules (`snake_case`). Noms générés par Prisma : `Table_colonne_idx` (index), `Table_colonne_key` (unique), `Table_colonne_fkey` (clé étrangère). CHECK écrits à la main : `Table_sujet_check`. | `schema.prisma`, migrations |
| Identifiants | `String @id @default(uuid())` : UUID en texte, **généré par Prisma**, pas par PostgreSQL (la colonne SQL n'a pas de valeur par défaut). Un `INSERT` SQL écrit à la main doit fournir l'id : `gen_random_uuid()::text`. Exceptions : `ProductionProgress` (clé = `orderId`), `DataMigrationRun` (clé = `key`). | migration `20261202000001_draft_reminders` |
| `createdAt` / `updatedAt` | `createdAt @default(now())` (défaut SQL). `updatedAt @updatedAt` est rempli **par Prisma**, la colonne SQL n'a pas de défaut : un `UPDATE` ou `INSERT` SQL écrit à la main doit le gérer lui-même. Les journaux append-only n'ont pas de `updatedAt`. | `production/notifications/production-notice.store.ts` |
| Dates | `DateTime` = `TIMESTAMP(3)` **sans fuseau**, valeur en **UTC**. `AlignerDelivery.deliveredAt` est un `DATE`. `SupplementalOrderRequest.warrantyDiscoveredAt` est un jour stocké à 00:00 UTC. | migrations |
| Jours ouvrés de Tunis | Les filtres « aujourd'hui », « ce mois », recettes du jour, etc. coupent les journées à minuit **heure de Tunis** (`Africa/Tunis`), quel que soit le fuseau du serveur. Toujours passer par `businessDayRange`, `businessToday`, `businessInstant` de `oralign-backend/src/common/time/business-day.ts`. Exception : les trimestres de fidélité sont en UTC. | `common/time/business-day.ts`, `loyalty/loyalty.types.ts` |
| Argent | `Decimal(12,3)` (3 décimales = millimes de dinar) pour tout montant récent ; `Decimal(5,2)` pour un pourcentage ; `Decimal(6,3)` pour un taux de TVA figé. Restent en `Float` (ancien) : les montants historiques de `Quotation` (`treatmentFees`, `totalTtc`…), `CompanyBillingSettings.defaultTvaRate`, `Invoice.tvaRate`, `InvoiceLine.tvaRate`. Tout calcul passe par `oralign-backend/src/common/billing/tax-split.ts` (arrondi au millime supérieur à partir de 0,5) ; le frontend a un miroir dans `oralign-frontend/src/lib/billing/tax-split.ts`. Prix maximum : `MAX_PRICE_HT` (`common/billing/money-limits.ts`). | `tax-split.ts` |
| Devise | Colonne texte `currency`, défaut `"TND"`. Une seule devise de facturation : `CompanyBillingSettings.defaultCurrency`. | |
| HT, TVA, timbre, retenue | Depuis le 2026-12-04, **les prix du catalogue et des réglages sont HT**. TVA ajoutée composant par composant (`addTax`). Le timbre (`stampDuty`) est **ajouté** à chaque paiement (chaque paiement a sa facture). La retenue à la source se calcule sur le TTC sans timbre et vient en moins de ce que paie le praticien. Donc : `Payment.amount` = dû TTC + timbre − retenue ; ce que le paiement règle = `amount + withholdingAmount − stampAmount`. | commentaires de `Payment` et `CompanyBillingSettings` |
| Snapshots | Un prix, un taux, une adresse ou un nom est **recopié** au moment de l'action et ne bouge plus : pack et remises sur `Quotation`, `cbctFeeAmount`/`studyFeeHt`/cadeau sur `DentalOrder`, bloc client et timbre sur `Invoice`, `companySnapshot`, `tierSnapshot`, noms d'acteurs (`createdByName`…). | |
| Suppression | Archivage (`deletedAt`) pour 17 tables : `User`, `Patient`, `DentalOrder`, `OrderFile`, `TreatmentPlan`, `TreatmentMessage`, `TreatmentMessageAttachment`, `DentistProfile`, `Quotation`, `Pack`, `SupportConversation`, `SupportMessage`, `SliderMedia`, `BlogImage`, `Blog`, `CommunitySubmission`, `Invoice`. Toute lecture filtre `deletedAt: null`. Suppression définitive : seulement après archivage, par un admin, et refusée (409 `DELETION_BLOCKED`) s'il reste des dépendances. Règles complètes : `DELETION-POLICY.md` à la racine du dépôt. | `common/deletion/deletion-blocked.ts` |
| Clés étrangères | Propriétaire → enfant possédé : `Cascade`. Historique clinique ou financier : `Restrict`. Lien vers la personne qui a agi (« acteur ») : facultatif, `SetNull`, et nom recopié via `lookupActorName` (`common/access/actor-snapshot.ts`). | `DELETION-POLICY.md` |
| JSON | Colonnes `Json` (= `JSONB`) pour : textes par langue (`Pack.nameI18n`, `Blog.*`, `CompanyBillingSettings.legalTextTranslations`…), snapshots (`companySnapshot`, `clinicSnapshot`, `tierSnapshot`), journaux (`changes`, `metadata`, `before`, `after`), variantes d'images (`variants`). Le contenu est validé par le code, pas par la base. | |
| Listes | Tableaux PostgreSQL pour : `Patient.clinicalConditions`, `DentalOrder.materials`, `SupplementalOrderRequest.apOptions` et `defectiveAligners`, `UploadSession.receivedChunks`, `ProductionEvent.warnings`, `ProductionNotice.eventIds`, `ProductionAdminDigest.eventIds`/`sentToIds`, `SliderMedia.deviceTargets`. Un tableau ne peut pas porter de clé étrangère. | |
| Unicité et NULL | En PostgreSQL, deux `NULL` ne sont jamais égaux : une contrainte unique laisse passer plusieurs lignes avec `NULL`. Le code s'appuie dessus (`User.phone`, `(initiatedById, declarationKey)`, `(createdById, idempotencyKey, arch)`). | |
| Verrous | Les écritures d'argent et de production prennent un verrou de ligne : `SELECT … FOR UPDATE` sur `"QuoteInstallment"` puis `"DentalOrder"` (ordre défini dans `payments/services/transfer-transitions.ts`). Les files d'envoi utilisent `FOR UPDATE SKIP LOCKED`. | |
| Numéros de documents | `DEV-` (devis), `FAC-` (factures et reçus, une seule suite sans trou), `TF-` (ancien reçu de frais d'étude). Compteurs dans `CompanyBillingSettings`, augmentés dans une transaction. Contrôle d'un numéro saisi à la main : `common/billing/invoice-number.ts`. | |

## Faire évoluer le schéma : migrations

> **B tounsi :** Rod belek : migration elli t3addet (3andek wala fil prod) ma tbadalhech w ma tbadalch esmha, a3mel migration jdida. W 3al Windows, l'antivirus yfasakh Prisma : khadmou dima fi conteneur Docker.

### Comment les migrations sont appliquées ici

| Où | Ce qui se passe | Fichier |
|---|---|---|
| Démarrage du conteneur backend (local et production) | Le conteneur lance `node ./scripts/migrate.mjs && node dist/src/main`. `migrate.mjs` (1) si la base a des tables mais pas de table `_prisma_migrations` (ancienne base faite avec `db push`), marque comme appliquées toutes les migrations avant `20260920000000_clictopay_payment_status_unknown` ; (2) répare un échec connu de `20260920000001_clictopay_hosted_payments` ; (3) lance `prisma migrate deploy`. | `oralign-backend/Dockerfile`, `oralign-backend/scripts/migrate.mjs`, `docker-compose.production.yml` |
| Déploiement en production | `scripts/deploy.sh` lance d'abord `prisma migrate deploy` dans un conteneur jetable (`docker compose … run --rm --no-deps backend node node_modules/.bin/prisma migrate deploy`), **avant** de redémarrer les services : une migration cassée arrête le déploiement sans couper l'application. | `scripts/deploy.sh` |
| CI (GitHub Actions) | Sur une base PostgreSQL 17 vide : `prisma validate`, `prisma generate`, `node scripts/migrate.mjs`, puis `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` (échoue si le schéma et les migrations ne disent pas la même chose). Le job « stack » vérifie aussi que toutes les migrations sont enregistrées dans `_prisma_migrations` après `docker compose up`. | `.github/workflows/ci.yml` |

`prisma migrate deploy` applique dans l'ordre alphabétique des dossiers les migrations pas encore notées dans la table `_prisma_migrations`. Il ne crée rien, ne réinitialise rien, n'efface rien. Les migrations vont **seulement vers l'avant** : il n'y a pas de « down ». Pour défaire, on écrit une nouvelle migration, ou on restaure une sauvegarde.

Interdits :

- `prisma db push` (surtout `--accept-data-loss`) : c'est l'ancien fonctionnement, il peut effacer des colonnes. Des vieux documents en parlent encore (voir Pièges).
- `prisma migrate reset` sur une base avec de vraies données.
- `prisma migrate dev` sur la base de développement ou de production : il peut proposer de tout réinitialiser. Le projet crée ses migrations avec `prisma migrate diff` (les en-têtes des migrations le disent).

### Le problème de l'antivirus sur Windows

Sur le poste Windows du projet, l'antivirus supprime `oralign-backend/node_modules/prisma/build/index.js` quelques minutes après `npm install`. `npx prisma …` répond alors « not found ». Solution : lancer Prisma dans un conteneur Linux, avec `node_modules` dans un **volume Docker** (`oralign-be-nm`) et pas sur le disque Windows.

Modèle de commande (PowerShell, depuis la racine du dépôt, la stack locale `oralign-app` démarrée) :

```powershell
# À adapter : DB_USER (défaut oralign) et DB_PASSWORD sont dans le fichier .env de la racine.
# Si le mot de passe contient @ : / ou #, il faut l'encoder dans l'URL (%40, %3A, %2F, %23).
$BE = "$PWD\oralign-backend"
$DBPASS = "<valeur de DB_PASSWORD>"

docker run --rm --network oralign-app_oralign-network `
  -v "${BE}:/app" -v oralign-be-nm:/app/node_modules -w /app `
  -e DATABASE_URL="postgresql://oralign:${DBPASS}@postgres:5432/<base>" `
  node:22-alpine sh -c "test -f node_modules/prisma/build/index.js || npm ci --legacy-peer-deps; <commande>"
```

- `<base>` : la base visée (`oralign_db` = vos données de développement ; préférez une base jetable, voir plus bas).
- `<commande>` : par exemple `node node_modules/prisma/build/index.js generate` ou `node node_modules/prisma/build/index.js migrate status`.
- Le premier lancement installe les dépendances dans le volume (une à deux minutes), les suivants sont rapides.
- Sur Linux, Mac ou le VPS, où l'antivirus ne gêne pas, `npx prisma <commande>` dans `oralign-backend/` fait la même chose (c'est ce que fait la CI).
- Pour lire l'état de la base locale sans rien monter : `docker exec oralign-backend node node_modules/prisma/build/index.js migrate status` (utilise le schéma et les migrations de l'image en cours, pas vos fichiers modifiés).

### Créer une migration, pas à pas

1. **Modifier** `oralign-backend/prisma/schema.prisma`. Un nouveau champ doit être facultatif (`?`) ou avoir un `@default(...)`, sinon les lignes existantes bloquent la migration.
2. **Créer une base jetable** dans le Postgres local et y appliquer toutes les migrations existantes, puis **générer** le SQL de la différence dans un nouveau dossier :

   ```powershell
   docker exec oralign-postgres createdb -U oralign oralign_mig

   docker run --rm --network oralign-app_oralign-network `
     -v "${BE}:/app" -v oralign-be-nm:/app/node_modules -w /app `
     -e DATABASE_URL="postgresql://oralign:${DBPASS}@postgres:5432/oralign_mig" `
     node:22-alpine sh -c "test -f node_modules/prisma/build/index.js || npm ci --legacy-peer-deps; node scripts/migrate.mjs && mkdir -p prisma/migrations/20261220000000_ajout_note_patient && node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script > prisma/migrations/20261220000000_ajout_note_patient/migration.sql"
   ```

   Le nom du dossier : `AAAAMMJJhhmmss_nom_en_snake_case`, 14 chiffres, plus grand que le dernier dossier existant. Le projet utilise la date suivie de `000000`, `000001`… pour ordonner deux migrations du même jour.
3. **Relire le SQL** produit. Attention aux `DROP COLUMN`, `DROP TABLE`, `DROP TYPE` : ils effacent des données. Un renommage apparaît comme `DROP` + `ADD` : à réécrire à la main (recette 4).
4. **Ajouter le SQL écrit à la main** s'il en faut (remplissage, CHECK, index partiel), **après** le SQL généré, sous un commentaire `-- ── Hand-written ──`, et en tête de fichier un commentaire qui explique le pourquoi (regardez `20261202000001_draft_reminders` ou `20261214000000_study_deduction`). Rendez-le rejouable sans casse (`IF NOT EXISTS`, `WHERE … IS NULL`).
5. **Vérifier** sur la base jetable que tout s'applique et que plus rien ne manque (code de sortie 0 = d'accord, 2 = il reste une différence) :

   ```powershell
   docker run --rm --network oralign-app_oralign-network `
     -v "${BE}:/app" -v oralign-be-nm:/app/node_modules -w /app `
     -e DATABASE_URL="postgresql://oralign:${DBPASS}@postgres:5432/oralign_mig" `
     node:22-alpine sh -c "node scripts/migrate.mjs && node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code"

   docker exec oralign-postgres dropdb -U oralign oralign_mig
   ```
6. **Régénérer le client** pour TypeScript (même modèle, commande `node node_modules/prisma/build/index.js generate`), puis adapter le code (DTO, services, frontend : voir [Recettes](#recettes-pas-à-pas)).
7. **Appliquer sur votre base de développement** : reconstruire le backend, qui lance les migrations au démarrage : `docker compose up -d --build backend`. Contrôler : `docker logs oralign-backend --tail 80` (cherchez « All migrations have been successfully applied » ou une erreur) et `migrate status`.
8. **Commiter** le schéma, le dossier de migration et le code dans le même commit. La CI refuse un schéma sans migration.
9. **En production** : sauvegarde d'abord (`bash scripts/backup.sh`), puis `scripts/deploy.sh` (voir [6. Déploiement](06-deploiement.md)). Backend et frontend se déploient ensemble.

### Règles des migrations

| Règle | Pourquoi |
|---|---|
| Ne jamais modifier une migration déjà appliquée quelque part (votre base, la production). | Prisma ne la rejouera pas ; la base et le dépôt divergent sans bruit. Écrire une nouvelle migration. |
| Ne jamais renommer un dossier de migration. | Le nouveau nom n'est pas dans `_prisma_migrations` : Prisma le rejoue et échoue sur « already exists ». |
| Ajouter une valeur d'enum **seule** dans sa migration (`<horodatage>_<nom>_enums`), et l'utiliser dans la migration suivante. | PostgreSQL refuse d'utiliser une valeur d'enum dans la transaction qui l'ajoute (« unsafe use of new value »). Exemples : `20261127000000_spec_enums`, `20261202000000_draft_reminders_enums`. |
| Ne jamais retirer une valeur d'enum. | PostgreSQL ne sait pas le faire simplement. On la garde « réservée » (comme `precision_cut`). |
| Les CHECK et index partiels s'écrivent à la main et se documentent dans un commentaire du schéma. | Prisma ne sait pas les décrire ; `migrate diff` ne les voit pas. Le service doit aussi appliquer la même règle. |
| Ne pas remplir ni réécrire des documents fiscaux (factures émises, paiements reçus) dans une migration. | Ce sont des documents légaux. Les migrations de prix (`20261204000000_ht_pricing`) ne touchent que ce qui n'est pas payé. |

### Tester une migration sur une copie

Sur une copie de vos données de développement :

```powershell
docker exec oralign-postgres createdb -U oralign oralign_copy
docker exec oralign-postgres sh -c "pg_dump -U oralign -d oralign_db --no-owner | psql -q -U oralign -d oralign_copy"
# puis le modèle de commande avec la base oralign_copy :
#   node scripts/migrate.mjs && node node_modules/prisma/build/index.js migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
# vérifier les données avec psql (voir Requêtes SQL utiles), puis :
docker exec oralign-postgres dropdb -U oralign oralign_copy
```

Sur une copie des données de production : récupérer un fichier `db_<horodatage>.sql.gz` produit par `scripts/backup.sh`, puis :

```powershell
docker exec oralign-postgres createdb -U oralign oralign_copy
docker cp .\db_<horodatage>.sql.gz oralign-postgres:/tmp/db.sql.gz
docker exec oralign-postgres sh -c "gunzip -c /tmp/db.sql.gz | psql -q -U oralign -d oralign_copy"
```

Ces données sont réelles (patients, dentistes) : effacez la copie et le fichier après le test.

### Si une migration échoue en production

1. Le déploiement s'arrête à l'étape des migrations ; l'ancienne version continue de tourner.
2. Lire l'erreur : `SELECT migration_name, logs FROM "_prisma_migrations" WHERE finished_at IS NULL;`.
3. Corriger la cause (souvent des données qui ne respectent pas une nouvelle contrainte) avec une sauvegarde sous la main.
4. Dire à Prisma où on en est : `prisma migrate resolve --rolled-back <nom>` (la migration n'a rien changé, on pourra la relancer) ou `--applied <nom>` (elle a été appliquée à la main). Lancé avec le même modèle `docker compose … run --rm --no-deps backend node node_modules/.bin/prisma migrate resolve …` que `deploy.sh`.
5. Relancer le déploiement.

## Recettes pas à pas

Chaque recette suit l'ordre : schéma → migration → client Prisma → DTO → service → frontend → tests. Les commandes Docker sont dans la section précédente.

### Recette 1 — Ajouter une colonne (ex. `Patient.internalNote`)

1. `oralign-backend/prisma/schema.prisma` : dans `model Patient`, ajouter `internalNote String?`.
2. Migration (section précédente). Le SQL attendu : `ALTER TABLE "Patient" ADD COLUMN "internalNote" TEXT;`.
3. Régénérer le client Prisma.
4. DTO : `oralign-backend/src/patients/dto/patient.dto.ts`, ajouter le champ avec `@IsOptional() @IsString() @MaxLength(…)`. Pour un booléen envoyé en `multipart` ou en query string : `@IsOptional() @Transform(rawBoolean) @IsBoolean()` (`common/dto/query-transforms.ts`).
5. Service : `oralign-backend/src/patients/services/patient.service.ts`, écrire le champ dans `create` / `update`. Beaucoup de lectures utilisent un `select` explicite ou un mapper : ajouter le champ là où il doit sortir (cherchez `select:` dans le service).
6. Frontend : type dans `oralign-frontend/src/lib/types/patient.ts`, appel API dans `src/lib/api/patients.service.ts`, composant, textes dans un `src/lib/i18n/dict.*-domain.ts` (FR + EN). Vérifier à 375 px de large.
7. Tests : spec jest du service, `tsc --noEmit` des deux côtés.

Contrôle : `migrate diff --exit-code` renvoie 0 ; le champ s'enregistre et se relit dans l'écran.

### Recette 2 — Ajouter une table liée à une autre (ex. `PatientNote` → `Patient`)

1. Dans le schéma :

   ```prisma
   model PatientNote {
     id            String   @id @default(uuid())
     patientId     String
     patient       Patient  @relation(fields: [patientId], references: [id], onDelete: Cascade)
     body          String
     createdById   String?
     createdBy     User?    @relation("PatientNoteCreatedBy", fields: [createdById], references: [id], onDelete: SetNull)
     createdByName String?
     createdAt     DateTime @default(now())
     updatedAt     DateTime @updatedAt

     @@index([patientId])
   }
   ```

   Ajouter les relations inverses : `notes PatientNote[]` dans `Patient`, `createdPatientNotes PatientNote[] @relation("PatientNoteCreatedBy")` dans `User`.
2. Choisir `onDelete` avec `DELETION-POLICY.md` : `Cascade` pour un enfant possédé sans valeur d'historique, `Restrict` pour un historique clinique ou financier, `SetNull` + nom recopié pour un acteur.
3. Migration + client Prisma.
4. **Ajouter un getter** dans `oralign-backend/src/prisma/prisma.service.ts` (`get patientNote() { return this.prisma.patientNote; }`). Sans lui, `this.prisma.patientNote` n'existe pas dans les services (seulement dans `tx` d'une transaction).
5. Si la relation est `Restrict` : ajouter le comptage dans la purge du parent (`assertNoDependents` dans `patients/services/patient.service.ts`) et une ligne dans le tableau de `DELETION-POLICY.md`.
6. Module, service, contrôleur, DTO dans `oralign-backend/src/<module>/`. Remplir `createdByName` avec `lookupActorName` (`common/access/actor-snapshot.ts`).
7. Frontend : type, service API, hook TanStack Query, composant, textes i18n.
8. Tests : jest ; si la purge change, `bash scripts/test-deletion-policy.sh` (contre une stack locale).

### Recette 3 — Ajouter une valeur d'enum (ex. un nouveau `NotificationType`)

1. Ajouter la valeur dans l'enum du schéma.
2. Migration n° 1, seule : dossier `<horodatage>_<nom>_enums` avec `ALTER TYPE "NotificationType" ADD VALUE 'ma_valeur';` (c'est ce que `migrate diff` produit).
3. Si une autre migration a besoin de la valeur (remplissage, CHECK), la mettre dans une migration n° 2 avec un horodatage plus grand.
4. Backend : régénérer le client, puis `tsc --noEmit` montre les `Record<Enum, …>` et `switch` à compléter (libellés de mails, listeners, mappers).
5. Frontend : ajouter la valeur dans le fichier de `oralign-frontend/src/lib/types/` qui copie l'enum, et ses libellés FR/EN.
6. Tests : `tsc --noEmit` des deux côtés, jest.

### Recette 4 — Renommer un champ sans perdre de données

`migrate diff` voit un renommage comme « supprimer l'ancienne colonne + créer une nouvelle » : **les données seraient perdues**. Deux façons propres :

- **Option A (la plus simple) : garder le nom en base.** Renommer seulement côté Prisma avec `@map` : `nouveauNom String? @map("ancienNom")`. Aucune migration SQL (le `diff` reste vide). Le schéma n'utilise pas encore `@map` : ce serait la première fois, signalez-le dans un commentaire.
- **Option B : vrai renommage.** Écrire la migration à la main :

  ```sql
  ALTER TABLE "Patient" RENAME COLUMN "ancienNom" TO "nouveauNom";
  -- si la colonne a un index, son nom change aussi chez Prisma :
  ALTER INDEX "Patient_ancienNom_idx" RENAME TO "Patient_nouveauNom_idx";
  ```

  Puis `migrate diff --exit-code` sur la base jetable doit renvoyer 0. Chercher l'ancien nom partout : code TypeScript, **SQL brut** (`$queryRaw`, `$executeRaw`, chaînes `"ancienNom"`), types frontend, tests. PostgreSQL met à jour tout seul les CHECK et index qui utilisent la colonne (seuls les **noms** d'index restent anciens). Déployer backend et frontend ensemble.

Le projet a souvent préféré garder un vieux nom plutôt que de renommer (ex. `LoyaltyTier.minTreatments`, `LoyaltyQuarterResult.treatmentCount`, documentés dans le schéma).

### Recette 5 — Remplir une donnée pour les lignes existantes (backfill)

- **Règle simple, en SQL** : dans la même migration, après l'`ALTER TABLE`, un `UPDATE` rejouable sans casse. Exemple réel, `20261214000000_study_deduction` :

  ```sql
  UPDATE "DentalOrder" AS o
  SET "studyFeeHt" = …
  WHERE o."studyFeeHt" IS NULL
    AND o."orderType" = 'initial'
    AND o."status" <> 'draft';
  ```

  Si la colonne doit finir `NOT NULL` : l'ajouter facultative, remplir, puis `ALTER COLUMN … SET NOT NULL` dans la même migration.
- **Règle qui a besoin du code** (verrous, calculs de `tax-split.ts`, notifications) : une tâche lancée au démarrage et protégée par une ligne `DataMigrationRun` (`INSERT … ON CONFLICT DO NOTHING RETURNING`), comme `quotations/services/ht-switch-followup.service.ts`, ou un script dans `oralign-backend/src/scripts/` avec son script npm (comme `production:rebuild-progress`). Un script qui crée son propre `PrismaClient` doit passer par `PrismaPg` + `withSerializedTransactions` (voir `src/scripts/rebuild-production-progress.ts`).
- Toujours : tester sur une copie, compter les lignes touchées avant / après, ne jamais toucher aux documents fiscaux.

### Recette 6 — Ajouter un index

1. Dans le modèle : `@@index([colonneA, colonneB])`. Colonnes filtrées par égalité d'abord, puis la colonne de tri ; pour un tri descendant : `@@index([status, createdAt(sort: Desc)])`.
2. Migration (`CREATE INDEX "Table_colonneA_colonneB_idx" …`).
3. Index **unique** (`@@unique`) : vérifier d'abord qu'il n'y a pas de doublons, sinon la migration échoue :

   ```sql
   SELECT "colonneA", "colonneB", count(*) FROM "Table" GROUP BY 1, 2 HAVING count(*) > 1;
   ```

4. Index **partiel** (avec `WHERE`) : SQL à la main dans la migration, commentaire dans le schéma, même règle dans le service (exemples : `20261211000000_ipr_steps`, `20261128000001_production_admin_notices`).
5. Vérifier qu'il sert : `EXPLAIN ANALYZE SELECT …` dans `psql`.

Les tables sont petites (le test de charge de 2026-11 donnait un p95 de 33 ms pour 100 cabinets) : un `CREATE INDEX` normal suffit. `CREATE INDEX CONCURRENTLY` ne marche pas à l'intérieur d'une transaction ; ne pas l'utiliser dans une migration Prisma (À vérifier si un jour une table devient très grosse).

## Sauvegarde et restauration

### Ce qui existe dans le dépôt

| Élément | Ce qu'il fait |
|---|---|
| `scripts/backup.sh` (sur le VPS) | Lit `.env.production` ; fait `pg_dump --no-owner --clean --if-exists` via `docker compose … exec -T postgres`, compressé en `db_<AAAAMMJJTHHMMSSZ>.sql.gz` ; vérifie que le fichier n'est ni corrompu ni vide ; archive le dossier des fichiers en `uploads_<horodatage>.tar.gz` ; garde les `BACKUP_KEEP_LAST` dernières de chaque sorte (défaut 14). Destination : `BACKUPS_HOST_DIR` (défaut `/var/lib/oralign-app/backups`). |
| `DEPLOYMENT.md` §5.5 | Cron conseillé `0 3 * * *` (tous les jours à 3 h). Est-il vraiment installé sur le VPS ? À vérifier avec `crontab -l`. |
| `.github/workflows/deploy.yml` | Lance `backup.sh` avant `deploy.sh`. Mais ce workflow échoue à l'étape SSH : en pratique le déploiement se fait à la main. |
| `scripts/deploy.sh` | **Ne fait pas de sauvegarde.** Lancer `bash scripts/backup.sh` vous-même avant. |
| `scripts/rollback.sh` | Revient au commit précédent mais **ne revient pas** sur les migrations. |
| Volumes | Local : volumes Docker `postgres_data`, `redis_data`, `uploads_data` (noms réels préfixés `oralign-app_`). Production : dossiers `POSTGRES_HOST_DIR`, `UPLOADS_HOST_DIR`, `BACKUPS_HOST_DIR` (créés par `scripts/setup-vps.sh` sous `/var/lib/oralign-app/`). Redis n'a pas besoin de sauvegarde (cache). |

Une sauvegarde complète = **la base + les fichiers** `uploads`. L'une sans l'autre ne suffit pas : la base pointe vers des fichiers.

### Production (VPS)

```bash
# Sauvegarde (à faire avant chaque déploiement qui contient une migration)
cd /opt/oralign-app
bash scripts/backup.sh
```

Restauration. Attention : la commande de `DEPLOYMENT.md` §5.5 utilise le conteneur `oralign-app-postgres-1`, qui n'existe pas (le nom est fixé à `oralign-postgres` dans `docker-compose.yml`). Version corrigée, construite sur le modèle de `backup.sh` :

```bash
cd /opt/oralign-app
set -a; source .env.production; set +a
C="docker compose --env-file .env.production -f docker-compose.yml -f docker-compose.production.yml -p ${COMPOSE_PROJECT_NAME}"

$C stop backend frontend

# Base : le dump contient déjà les DROP (--clean --if-exists)
gunzip -c "${BACKUPS_HOST_DIR}/db_<HORODATAGE>.sql.gz" \
  | $C exec -T -e PGPASSWORD="${DB_PASSWORD}" postgres psql -U "${DB_USER}" -d "${DB_NAME}"

# Fichiers
sudo rm -rf "${UPLOADS_HOST_DIR}"
sudo tar -xzf "${BACKUPS_HOST_DIR}/uploads_<HORODATAGE>.tar.gz" -C "$(dirname "${UPLOADS_HOST_DIR}")"

$C start backend frontend
```

Lisez la sortie de `psql` : aucune ligne `ERROR` ne doit apparaître. Le mieux est d'essayer d'abord la restauration sur une base jetable (section « Tester une migration sur une copie »).

### Poste de développement (Windows)

Commandes standard PostgreSQL (aucun script du dépôt ne le fait en local). On écrit le fichier **dans** le conteneur puis on le copie, pour éviter que PowerShell ne modifie les octets :

```powershell
# Sauvegarde (format personnalisé, compressé)
docker exec oralign-postgres pg_dump -U oralign -d oralign_db --no-owner -Fc -f /tmp/oralign.dump
docker cp oralign-postgres:/tmp/oralign.dump D:\sauvegardes\oralign-AAAA-MM-JJ.dump

# Restauration
docker cp D:\sauvegardes\oralign-AAAA-MM-JJ.dump oralign-postgres:/tmp/oralign.dump
docker stop oralign-backend
docker exec oralign-postgres pg_restore -U oralign -d oralign_db --no-owner --clean --if-exists /tmp/oralign.dump
docker start oralign-backend

# Fichiers (volume Docker des uploads)
docker run --rm -v oralign-app_uploads_data:/data -v D:\sauvegardes:/backup alpine tar czf /backup/uploads-AAAA-MM-JJ.tgz -C /data .
```

## Requêtes SQL utiles

Ouvrir `psql` :

- Local : `docker exec -it oralign-postgres psql -U oralign -d oralign_db`
- Production (sur le VPS) : `docker exec -it oralign-postgres psql -U <DB_USER> -d <DB_NAME>`

Commencez **toujours** par passer la session en lecture seule :

```sql
SET default_transaction_read_only = on;
```

Rappels : noms de tables et colonnes entre guillemets doubles, textes entre apostrophes, dates stockées en UTC. Pour afficher une date en heure de Tunis : `(colonne AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Tunis'`. Les valeurs entre `<…>` ou d'exemple sont à remplacer.

**1. Trouver une commande par son code (ou une partie)**

```sql
SELECT o.id, o."orderCode", o."orderType", o.status, o."createdAt", o."submittedAt", o."deletedAt",
       p."fullName" AS patient, d."fullName" AS dentiste, d.email
FROM "DentalOrder" o
JOIN "Patient" p ON p.id = o."patientId"
JOIN "User" d ON d.id = o."doctorId"
WHERE o."orderCode" ILIKE '%<morceau du code>%'
ORDER BY o."createdAt" DESC;
```

**2. Devis, échéances et tranches d'une commande**

```sql
SELECT q."quotationNumber", q.status, q."paymentStatus", q."totalPrice", q."paidAmount", q."remainingAmount",
       i."installmentNumber", i.amount, i.status AS echeance, i."dueDate", i."paidAt",
       b."fromStep", b."toStep", b.status AS tranche, b."unlockSource"
FROM "Quotation" q
LEFT JOIN "QuoteInstallment" i ON i."quotationId" = q.id
LEFT JOIN "QuoteStepBatch" b ON b."installmentId" = i.id
WHERE q."orderId" = (SELECT id FROM "DentalOrder" WHERE "orderCode" = '<code exact>')
ORDER BY i."installmentNumber";
```

**3. Ce qu'un dentiste doit encore (échéances non payées et factures émises non payées)**

```sql
SELECT o."orderCode", q."quotationNumber", i."installmentNumber", i.amount, i."dueDate", i.status
FROM "QuoteInstallment" i
JOIN "Quotation" q ON q.id = i."quotationId" AND q."deletedAt" IS NULL
JOIN "DentalOrder" o ON o.id = q."orderId" AND o."deletedAt" IS NULL
JOIN "User" d ON d.id = o."doctorId"
WHERE d.email = '<email du dentiste>' AND i.status = 'pending'
ORDER BY i."dueDate" NULLS LAST;

SELECT "invoiceNumber", status, "issueDate", "totalTtc", "netPayable"
FROM "Invoice"
WHERE "doctorId" = (SELECT id FROM "User" WHERE email = '<email du dentiste>')
  AND status = 'issued' AND "deletedAt" IS NULL
ORDER BY "issueDate";
```

**4. Paiements d'échéances reçus pendant un mois (jours de Tunis)**

```sql
SELECT p."invoiceNumber", p."paymentMethod", p.amount AS encaisse, p."withholdingAmount", p."stampAmount",
       (p."paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Tunis' AS paye_le, o."orderCode"
FROM "Payment" p
JOIN "DentalOrder" o ON o.id = p."orderId"
WHERE p.status = 'success' AND p.purpose = 'installment'
  AND p."paidAt" >= (TIMESTAMP '2026-12-01 00:00' AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'UTC'
  AND p."paidAt" <  (TIMESTAMP '2027-01-01 00:00' AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'UTC'
ORDER BY p."paidAt";
```

**5. Frais d'étude reçus pendant le même mois** (ils sont sur `DentalOrder` ; ne pas additionner les lignes `Payment` de `purpose = 'treatment_fee'` en plus, ce serait compter deux fois les paiements carte)

```sql
SELECT "orderCode", "treatmentFeePaymentMethod", "treatmentFeeAmount" AS encaisse,
       "treatmentFeeWithholdingAmount", "treatmentFeeStampAmount",
       ("treatmentFeePaidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Tunis' AS paye_le
FROM "DentalOrder"
WHERE "treatmentFeePaymentStatus" = 'success'
  AND "treatmentFeePaidAt" >= (TIMESTAMP '2026-12-01 00:00' AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'UTC'
  AND "treatmentFeePaidAt" <  (TIMESTAMP '2027-01-01 00:00' AT TIME ZONE 'Africa/Tunis') AT TIME ZONE 'UTC'
ORDER BY "treatmentFeePaidAt";
```

**6. Virements en attente de vérification**

```sql
SELECT p."declaredAt", o."orderCode", p.amount, p."reviewOpenedAt", p."reviewOpenedByName"
FROM "Payment" p JOIN "DentalOrder" o ON o.id = p."orderId"
WHERE p."paymentMethod" = 'bank_transfer' AND p.status = 'awaiting_confirmation'
ORDER BY p."declaredAt";

SELECT "orderCode", "treatmentFeeDeclaredAt", "treatmentFeeReviewOpenedAt"
FROM "DentalOrder"
WHERE "treatmentFeePaymentMethod" = 'bank_transfer' AND "treatmentFeePaymentStatus" = 'awaiting_confirmation';
```

**7. Avancement de production d'une commande, puis le détail des actes**

```sql
SELECT pp.* FROM "ProductionProgress" pp
JOIN "DentalOrder" o ON o.id = pp."orderId"
WHERE o."orderCode" = '<code exact>';

SELECT e."declarationId", e.type, e.arch, e."stepFrom", e."stepTo", e.quantity,
       (e."performedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Tunis' AS fait_le,
       e."createdByName", e."createdByRole", e."deliveredTo", e.warnings, e."cancelledAt", e."cancelReason"
FROM "ProductionEvent" e
JOIN "DentalOrder" o ON o.id = e."orderId"
WHERE o."orderCode" = '<code exact>'
ORDER BY e."performedAt", e.arch;
```

**8. Avis de production en échec ou ignorés**

```sql
SELECT n."createdAt", o."orderCode", n.kind, n.channel, n.status, n.attempts, n."skipReason", n."lastError"
FROM "ProductionNotice" n JOIN "DentalOrder" o ON o.id = n."orderId"
WHERE n.status IN ('failed', 'skipped')
ORDER BY n."createdAt" DESC LIMIT 50;

SELECT d."createdAt", o."orderCode", d.status, d.attempts, d."lastError"
FROM "ProductionAdminDigest" d JOIN "DentalOrder" o ON o.id = d."orderId"
WHERE d.status = 'failed'
ORDER BY d."createdAt" DESC;
```

**9. Historique d'une commande**

```sql
SELECT a."createdAt", a.action, a."actorName", a."actorRole", a.changes, a.metadata
FROM "OrderAuditLog" a JOIN "DentalOrder" o ON o.id = a."orderId"
WHERE o."orderCode" = '<code exact>'
ORDER BY a."createdAt" DESC;
```

**10. Dentistes dormants, et état des migrations**

```sql
SELECT "fullName", email, "isActive", "verificationStatus", "inactiveSince", "lastLoginAt", "welcomeGiftUsedAt"
FROM "User"
WHERE role = 'dentist' AND "deletedAt" IS NULL AND "inactiveSince" IS NOT NULL
ORDER BY "inactiveSince";

SELECT migration_name, started_at, finished_at, rolled_back_at
FROM "_prisma_migrations" ORDER BY started_at DESC LIMIT 10;
```

Pour **modifier** des données à la main : seulement en dernier recours, après une sauvegarde, dans une transaction (`BEGIN; … ; SELECT pour vérifier; COMMIT;` ou `ROLLBACK;`). Préférez toujours l'écran ou l'API, qui appliquent les règles (verrous, snapshots, journaux, notifications). Après une modification SQL, le cache Redis peut montrer l'ancienne valeur quelques minutes (voir Pièges).

## Règles à ne pas casser

| Règle | Pourquoi | Où c'est appliqué |
|---|---|---|
| Toute modification du schéma vient avec sa migration, dans le même commit. | Sinon la production ne reçoit pas le changement ; la CI échoue. | `.github/workflows/ci.yml` (`migrate diff --exit-code`) |
| Ne jamais modifier ni renommer une migration déjà appliquée. | La base et le code divergent ; la migration renommée est rejouée et échoue. | `_prisma_migrations` |
| Aucune suppression en cascade vers l'historique clinique ou financier (plans, devis, paiements, factures émises, livraisons, actes de production, journaux). | Ce sont des dossiers médicaux et des documents fiscaux. | Relations `Restrict` du schéma, `DELETION-POLICY.md`, `common/deletion/deletion-blocked.ts` |
| Les snapshots ne se recalculent pas. | Un devis, une facture ou un frais déjà émis doit rester tel qu'il a été montré ou payé. | Commentaires du schéma (`Quotation`, `DentalOrder`, `Invoice`) |
| Un paiement passe à `success` seulement par le service. | `handleSuccess` marque l'échéance payée, débloque la tranche, recalcule `paidAmount`, crée la facture, dans une seule transaction. | `payments/services/payments.service.ts` |
| Une tranche se débloque seulement par `batch-unlock.ts` ; elle passe à `delivered` seulement par la projection de production. | Une tranche non payée ne doit jamais être livrée. | `production/batch-unlock.ts`, `production/production-batch-projection.ts` |
| `ProductionProgress` se recalcule, jamais `+1`. | C'est une projection ; un compteur incrémenté dérive. | `production/production-state.ts` |
| Numéros `DEV-` et `FAC-` sans trou ; une facture émise n'est jamais supprimée (on l'annule). | Obligation fiscale. | `CompanyBillingSettings` (compteurs), `invoices/services/invoice.service.ts` |
| Garder la ligne `BillingSettingsAuditLog` `field = 'priceBasis'`. | Elle date le passage aux prix HT ; les anciens frais sont interprétés grâce à elle. | `payments/services/payment-rules.ts` (`readHtPricingSince`) |
| Montants en `Decimal(12,3)` calculés avec `tax-split.ts`. | Pas d'erreur d'arrondi ; les sommes restent exactes au millime. | `common/billing/tax-split.ts` |
| Une seule ligne `CompanyBillingSettings` active. | Tous les services lisent « la » ligne active. | `quotations/services/company-billing-settings.service.ts` |
| Toute lecture filtre `deletedAt: null` (et celui du parent). | Sinon des éléments archivés réapparaissent. | `DELETION-POLICY.md`, règles pour le nouveau code |
| Les journaux (`OrderAuditLog`, `AlignerDelivery`, `ProductionEvent`, `AccountActivityEvent`, `InvoiceAuditLog`, `BillingSettingsAuditLog`) sont append-only. | Un historique modifiable n'est pas un historique. | Services cités dans les fiches |
| Les dates de « journée » se coupent à minuit heure de Tunis. | Les serveurs tournent en UTC ; 00:30 à Tunis est encore la veille en UTC. | `common/time/business-day.ts` |

## Demander à une IA

Prompt pour une modification du schéma :

```text
Je travaille sur Oralign (NestJS 11 + Prisma 7.10 + PostgreSQL 17, frontend Next.js 16).
Contexte joint :
- le chapitre « 3. Base de données » du manuel (ce fichier) ;
- les modèles concernés copiés depuis oralign-backend/prisma/schema.prisma (avec leurs commentaires) ;
- DELETION-POLICY.md (racine du dépôt) ;
- une migration récente comme exemple de style : oralign-backend/prisma/migrations/20261202000001_draft_reminders/migration.sql ;
- le service qui écrit la table : oralign-backend/src/<module>/services/<fichier>.ts.

Je veux : <décrire le besoin en une ou deux phrases>.

Règles du projet à respecter :
- donne-moi le diff du schema.prisma, puis le SQL de migration attendu (dossier AAAAMMJJhhmmss_nom), sans DROP de données ;
- une valeur d'enum ajoutée va seule dans une migration "_enums" ;
- id = String @id @default(uuid()), createdAt, updatedAt @updatedAt ; liens vers un acteur facultatifs, onDelete SetNull + nom recopié ;
- onDelete selon DELETION-POLICY.md (Restrict pour l'historique clinique ou financier) ;
- argent en Decimal(12,3), calculs via common/billing/tax-split.ts, prix HT + TVA ajoutée ;
- n'oublie pas le getter dans src/prisma/prisma.service.ts pour une nouvelle table ;
- liste ensuite les fichiers à modifier dans l'ordre : DTO, service, mapper, frontend (src/lib/types, src/lib/api, composant, dict.*-domain.ts), tests.
Ne modifie aucune migration existante. Signale tout ce dont tu n'es pas sûr.
```

Prompt pour une requête de support :

```text
Base PostgreSQL d'Oralign (schéma Prisma, aucun @@map : tables et colonnes = noms Prisma, à mettre entre guillemets doubles).
Contexte joint : le chapitre « 3. Base de données » du manuel, et les modèles concernés de schema.prisma.
Écris une requête SELECT en lecture seule (pas d'UPDATE ni de DELETE) qui : <besoin>.
Les dates sont des TIMESTAMP sans fuseau en UTC ; affiche-les en heure de Tunis avec
(col AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Tunis', et filtre les périodes en jours de Tunis.
Exclus les lignes archivées (deletedAt IS NULL). Explique chaque jointure en une ligne.
```

## Pièges connus

- **Prisma « not found » sur Windows.** L'antivirus supprime le CLI Prisma de `node_modules`. Lancer Prisma dans un conteneur (section migrations).
- **Vieux documents qui parlent de `db push` ou `migrate dev`.** `oralign-backend/START_HERE.md`, `QUICK_START.md`, `FILE_GUIDE.md`, `API_DOCUMENTATION.md`, `IMPLEMENTATION_SUMMARY.md` disent `npx prisma migrate dev`, et un commentaire en tête de `docker-compose.production.yml` parle d'un `db push --accept-data-loss` « dans le Dockerfile ». C'est faux aujourd'hui : le Dockerfile lance `scripts/migrate.mjs` (`migrate deploy`). Suivre ce chapitre.
- **`DEPLOYMENT.md` §5.5 (restauration)** cible le conteneur `oralign-app-postgres-1`, qui n'existe pas : le vrai nom est `oralign-postgres`. Utiliser la commande corrigée plus haut.
- **`deploy.sh` ne sauvegarde pas.** Seul le workflow GitHub (qui échoue) le faisait. Lancer `bash scripts/backup.sh` avant chaque déploiement avec migration.
- **Renommer = perdre.** `migrate diff` transforme un renommage en `DROP COLUMN` + `ADD COLUMN`. Toujours relire le SQL (recette 4).
- **Enum ajouté et utilisé dans la même migration** : erreur « unsafe use of new value ». `migrate.mjs` ne sait réparer que le cas historique de `20260920000001_clictopay_hosted_payments`.
- **SQL écrit à la main sans `id` ni `updatedAt`.** Ces valeurs viennent de Prisma, pas de PostgreSQL : un `INSERT` sans `id` échoue, un `UPDATE` SQL ne touche pas `updatedAt` (c'est voulu pour les rappels de brouillon, mais un oubli ailleurs fausse les tris).
- **`now()` contre une colonne sans fuseau.** `now()` renvoie une date avec fuseau ; comparée à une colonne `TIMESTAMP(3)`, elle est convertie avec le fuseau de la session. Si la session n'est pas en UTC, le résultat est décalé. En SQL, utiliser `now() AT TIME ZONE 'UTC'` ; dans le code, passer l'heure de l'application en paramètre (comme les files d'envoi de la production).
- **Contraintes que Prisma ne voit pas.** Les CHECK et index partiels listés dans les fiches ne sont que dans les migrations. Changer une colonne qu'ils utilisent demande d'adapter la contrainte à la main.
- **`PackPrice` unique sur `(packId, archType, isActive)`** : un seul prix archivé par couple. Avant d'archiver, effacer l'ancien archivé (le service le fait déjà ; un script SQL doit le faire aussi).
- **Deux « frais de traitement » différents.** `Quotation.treatmentFees` = prix brut du pack HT sur un devis avec pack. Les frais d'étude du cas sont sur `DentalOrder` (`treatmentFee*`) et viennent de `CompanyBillingSettings.defaultTreatmentFee`.
- **`Payment.amount` n'est pas le montant de l'échéance** : c'est l'argent reçu (timbre ajouté, retenue enlevée). Ce que le paiement règle = `amount + withholdingAmount − stampAmount`.
- **Compter deux fois les frais d'étude payés par carte** : ils sont à la fois une ligne `Payment` (`purpose = 'treatment_fee'`) et dans `DentalOrder.treatmentFeeAmount`. Le service de résumé (`payments/services/payments-summary.service.ts`) ne prend que `DentalOrder` pour les frais.
- **Cache Redis après une modification SQL.** Tableaux de bord, annuaire, slides et page publique du plan sont en cache (souvent 5 min). Attendre, ou vider : `docker exec oralign-redis redis-cli -a <REDIS_PASSWORD> FLUSHDB` (sans danger : ce n'est que du cache).
- **Nouvelle table sans getter** dans `PrismaService` : `this.prisma.maTable` est `undefined` hors transaction. `DataMigrationRun` est volontairement dans ce cas.
- **Nouveau `PrismaClient` dans un script** : avec Prisma 7, `new PrismaClient()` seul lève une erreur ; il faut l'adaptateur `PrismaPg` (voir `prisma/seeds/run-seeds.ts`), et `withSerializedTransactions` si le script fait des transactions interactives (`src/prisma/serialized-transactions.ts`).
- **`contactConsent` des témoignages (À vérifier).** Avec `enableImplicitConversion` (`src/main.ts`), un booléen envoyé en `multipart` est converti par `Boolean()` avant le `@Transform` : `"false"` devient `true`. `community/dto/community-submission.dto.ts` utilise encore un `coerceBoolean` qui lit `value` (pas `rawBoolean`), et le formulaire est en `multipart`. Les lignes `contactConsent = true` ne sont peut-être pas fiables.
- **Fidélité : notes anciennes.** D'anciennes notes disent qu'un trimestre clos n'est jamais recalculé. Le code actuel (`loyalty.service.ts`, `ensureQuarterClosed`) recalcule le nombre de commandes, mais avec l'échelle de paliers figée dans `tierSnapshot`.
- **Préfixes de migrations à 8 chiffres.** Trois anciens dossiers (`20260607_*`) n'ont que la date. Toujours utiliser 14 chiffres pour les nouveaux.
- **`OrderFile.originalName` sert à relier un fichier à sa case d'upload** : ne pas le « nettoyer » en SQL.
