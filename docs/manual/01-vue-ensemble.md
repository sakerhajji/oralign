# 1. Vue d'ensemble

> **B tounsi :** Oralign hiya plateforme web : el dentiste yab3ath el cas mta3 el patient (photos, scans, radios), el labo ya3mel plan de traitement, yab3athlou devis, el dentiste ykhalles, w el labo yfabriki el aligneurs transparents w ylivrihom b tranches. Fama zeda site vitrine lel patients w lel praticiens (FR / EN / AR).

## En bref

Oralign relie trois mondes :

1. **Le cabinet dentaire** (rôle `dentist`) : il crée un cas pour un patient, envoie les fichiers, valide le plan de traitement, accepte le devis et paie.
2. **Le labo / l'administration** (rôles `admin` et `super_admin`) : il étudie le cas, prépare le plan, fait le devis, encaisse, facture, suit la production et répond au support.
3. **L'atelier** (rôle `technician`) : il déclare chaque acte de fabrication (modèles imprimés, aligneurs thermoformés, découpés, livrés). Il ne voit rien d'autre.

À côté, un **site vitrine public** présente les aligneurs transparents aux patients et aux praticiens, en français, anglais et arabe, avec un blog et un annuaire des praticiens.

Il existe aussi un rôle `designer` dans la base (voir [Plans de traitement](modules/11-plans-de-traitement.md) pour son usage réel).

## Le parcours d'un cas

Un « cas » est une commande (`DentalOrder`) pour un patient. Voici l'ordre habituel des statuts (`OrderStatus` dans `oralign-backend/prisma/schema.prisma`). Les transitions exactes et leurs règles sont dans le chapitre [Commandes](modules/10-commandes.md). Attention : pour un cas initial, `under_review`, `ready_to_ship` et `shipped` ne sont jamais posés automatiquement ; seul l'admin les met, avec « Changer le statut ».

```mermaid
flowchart LR
    A[draft<br/>brouillon] --> B[submitted<br/>envoyé]
    B --> C[under_review<br/>étude]
    C --> D[treatment_planning<br/>plan en cours]
    D --> E[treatment_plan_ready<br/>plan prêt]
    E -->|le dentiste demande<br/>une modification| R[revision_requested]
    R --> D
    E --> F[treatment_approved<br/>plan validé]
    F --> G[quotation_sent<br/>devis envoyé]
    G --> H[payment_plan_selected]
    H --> I[payment_pending /<br/>payment_review]
    I --> J[paid<br/>payé]
    J --> K[fabrication]
    K --> L[ready_to_ship]
    L --> M[shipped<br/>expédié]
    M --> N[finished<br/>terminé]
```

En mots simples :

| Étape | Qui | Où lire la suite |
|---|---|---|
| Le dentiste remplit le formulaire de cas (patient, motif, consignes par dent, fichiers) et l'envoie | dentist | [10. Commandes](modules/10-commandes.md) |
| Le labo étudie le cas et publie un plan de traitement (nombre d'étapes par arcade, IPR, documents) | admin | [11. Plans de traitement](modules/11-plans-de-traitement.md) |
| Le dentiste valide le plan (ou demande une modification) | dentist | [11. Plans de traitement](modules/11-plans-de-traitement.md) |
| Le labo envoie un devis basé sur un pack, avec remise, fidélité et échéancier | admin | [12. Devis, packs et fidélité](modules/12-devis-packs-fidelite.md) |
| Le dentiste paie (carte en ligne ClicToPay ou virement) ; une facture est créée par paiement | dentist, admin | [13. Factures et paiements](modules/13-factures-paiements.md) |
| L'atelier fabrique et livre, tranche par tranche ; l'admin suit tout dans « Pilotage » | technician, admin | [14. Production au labo](modules/14-production-labo.md) |
| Après un cas, le dentiste peut demander des aligneurs supplémentaires (commande « enfant ») | dentist | [10. Commandes](modules/10-commandes.md) |

Les comptes, les patients, le tableau de bord et les notifications sont dans [15. Comptes, patients, utilisateurs](modules/15-comptes-patients-utilisateurs.md). Le site public est dans [16. Site vitrine, blog et marketing](modules/16-site-vitrine-blog-marketing.md).

Ce que voient les deux rôles principaux en arrivant :

<img src="images/a-dashboard-desktop.jpg" alt="Le tableau de bord de l'admin." width="820">

*Le tableau de bord de l'admin.*

<img src="images/d-dashboard-phone.jpg" alt="L'accueil du praticien sur téléphone." width="300">

*L'accueil du praticien sur téléphone.*

## Architecture technique

```mermaid
flowchart LR
    U[Navigateur<br/>téléphone ou PC] --> N[nginx<br/>en production seulement]
    N --> FE[Frontend Next.js<br/>port 3001]
    N --> BE[Backend NestJS<br/>port 3000]
    FE -->|appels API JSON| BE
    BE --> PG[(PostgreSQL<br/>données)]
    BE --> RD[(Redis<br/>cache)]
    BE --> FS[(Volume uploads<br/>fichiers des cas)]
    BE --> SMTP[Serveur e-mail SMTP]
    BE --> CTP[ClicToPay<br/>paiement carte]
    BE --> PDF[Chromium / Puppeteer<br/>PDF devis, factures, rapports]
```

- Le **frontend** affiche les pages. Il ne parle jamais directement à la base : il appelle l'API du backend.
- Le **backend** contient toute la logique métier et les règles de sécurité (qui a le droit de voir quoi).
- **PostgreSQL** garde les données. Le schéma est décrit par Prisma dans `oralign-backend/prisma/schema.prisma` (voir [3. Base de données](03-base-de-donnees.md)).
- **Redis** sert de cache (par exemple les chiffres du tableau de bord admin, gardés 60 secondes).
- Les **fichiers** envoyés (photos, scans, CBCT, PDF) sont stockés dans un volume Docker.
- Tout tourne dans **Docker** (fichiers `docker-compose.yml` en local, `docker-compose.production.yml` sur le serveur).

### Les technologies

| Partie | Technologie | Version (package.json) |
|---|---|---|
| Backend | NestJS | 11 |
| ORM (accès base) | Prisma | 7 |
| Base de données | PostgreSQL | voir `docker-compose.yml` |
| Cache | Redis via `@nestjs/cache-manager` | |
| E-mails | nodemailer (SMTP) | 6 |
| Frontend | Next.js (App Router) | 16 |
| UI | React 19, Tailwind CSS 4, composants shadcn/ui, icônes lucide | |
| Données côté écran | TanStack Query | 5 |
| 3D (scans) | three.js, model-viewer | |
| Langage | TypeScript partout | 5 |
| Tests | jest (backend), `node --test` (frontend) | |

## Organisation du dépôt

```text
oraling/
├── oralign-backend/          API NestJS
│   ├── prisma/schema.prisma  le schéma de la base
│   ├── prisma/migrations/    l'historique des changements de la base
│   └── src/<module>/         un dossier par domaine (orders, payments, production…)
├── oralign-frontend/         application Next.js (site vitrine + espace connecté)
│   ├── src/app/              les pages (une URL = un dossier)
│   ├── src/components/       les composants d'écran, rangés par domaine
│   └── src/lib/              client API, hooks, types, traductions (i18n), utilitaires
├── scripts/                  scripts d'exploitation (déploiement, outils)
├── deploy/                   fichiers de configuration du serveur
├── docs/                     documentation (dont ce manuel : docs/manual/)
├── docker-compose.yml        lancement local
└── docker-compose.production.yml  lancement sur le serveur
```

Le détail de chaque dossier est dans [4. Backend](04-backend.md) et [5. Frontend](05-frontend.md).

## Comment lire ce manuel

| Je veux… | Lire |
|---|---|
| Installer le projet sur mon PC et lancer les vérifications | [2. Installation et outils](02-installation-et-outils.md) |
| Comprendre les tables et faire une migration | [3. Base de données](03-base-de-donnees.md) |
| Comprendre l'organisation du code serveur | [4. Backend](04-backend.md) |
| Comprendre l'organisation des écrans | [5. Frontend](05-frontend.md) |
| Mettre en production | [6. Déploiement](06-deploiement.md) |
| Faire un changement courant (texte, champ, prix, page…) | [7. Recettes](07-recettes.md) |
| Me faire aider par une IA (ChatGPT, Claude, Gemini…) | [8. Travailler avec une IA](08-travailler-avec-une-ia.md) |
| Éviter les erreurs déjà faites | [9. Pièges connus](09-pieges-connus.md) |
| Comprendre un module métier | chapitres 10 à 16 dans `modules/` |

## Glossaire

| Mot | Sens dans Oralign |
|---|---|
| Cas, commande | Une demande de traitement pour un patient (`DentalOrder`). |
| Arcade | Mâchoire : supérieure (`upper`) ou inférieure (`lower`). |
| Étape, aligneur | Le traitement est une suite d'aligneurs ; chaque aligneur est une étape numérotée. |
| Plan de traitement | Ce que le labo propose : nombre d'étapes par arcade, IPR, attachments, documents. |
| IPR | Réduction amélaire : on lime un peu entre deux dents à une étape donnée. |
| Attachments | Petits taquets collés sur les dents pour aider l'aligneur. |
| CBCT | Radio 3D (scanner). Son envoi ajoute un supplément payant. |
| Céphalométrie | Analyse de la radio de profil, livrée en PDF avec le plan. |
| Devis | Le prix proposé au dentiste pour un cas (`Quotation`). |
| Pack | Offre commerciale (nombre d'aligneurs, prix) choisie dans le devis. |
| Tranche, échéance | Une partie du paiement (`Installment`). Payer une tranche débloque un lot d'aligneurs. |
| Lot (batch) | Un groupe d'étapes fabriqué et livré ensemble. |
| Honoraires d'étude | Les frais d'étude du cas (« treatment fee »), payés à l'envoi du cas. |
| Cadeau de bienvenue | Les frais d'étude et le CBCT offerts sur un cas tant que le cadeau n'a pas été utilisé. |
| HT, TTC, TVA | Hors taxe, toutes taxes comprises, taxe sur la valeur ajoutée (19 %). |
| Timbre fiscal | Petite taxe fixe ajoutée à chaque paiement en Tunisie. |
| Retenue à la source | Partie du paiement retenue par le client et versée à l'État. |
| Actes de production | Modèles imprimés, aligneurs thermoformés, aligneurs découpés, aligneurs livrés. |
| Pilotage | L'écran admin qui suit la production (journal, récap, avancement, écarts, notifications). |
| Écart | Une anomalie détectée dans les déclarations de production. |
| Site vitrine (showcase) | Le site public, sans connexion. |
