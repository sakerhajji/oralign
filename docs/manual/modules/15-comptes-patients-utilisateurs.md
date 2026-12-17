# 15. Comptes, patients, utilisateurs et tableau de bord

> **B tounsi :** Hedha el module elli ydir el comptes : el tbib yaamel inscription, yverifi el mail b code, yzid tsawertou w el cabinet mte3ou, w ba3d l'admin yaccepti el compte. Fih zeda liste mta3 les patients mta3 kol tbib, page les utilisateurs lel admin, el tableau de bord (awel page ki tod5ol) w el cloche mta3 les notifications.

## En bref

- Ce module décide **qui entre** dans l'application, **ce qu'il voit en premier** et **ce qu'il a le droit de faire**.
- Rôles qui existent dans le code (enum `UserRole` de `schema.prisma`) : `dentist` (praticien), `admin`, `super_admin`, `technician` (technicienne du labo, chapitre 14) et `designer` (concepteur de plans, très peu utilisé : « À vérifier » s'il sert en production).
- Parcours d'un praticien : inscription → code reçu par e-mail → photo de profil → cabinet + horaires → attente → un admin approuve → tableau de bord.
- L'admin gère les comptes sur `/dashboard/users` : approuver, bloquer, archiver, créer des comptes (admin, technicienne…), choisir qui apparaît sur la carte publique.
- Le praticien gère ses patients sur `/dashboard/patients` (liste, fiche, corbeille pour l'admin).
- `/dashboard` affiche des statistiques pour l'admin et un accueil (slider + chiffres + dernières commandes) pour le praticien.
- Objets principaux : `User`, `DentistProfile`, `WorkingHours`, `Patient`, `AccountActivityEvent` (journal d'inactivité), `Notification`, `SliderMedia`. Autour : `SupportConversation` / `SupportMessage`, `CommunitySubmission`, `Appointment`.

## Les écrans

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Inscription | `/signup` | PUBLIC | Créer un compte praticien. Case « C'est une clinique (sans « Dr. ») ». |
| Connexion | `/login` | PUBLIC | E-mail + mot de passe. |
| Mot de passe oublié | `/forgot-password` | PUBLIC | Recevoir un lien (valable 1 h). Encadré « Vérifiez vos spams ». |
| Nouveau mot de passe | `/reset-password?token=…` | PUBLIC | Choisir le nouveau mot de passe depuis le lien. |
| Vérification de l'e-mail | `/auth/verify-email` (et `/verify-email`, même écran) | connecté ou non | Taper le code à 6 chiffres, le renvoyer, corriger l'adresse. Encadré « spams ». |
| Onboarding — Profil | `/onboarding/profile` | DENTIST surtout | Nom, téléphone, pays, photo (facultative). |
| Onboarding — Cabinet | `/onboarding/clinic` | DENTIST | Carte (épingle), adresse, téléphone du cabinet, horaires. |
| Onboarding — En attente | `/onboarding/pending` | DENTIST | Attendre l'approbation (la page se rafraîchit toute seule toutes les 30 s). |
| Choisir son mot de passe | `/onboarding/password` | compte sur mot de passe temporaire (surtout TECHNICIAN) | Remplacer le mot de passe donné par l'admin. |
| Mon compte | `/account/profile`, `/account/clinic` | tous / DENTIST | Profil, photo, sécurité (mot de passe) ; cabinet et horaires. |
| Paramètres admin | `/account/billing-settings`, `/account/marketing` | ADMIN | Voir chapitres [13](13-factures-paiements.md) et [16](16-site-vitrine-blog-marketing.md). L'interrupteur de la règle d'inactivité est ici. |
| Tableau de bord | `/dashboard` | ADMIN, DENTIST | Admin : statistiques. Praticien : slider, chiffres, dernières commandes. TECHNICIAN : renvoyée vers `/dashboard/production`. DESIGNER : simple message « pas de vue ». |
| Utilisateurs | `/dashboard/users` | ADMIN | Liste, filtres, fiche d'un compte (onglets Profil, Compte, Cabinet, Horaires). |
| Patients | `/dashboard/patients` | DENTIST, ADMIN | Liste, onglets Tous / Cas en cours / Sans commande / Corbeille (admin), fiche patient. |
| Notifications | `/dashboard/notifications` | tous sauf TECHNICIAN | Toutes les notifications, filtre non lues. La cloche est dans l'en-tête. |
| Support (bureau) | `/dashboard/support` | ADMIN | Répondre aux conversations des praticiens. Le praticien, lui, utilise la bulle flottante. |
| Médias du slider | `/dashboard/media` | ADMIN | Images/vidéos du slider du tableau de bord praticien. |
| Communauté | `/dashboard/community` | ADMIN | Modérer les témoignages envoyés depuis le site public. |

<img src="../images/p-signup-phone.jpg" alt="Le formulaire d'inscription sur téléphone." width="300">

*Le formulaire d'inscription sur téléphone.*

<img src="../images/a-users-desktop.jpg" alt="La liste des utilisateurs (admin)." width="820">

*La liste des utilisateurs (admin).*

<img src="../images/d-patients-phone.jpg" alt="La liste des patients du praticien sur téléphone." width="300">

*La liste des patients du praticien sur téléphone.*

<img src="../images/a-dashboard-desktop.jpg" alt="Le tableau de bord de l'admin." width="820">

*Le tableau de bord de l'admin.*

<img src="../images/d-dashboard-phone.jpg" alt="L'accueil du praticien sur téléphone." width="300">

*L'accueil du praticien sur téléphone.*

<img src="../images/d-bell-desktop.jpg" alt="La cloche des notifications ouverte." width="820">

*La cloche des notifications ouverte.*

## Où est le code

### Backend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-backend/src/auth/controllers/auth.controller.ts` | Routes `/auth/*` et leurs limites anti-abus (`@Throttle`). |
| `oralign-backend/src/auth/services/auth.service.ts` | Inscription, connexion, verrouillage, code e-mail, mot de passe oublié/changé, jetons JWT. |
| `oralign-backend/src/auth/strategies/jwt.strategy.ts` | Lit le jeton, recharge l'utilisateur en base à chaque requête (rôle, actif, `tokenVersion`). |
| `oralign-backend/src/auth/guards/password-change.guard.ts` | Bloque tout (403) tant qu'un mot de passe temporaire n'est pas changé. |
| `oralign-backend/src/common/guards/roles.guard.ts`, `common/decorators/roles.decorator.ts`, `common/decorators/public.decorator.ts` | `@Roles(...)`, `@Public()`. `super_admin` passe partout. |
| `oralign-backend/src/common/access/caller.ts` | `ADMIN_ROLES`, `isAdmin()`, `isTechnician()`, `PRODUCTION_ROLES`. |
| `oralign-backend/src/app.module.ts` | Gardes globaux (Throttler, JWT, mot de passe temporaire) et limites globales. |
| `oralign-backend/src/users/controllers/user.controller.ts` | Routes `/users/*` (liste admin, fiche, approbation, blocage, corbeille, mot de passe temporaire, réactivation). |
| `oralign-backend/src/users/services/user.service.ts` | Règles des comptes : hiérarchie super admin, création, suppression, approbation (+ e-mail). |
| `oralign-backend/src/users/repositories/user.repository.ts` | Requêtes Prisma des comptes (filtres, compteurs, suppression en masse). |
| `oralign-backend/src/users/activity/` | Inactivité des praticiens : règles, balayage quotidien, blocage des commandes (`doctor-ordering.policy.ts`), notices. |
| `oralign-backend/src/dentist-profile/` | Cabinet du praticien : `setup` (onboarding), modification, visibilité carte (admin), annuaire public. |
| `oralign-backend/src/working-hours/` | Horaires du cabinet (un jour = une ligne). |
| `oralign-backend/src/common/doctor/doctor-identity.ts` | Les `select` Prisma qui disent quelles infos d'un praticien chaque écran peut lire. |
| `oralign-backend/src/patients/services/patient.service.ts` | Patients : liste (contrat `ordersCount`/`latestOrder`), doublons, corbeille, règle 409. |
| `oralign-backend/src/patients/dto/patient.dto.ts` | Filtres de la liste (`orderState`, `createdFrom`/`createdTo`, `includeDeleted`…). |
| `oralign-backend/src/common/time/business-day.ts` | Jours « Tunis » (`businessDayRange`). |
| `oralign-backend/src/dashboard/` | Statistiques admin et praticien (cache Redis), WebSocket `/dashboard`. |
| `oralign-backend/src/slider-media/` | Médias du slider (upload, ordre, activation). |
| `oralign-backend/src/notifications/services/notifications.service.ts` | Seul endroit qui écrit/lit les notifications. |
| `oralign-backend/src/notifications/listeners/notifications.listener.ts` | Transforme les événements métier en notifications (et certains e-mails). |
| `oralign-backend/src/notifications/events/notification-events.ts` | Noms des événements (`user.registered`, `user.profileChanged`…). |
| `oralign-backend/src/support/`, `src/community/`, `src/appointments/` | Chat de support, témoignages patients, demandes de rendez-vous publiques. |
| `oralign-backend/src/mail/mail.service.ts` | E-mails : code de vérification, lien de réinitialisation, approbation, inactivité. |
| `oralign-backend/src/scripts/create-super-admin.ts` | Crée le premier super admin (variables `SUPER_ADMIN_*`). |

### Frontend

| Fichier/dossier | Rôle |
|---|---|
| `oralign-frontend/src/proxy.ts` | Portail Next 16 (l'ancien `middleware.ts`) : sans cookie `accessToken`, `/dashboard`, `/account`, `/onboarding/password` renvoient vers `/login`. |
| `oralign-frontend/src/lib/api/client.ts` | Axios : jetons en `localStorage` + cookie miroir, renouvellement sur 401, renvoi vers `/onboarding/password` sur 403 `PASSWORD_CHANGE_REQUIRED`. |
| `oralign-frontend/src/lib/hooks/use-auth.ts` | `useSignUp`, `useSignIn`, `useVerifyEmail`… et la redirection après chaque étape. |
| `oralign-frontend/src/lib/hooks/use-onboarding.ts` | Calcule l'étape suivante (`nextOnboardingPath`) et la page d'arrivée par rôle. |
| `oralign-frontend/src/lib/onboarding/step-redirect.ts` | Ordre des étapes ; pourquoi « Profil » s'affiche encore après la vérification. |
| `oralign-frontend/src/components/dashboard/onboarding-guard.tsx` | Garde autour de toutes les pages `/dashboard`. |
| `oralign-frontend/src/components/signup-form.tsx`, `src/lib/doctor/account-name.ts` | Formulaire d'inscription ; règle « Dr. » / clinique. |
| `oralign-frontend/src/components/auth/verify-email-card.tsx`, `components/auth/spam-hint.tsx` | Écran du code ; encadré « spams ». |
| `oralign-frontend/src/components/onboarding/onboarding-clinic-form.tsx` | Carte (`components/ui/location-picker.tsx`, géocodage OpenStreetMap Nominatim) + horaires. |
| `oralign-frontend/src/app/dashboard/users/users-content.tsx` | Page Utilisateurs (état gardé dans l'URL : `components/users/users-filters.ts`). |
| `oralign-frontend/src/components/users/` | Liste, fiche (`user-detail-sheet.tsx`), création, mot de passe temporaire, inactivité, cadeau, visibilité carte. |
| `oralign-frontend/src/app/dashboard/patients/patients-content.tsx` | Page Patients (bureau). |
| `oralign-frontend/src/components/patients/` | Barre d'outils, liste, fiche (`patient-panel.tsx`), formulaire, dialogues, état URL (`patients-filters.ts`). |
| `oralign-frontend/src/components/dashboard/` | `admin-dashboard.tsx`, `doctor-dashboard.tsx`, `dashboard-promo-slider.tsx`, `dashboard-slider.tsx`, `dormant-account-banner.tsx`. |
| `oralign-frontend/src/components/notifications/notification-bell.tsx`, `lib/hooks/use-notifications.ts` | Cloche (compte non lu toutes les 20 s, liste à l'ouverture). |
| `oralign-frontend/src/components/app-sidebar.tsx` | Menu de gauche : quelles entrées pour quel rôle, badges admin. |
| `oralign-frontend/src/lib/i18n/dict.auth-domain.ts`, `dict.users-desk-domain.ts`, `dict.patient-desk-domain.ts`, `dict.list-ui-domain.ts`, `dict.account-activity-domain.ts`, `dict.chrome-domain.ts` | Textes FR/EN de ce module. |

## Les données

Schéma complet : [Base de données](../03-base-de-donnees.md). Ici, seulement ce qui compte pour ce module.

**`User`** (un compte, quel que soit le rôle)

| Champ | Sens |
|---|---|
| `email` (unique), `phone` (unique s'il est rempli), `fullName` | Identité. Le nom d'un praticien contient déjà « Dr. » (ajouté à l'inscription). |
| `role` | `dentist` par défaut. |
| `isActive` | `false` = **Bloqué** : plus de connexion, toutes les sessions refusées. |
| `isEmailVerified`, `emailVerificationCode`, `emailVerificationExpiry`, `failedVerificationAttempts` | Vérification par code (6 chiffres, 15 min, 5 essais). |
| `verificationStatus` | `pending` / `approved` / `rejected` : l'approbation par l'admin. |
| `approvedAt` | Date de la première approbation (point de départ de l'inactivité). |
| `failedLoginAttempts`, `lockedUntil` | Verrouillage après 5 mauvais mots de passe (15 min). |
| `tokenVersion` | Augmente à chaque changement / réinitialisation de mot de passe : toutes les anciennes sessions meurent. |
| `mustChangePassword`, `temporaryPasswordIssuedAt`, `temporaryPasswordIssuedById` | Mot de passe temporaire donné par un admin, et qui l'a donné. |
| `avatarUrl`, `country`, `preferredLanguage` (`fr`/`en`) | Profil. La langue sert aussi aux e-mails et notifications. |
| `welcomeGiftUsedAt` | Cadeau de bienvenue déjà utilisé ou non (voir [chapitre 13](13-factures-paiements.md)). |
| `inactiveSince`, `activityResetAt` | Inactivité : `inactiveSince` rempli = praticien **dormant**. |
| `lastLoginAt`, `deletedAt` | Dernière connexion ; archive (suppression douce). |

**`DentistProfile`** (le cabinet, 1 par praticien, `userId` unique) : `clinicName`, `clinicAddress`, `city`, `country`, `latitude`/`longitude` (l'épingle sur la carte), `clinicPhone`, `clinicEmail` (unique), `taxId` (matricule fiscal, privé), `registrationNumber` (numéro d'ordre, privé), `specialty`, `logoUrl`, `isListedPublicly` (visible sur la carte publique, `true` par défaut, **décidé par l'admin**), `deletedAt`.

**`WorkingHours`** : une ligne par jour et par cabinet (`dayOfWeek`, `openTime`/`closeTime` au format `HH:mm`, `isClosed`).

**`Patient`** : `doctorId` (le praticien propriétaire), `fullName`, `email`, `phone`, `gender`, `dateOfBirth`, `address`, `notes`, `profilePhotoUrl`, `clinicalConditions` (liste de textes), `clinicalConditionsOther`, `deletedAt` (corbeille). Relation vers `DentalOrder` et `Invoice`. Un praticien qui a des patients ne peut jamais être supprimé pour de bon (`onDelete: Restrict`).

**`AccountActivityEvent`** : journal d'inactivité, jamais effacé par la règle. `kind` = `warning_30d`, `warning_7d`, `deactivated` (écrits par le balayage), `reactivated`, `blocked`, `unblocked` (écrits par un admin), `actorId` vide = le système, `reason`. Clé unique `(userId, kind, anchorAt)` : un deuxième passage n'écrit rien de plus.

**`Notification`** : `recipientId`, `type` (enum `NotificationType`, environ 35 valeurs : côté admin, côté praticien, inactivité, production…), `title` et `message` **déjà traduits** dans la langue du destinataire, `link` (chemin seul, ex. `/dashboard/orders/…`), `metadata`, `readAt`, `subjectKey` (virements, voir chapitre 13).

**`SliderMedia`** : diapositives gérées par l'admin (`mediaType` image/vidéo, `sourceType` upload/externe, `desktopUrl`/`mobileUrl`, `deviceTargets`, `status` active/inactive, `displayOrder`, `linkUrl`, `deletedAt`).

**Réglages** dans `CompanyBillingSettings` : `inactivityRuleEnabled` (faux par défaut) et `inactivityMonths` (6 par défaut).

Autres tables du module : `SupportConversation` / `SupportMessage` (statuts `open`, `pending`, `resolved`, `closed`), `CommunitySubmission` (statuts `pending`, `approved`, `rejected`), `Appointment` (statuts `pending`, `accepted`, `declined`, `cancelled`, `expired`).

## Comment ça marche

### 1. Inscription d'un praticien, de A à Z

```mermaid
flowchart TD
  A["/signup"] -->|"POST /auth/sign-up"| B["/auth/verify-email"]
  B -->|"POST /auth/verify-email"| C["/onboarding/profile (photo)"]
  C --> D["/onboarding/clinic (carte + horaires)"]
  D -->|"POST /dentist-profile/setup"| E["/onboarding/pending"]
  E -->|"admin : PATCH /users/:id/approval"| F["/dashboard"]
```

1. **Inscription** (`/signup`). Le praticien donne nom, e-mail, téléphone, pays, mot de passe (8 caractères minimum).
   - Sans la case clinique, le nom devient « Dr. Prénom Nom » : un « Dr » tapé est retiré, chaque mot prend une majuscule, un seul « Dr. » est ajouté (`doctorAccountName` dans `lib/doctor/account-name.ts`).
   - Avec la case « C'est une clinique (sans « Dr. ») », le nom est gardé tel quel (espaces nettoyés).
   - Une faute dans le domaine de l'e-mail (ex. `gamil.com`) fait proposer la bonne adresse (`lib/email-typos.ts`).
2. **Backend** (`AuthService.signUp`) : e-mail déjà pris → 409 `EMAIL_EXISTS` ; téléphone déjà pris → 409 `PHONE_EXISTS`. Le compte est créé avec le rôle `dentist` **toujours** (le corps de la requête ne choisit jamais le rôle), non vérifié, `pending`. Un code à 6 chiffres valable 15 min part par e-mail (sans bloquer la réponse). L'événement `user.registered` crée une notification pour chaque admin + un e-mail aux admins. La réponse contient des jetons : la personne est déjà connectée.
3. **Vérification** (`/auth/verify-email`). Le code tapé est comparé. 5 erreurs → le code est effacé (`CODE_INVALIDATED`), il faut en redemander un. Bouton « Renvoyer » (attente de 60 s entre deux envois). Si l'adresse n'existe pas (404), l'écran ouvre le champ e-mail pour la corriger. L'encadré « Vous ne trouvez pas l'e-mail ? Vérifiez vos spams. » est affiché ici et sur `/forgot-password`.
4. **Profil** (`/onboarding/profile`). Il s'affiche même si nom, téléphone et pays sont déjà remplis : c'est là qu'on ajoute la **photo** (facultative, elle apparaît sur la carte publique). Explication : `onboardingStepRedirect` laisse ouverte une étape déjà faite tant qu'une étape plus loin reste à faire.
5. **Cabinet** (`/onboarding/clinic`). D'abord la carte : on pose l'épingle (ou « Ma position »), le géocodage inverse OpenStreetMap remplit adresse, ville et pays. Puis téléphone du cabinet et horaires. Si le nom du compte n'a pas « Dr. », il est proposé comme nom de cabinet (`isClinicAccountName`). Un seul appel `POST /dentist-profile/setup` enregistre cabinet + horaires dans une transaction. La **première** fois, l'événement `dentist.onboardingCompleted` prévient les admins.
6. **Attente** (`/onboarding/pending`). La page relit le compte toutes les 30 s. Si l'admin refuse (`rejected`), un message de refus s'affiche.
7. **Approbation** : l'admin clique « Approuver » dans `/dashboard/users`. `PATCH /users/:id/approval` met `approved`, remplit `approvedAt` et envoie l'e-mail « compte approuvé » (jamais à une technicienne).

Le calcul de l'étape suivante est dans `nextOnboardingPath` (`use-onboarding.ts`), dans cet ordre : mot de passe temporaire → e-mail vérifié → profil complet (praticien : nom + téléphone + pays ; autres rôles : nom) → cabinet complet (nom, adresse, téléphone, ville, pays, épingle différente de 0,0) **et** au moins un jour ouvert → approuvé. `OnboardingGuard` applique ce calcul sur toutes les pages `/dashboard`.

> **B tounsi :** Rod belek : el verification mta3 el mail w l'approbation ma3mlin ken fel frontend (OnboardingGuard). El API ma t9olch « la » l'tbib elli mazel `pending`. Ken tzid endpoint 7assas, a3mel el check fel backend zeda.

### 2. Connexion et sessions

- `POST /auth/sign-in` : e-mail inconnu, compte archivé ou mauvais mot de passe → même réponse 401 `INVALID_CREDENTIALS` (on ne révèle pas si l'e-mail existe). Compte bloqué → 401 `ACCOUNT_INACTIVE`.
- **Verrouillage par compte** : au 5e mauvais mot de passe, `lockedUntil` = maintenant + 15 min → 401 `ACCOUNT_LOCKED` avec `retryAfterMinutes`. Une connexion réussie remet le compteur à zéro.
- **Limite par adresse IP** (`@Throttle`, stockage en mémoire du processus) : connexion 10 / 15 min, inscription 5 / h, vérification du code 10 / 15 min, renvoi du code 5 / h, mot de passe oublié 3 / h, réinitialisation 10 / h. Limites globales pour toutes les routes : 30 requêtes / 10 s, 120 / min, 1000 / h. `trust proxy` est activé dans `main.ts` (l'IP réelle vient de Nginx).
- **Jetons** : jeton d'accès 15 min (`JWT_SECRET`), jeton de renouvellement 7 jours (`JWT_REFRESH_SECRET`). Le front les garde dans `localStorage` et recopie le jeton d'accès dans un cookie `accessToken` pour que `proxy.ts` sache si la personne est connectée (il ne vérifie que la présence du cookie).
- À **chaque requête**, `JwtStrategy` relit le compte en base : archivé ou bloqué → 401 ; `tokenVersion` différent → 401 « session révoquée » ; le rôle vient de la base, pas du jeton (un changement de rôle s'applique tout de suite).
- Après connexion, le front envoie : mot de passe temporaire → `/onboarding/password` ; e-mail non vérifié → `/auth/verify-email` ; sinon `/dashboard` (technicienne : `/dashboard/production`).

### 3. Mots de passe

- **Oublié** : `POST /auth/forgot-password` envoie un lien `/reset-password?token=…` (jeton signé avec `JWT_RESET_SECRET`, valable 1 h). Le lien ne sert qu'une fois : la réinitialisation augmente `tokenVersion`, ce qui invalide aussi toutes les sessions.
- **Changer le sien** : toujours `POST /auth/change-password` (mot de passe actuel obligatoire). Renvoie une nouvelle paire de jetons.
- **Mot de passe temporaire** : donné par un admin à la création d'un compte (case « générer ») ou, pour une technicienne seulement, avec `POST /users/:id/temporary-password`. Il s'affiche **une seule fois** à l'admin. Tant que `mustChangePassword` est vrai, l'API répond 403 `PASSWORD_CHANGE_REQUIRED` partout sauf `GET /users/me` et `POST /auth/change-password`, et le front renvoie vers `/onboarding/password`.
- **Réinitialisation forcée par un admin** : `PUT /users/:id` avec `password` sur le compte d'**un autre**. Les sessions de ce compte sont coupées. Le changement n'est obligatoire ensuite que si le compte est une technicienne.

### 4. Les rôles et ce qu'ils peuvent faire

`@Roles(UserRole.admin)` laisse aussi passer `super_admin` (règle de `RolesGuard`). Dans le tableau, « admin » veut dire admin et super admin sauf mention.

| Ce que la personne peut faire | dentist | admin | super_admin | technician | designer |
|---|---|---|---|---|---|
| Créer son compte seule (`/signup`) | oui (seul rôle possible) | non | non | non | non |
| `/dashboard` | accueil praticien | statistiques | statistiques | renvoyée vers la production | message « pas de vue » |
| Patients | les siens | tous + corbeille + suppression définitive | idem | 403 | 403 |
| Commandes ([chapitre 10](10-commandes.md)) | les siennes | toutes | toutes | 403 (écrans production, [chapitre 14](14-production-labo.md)) | celles qui lui sont assignées |
| `/dashboard/users` | non | oui, sauf toucher un super admin | oui | non | non |
| Créer un super admin, modifier un super admin | non | non (403) | oui | non | non |
| Cloche de notifications | oui | oui | oui | pas de cloche (l'API répond quand même) | oui |
| Support | bulle, crée des conversations | bureau `/dashboard/support` | idem | 403 | 403 |
| Slider du tableau de bord | lit les slides actives | gère `/dashboard/media` | idem | non | non |
| Visibilité sur la carte publique | non | oui | oui | non | non |
| Lancer le balayage d'inactivité à la main | non | non | oui (`POST /admin/doctor-activity/sweep`) | non | non |

Attention : les pages admin du front (ex. `/dashboard/users`) n'ont pas de garde de rôle à elles. C'est l'API qui refuse (403) et le menu qui cache l'entrée (`app-sidebar.tsx`).

### 5. Gestion des comptes par l'admin (`/dashboard/users`)

- La liste montre des compteurs (`GET /users/stats` : total, actifs, bloqués, en attente, praticiens, admins, techniciennes, cadeau dispo/utilisé, dormants) et des filtres (recherche nom/e-mail/cabinet/téléphone, rôle, statut, approbation, cadeau, activité). Filtres, onglet (Actifs / Supprimés) et page sont gardés dans l'URL (`users-filters.ts`).
- L'entrée « Utilisateurs » du menu porte un badge : praticiens en attente d'approbation (`GET /admin/dashboard/sidebar-badges`).
- Actions sur une ligne ou plusieurs : **Approuver**, **Bloquer / Débloquer** (`PATCH /users/bulk-status`, chaque changement est noté dans le journal `blocked`/`unblocked`), **Archiver**, **Restaurer**, **Supprimer définitivement** (seulement depuis la corbeille, refusé en 409 si le compte a des patients ou des commandes ; on ne peut pas se supprimer soi-même).
- La **fiche** (`user-detail-sheet.tsx`) a 4 onglets :
  - *Profil* : nom, téléphone, pays, photo ; pour une technicienne, le panneau « nouveau mot de passe temporaire ».
  - *Compte* : rôle, « e-mail vérifié », statut, **Cadeau Oralign** (remettre le cadeau à disponible, voir [chapitre 13](13-factures-paiements.md)), **Activité** (journal d'inactivité, bouton Réactiver avec un motif).
  - *Cabinet* (praticien) : données du cabinet et l'interrupteur **visible sur la carte** (`PATCH /dentist-profile/:id/public-listing`).
  - *Horaires* (praticien) : les jours d'ouverture.
- **Créer un compte** (bouton dans la page) : nom, e-mail, rôle (super admin proposé seulement à un super admin), téléphone, et soit un mot de passe tapé, soit « générer un mot de passe temporaire » (coché par défaut pour une technicienne). Le compte créé parle français (`preferredLanguage = fr`).
  - Une **technicienne** est prête tout de suite : e-mail vérifié, approuvée, changement de mot de passe obligatoire, aucun e-mail envoyé.
  - Les **autres rôles** commencent **non vérifiés et en attente**. Sans action de l'admin, la personne tombe sur l'écran de vérification à sa première connexion. Voir la recette 4.

### 6. Inactivité des praticiens (« dormant »)

Règle (spécification §5, code dans `src/users/activity/`) :

- Dernière activité = la dernière commande soumise du praticien. Point de départ = le plus récent entre cette date, la dernière réactivation (`activityResetAt`) et l'approbation (`approvedAt`, sinon `createdAt`). Échéance = départ + `inactivityMonths` mois.
- Un balayage tourne 5 min après le démarrage puis toutes les 24 h (minuteries simples, pas de cron). Il ne fait rien tant que `inactivityRuleEnabled` est faux (**valeur par défaut**).
- Il prévient à J-30 et J-7 (e-mail + notification), puis met `inactiveSince` : le praticien devient **dormant**.

```mermaid
stateDiagram-v2
  [*] --> Actif
  Actif --> Averti : échéance dans 30 jours ou moins
  Averti --> Actif : une commande est soumise
  Averti --> Dormant : échéance passée (inactiveSince)
  Dormant --> Actif : admin « Réactiver » + motif
```

- Dormant ≠ Bloqué. Un dormant garde la connexion, les paiements, l'approbation des plans, le chat. Il ne peut plus **créer ni soumettre** de commande (403 `ACCOUNT_DORMANT`, même si c'est un admin qui agit pour lui) et il disparaît de la carte publique. Un bandeau l'explique sur son accueil (`dormant-account-banner.tsx`).
- Bloqué (`isActive = false`) coupe tout. La règle d'inactivité ne touche jamais `isActive`.
- Réactivation : `POST /users/:id/reactivate` avec un motif de 3 à 500 caractères. Le praticien est prévenu.

### 7. Identité du praticien et cabinet

- Chaque information n'existe qu'à un endroit : la personne dans `User` (nom, e-mail, téléphone, photo), le cabinet dans `DentistProfile`. Les écrans lisent ces lignes en direct grâce aux `select` de `common/doctor/doctor-identity.ts` (`DOCTOR_SUMMARY_SELECT`, version `_PRIVATE_` avec `taxId`/`registrationNumber` pour le praticien lui-même et l'admin, `DOCTOR_NAME_SELECT` pour la production, `DOCTOR_PUBLIC_SELECT` pour les pages anonymes). Les devis et factures, eux, gardent une copie figée (chapitre 13).
- Après une modification du profil ou du cabinet, le backend émet `user.profileChanged` (le cache Redis du cabinet est vidé) et le front rafraîchit toutes les requêtes qui montrent l'identité (`invalidateDoctorIdentityQueries`, `lib/doctor/identity-queries.ts`).
- La carte publique « Trouver un praticien » ([chapitre 16](16-site-vitrine-blog-marketing.md)) ne montre un cabinet que si : cabinet non supprimé, `isListedPublicly = true`, compte approuvé, actif, non archivé, non dormant (`PUBLIC_PRACTITIONER_PROFILE_WHERE`). Elle utilise `latitude`/`longitude` posées à l'onboarding.

### 8. Le bureau des patients (`/dashboard/patients`)

- **Onglets** : Tous / Cas en cours / Sans commande / Corbeille (admin seulement). Chaque onglet affiche son total (`usePatientTotals` = petites requêtes avec `limit=1`).
- **Contrat de la liste** (`GET /patients`) : chaque ligne ajoute `ordersCount` (commandes visibles par l'appelant, hors archivées), `latestOrder` (la plus récente : code, statut, type, `isCurrent`) ; le filtre `orderState=active` veut dire « au moins une commande ni brouillon, ni terminée, ni annulée, ni rejetée » (`INACTIVE_ORDER_STATUSES` dans `orders/order-status-groups.ts`), `none` = aucune commande. Tout ça utilise le **même** périmètre de commandes (`liveOrderScope`) pour que colonnes et filtres soient toujours d'accord.
- **Recherche** : nom, e-mail, téléphone (espaces, points, tirets ignorés) et code de commande.
- **Filtres dans l'URL** (`patients-filters.ts`) : `view`, `q`, `period` (`7d`, `30d`, `12m`, `custom`), `from`/`to` (jours `AAAA-MM-JJ`, inclus), `gender`, `dentist` (admin), `sort`, `page`. L'URL est lue une fois au chargement puis mise à jour avec `history.replaceState`. Une date invalide est ignorée, des bornes inversées sont remises dans l'ordre, une période personnalisée sans borne redevient « toutes ».
- **Jours de Tunis** : le backend coupe les jours en heure de Tunis (`businessDayRange`). Un patient ajouté à 00 h 30 à Tunis appartient à ce jour-là. Bornes inversées envoyées à l'API → 400 `INVALID_DATE_RANGE`.
- **Fiche patient** : `?patient=<id>` dans l'URL, ouverte avec `history.pushState` pour que le bouton Retour la ferme. Panneau à droite à partir de 768 px, feuille du bas (bottom sheet) en dessous (`usePhoneLayout`). Le bouton « Nouvelle commande » ouvre `/dashboard/orders/new?patientId=<id>`.
- **Doublons** : créer un patient au même nom (sans tenir compte des majuscules) chez le même praticien, avec le même téléphone (ou la même date de naissance), est refusé (400).
- **Corbeille** :
  - Archiver = `DELETE /patients/:id`. Refusé en **409 `PATIENT_HAS_ACTIVE_ORDERS`** tant que le patient a une commande non archivée, **quel que soit son statut et son propriétaire**. Le front grise le bouton si `ordersCount > 0`, mais ce compteur ne voit que les commandes de l'appelant : le message 409 reste le filet de sécurité.
  - Restaurer = `POST /patients/:id/restore`.
  - Supprimer définitivement = `DELETE /patients/:id/permanent`, admin seulement, patient déjà archivé (sinon 400 `NOT_ARCHIVED`), refusé en 409 s'il a la moindre commande, même archivée.

### 9. Le tableau de bord (`/dashboard`)

- `app/dashboard/page.tsx` choisit selon le rôle : `AdminDashboard`, `DoctorDashboard`, renvoi de la technicienne, message pour le designer.
- **Admin** : un sélecteur de dates (30 derniers jours par défaut) pilote les cartes (chiffre d'affaires, impayés, valeur moyenne, paiements en attente, praticiens, patients, packs…), la courbe `trends`, les meilleurs praticiens et les packs les plus vendus. Les chiffres sont gardés 60 s dans Redis.
- **Praticien**, de haut en bas :
  1. bandeau d'inactivité si besoin ;
  2. **slider promo** (`dashboard-promo-slider.tsx`, codé en dur) : cadeau de bienvenue (seulement s'il y a droit), « Monitoring à mi-traitement », packs. Défile seul toutes les 8 s, s'arrête au survol ou si l'utilisateur prend la main, jamais avec « réduire les animations » ;
  3. **slider médias** (`dashboard-slider.tsx`) : images/vidéos gérées par l'admin sur `/dashboard/media`, liste séparée ordinateur / téléphone, rien n'est affiché s'il n'y a pas de slide active ;
  4. cartes : commandes soumises, en traitement, terminées, crédits de pack, **solde dû** (clic = détail), commandes payées (clic = détail). Chiffres gardés 30 s dans Redis ;
  5. dernières commandes.
- **Temps réel** : WebSocket `/dashboard`. Le backend envoie seulement « rafraîchis » (`stats:invalidate`, `slider:changed`) après une commande, un paiement, une inscription, un changement de slide ; le front relance ses requêtes.

### 10. Notifications (partie générique)

- Les services métier n'écrivent **jamais** de notification. Ils émettent un événement ; `notifications.listener.ts` crée les lignes via `NotificationsService.create` (une personne) ou `broadcastToAdmins` (tous les admins actifs).
- Le texte est traduit **au moment de l'écriture**, dans la `preferredLanguage` du destinataire, et stocké tel quel.
- Chacun ne lit que **ses** notifications, même un super admin.
- Cloche (`notification-bell.tsx`) : le nombre de non lues est relu toutes les 20 s ; la liste (20 dernières) est chargée à l'ouverture ; clic = marquer comme lu + aller au `link`. Page complète : `/dashboard/notifications`. Pas de cloche pour la technicienne.

### 11. Support, communauté, horaires, rendez-vous : utilisés aujourd'hui ?

| Module | Utilisé dans l'interface ? |
|---|---|
| Support (`src/support`) | Oui. Praticien : bulle flottante sur toutes les pages `/dashboard` (`support-bubble.tsx`). Admin : `/dashboard/support`. Temps réel par WebSocket `/support-chat`. Une conversation archivée est purgée après 30 jours. |
| Communauté (`src/community`) | Oui. Le formulaire public de témoignage est sur le site vitrine (chapitre 16, `POST /community-submissions`, 5 envois / min) ; l'admin modère sur `/dashboard/community`. |
| Horaires (`src/working-hours`) | Oui : étape Cabinet de l'onboarding, `/account/clinic`, onglet Horaires de la fiche admin, et page publique du praticien. |
| Rendez-vous (`src/appointments`) | Oui, côté public seulement : formulaire de réservation de l'annuaire (chapitre 16). Le praticien accepte/refuse par un lien dans l'e-mail, sans écran dans le tableau de bord. Usage réel en production : « À vérifier ». |
| Écrans `/account` et `/account/settings` | Existent mais aucun lien du menu n'y mène (le menu va vers `/account/profile`). « À vérifier » s'il faut les garder. |

## API

Toutes les routes commencent par `/api`. « admin » = admin et super_admin.

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| POST | `/auth/sign-up` | public | Crée un compte `dentist`, envoie le code. |
| POST | `/auth/sign-in` | public | Connexion, renvoie jeton d'accès + de renouvellement. |
| POST | `/auth/verify-email` | public | Vérifie le code, renvoie des jetons. |
| POST | `/auth/resend-verification` | public | Nouveau code (réponse identique si l'e-mail n'existe pas). |
| POST | `/auth/forgot-password` | public | Envoie le lien de réinitialisation. |
| POST | `/auth/reset-password` | public | Nouveau mot de passe depuis le lien. |
| POST | `/auth/refresh-token` | public | Nouvelle paire de jetons. |
| POST | `/auth/change-password` | connecté (même sur mot de passe temporaire) | Change son mot de passe. |
| GET | `/users/me` | connecté | Mon compte, avec `dentistProfile` et le bloc `activity`. |
| PUT | `/users/:id` | soi-même ou admin | Modifier ; l'admin peut aussi changer rôle, « e-mail vérifié », forcer un mot de passe. |
| POST | `/users/:id/avatar` | soi-même ou admin | Photo (image, 5 Mo max, réduite en WebP). |
| GET | `/users`, `/users/deleted/list`, `/users/stats` | admin | Listes paginées avec filtres ; compteurs. |
| GET | `/users/:id`, `/users/:id/activity-events` | admin | Un compte ; son journal d'inactivité. |
| POST | `/users` | admin | Créer un compte (mot de passe tapé ou généré). |
| PATCH | `/users/:id/approval` | admin | `pending` / `approved` / `rejected` (+ e-mail à l'approbation). |
| PATCH | `/users/:id/email-verification`, `/users/:id/role` | admin | Marquer l'e-mail vérifié ; changer le rôle. |
| PATCH | `/users/bulk-status` | admin | Bloquer / débloquer un ou plusieurs comptes. |
| DELETE | `/users/:id`, `/users` | admin | Archiver un ou plusieurs comptes. |
| POST | `/users/:id/restore`, `/users/bulk-restore` | admin | Restaurer. |
| DELETE | `/users/:id/permanent`, `/users/bulk-permanent` | admin | Supprimer pour de bon (409 si patients ou commandes). |
| POST | `/users/:id/temporary-password` | admin | Nouveau mot de passe temporaire (technicienne seulement, sinon 409). |
| POST | `/users/:id/reactivate` | admin | Réactiver un praticien dormant (motif obligatoire). |
| POST | `/admin/doctor-activity/sweep` | super_admin | Lancer le balayage d'inactivité maintenant. |
| POST | `/dentist-profile/setup` | dentist, admin | Cabinet + horaires en une fois (onboarding). |
| PUT | `/dentist-profile/:id` | propriétaire ou admin | Modifier le cabinet. |
| PATCH | `/dentist-profile/:id/public-listing` | admin | Montrer / cacher sur la carte publique. |
| POST | `/dentist-profile/admin/user/:userId` | admin | Créer le cabinet d'un praticien. |
| GET | `/dentist-profile/public`, `/dentist-profile/public/:id` | public | Annuaire public (chapitre 16). |
| GET | `/working-hours/dentist-profile/:id` | dentist, admin | Horaires d'un cabinet (POST/PUT/DELETE `/working-hours…` pour modifier). |
| GET | `/patients` | dentist, admin | Liste paginée (100 max par page) avec filtres. |
| POST | `/patients` | dentist, admin | Créer (l'admin doit donner `doctorId`). |
| GET / PUT | `/patients/:id` | dentist (les siens), admin | Lire / modifier (l'admin peut changer `doctorId`). |
| POST | `/patients/:id/profile-photo` | dentist, admin | Photo du patient (image, 5 Mo max). |
| DELETE | `/patients/:id`, `/patients/bulk` | dentist, admin | Archiver (409 `PATIENT_HAS_ACTIVE_ORDERS`). |
| POST | `/patients/:id/restore` | dentist (les siens), admin | Restaurer. |
| DELETE | `/patients/:id/permanent` | admin | Supprimer pour de bon (archivé et sans commande). |
| GET | `/admin/dashboard/kpis`, `/trends`, `/top-doctors`, `/best-packs` | admin | Statistiques (paramètres `from`, `to`). |
| GET | `/admin/dashboard/sidebar-badges` | admin | Badges du menu (nouvelles commandes, comptes en attente, virements, dormants). |
| GET | `/doctor/dashboard/kpis`, `/outstanding-orders`, `/paid-orders`, `/available-packs` | dentist | Chiffres et détails de l'accueil praticien. |
| GET | `/slider-media/active?device=desktop\|mobile` | dentist, admin | Slides actives. |
| GET/POST/PATCH/DELETE | `/slider-media…` (`/reorder`, `/:id/activate`, `/:id/deactivate`, `/:id/restore`) | admin | Gérer les slides (image PNG/JPEG/WebP, vidéo MP4/WebM, 50 Mo max). |
| GET | `/notifications`, `/notifications/unread-count` | connecté | Mes notifications ; nombre de non lues. |
| POST | `/notifications/:id/read`, `/notifications/read-all` | connecté | Marquer comme lu. |
| GET/POST | `/support/conversations…` | dentist, admin | Chat de support (création par le praticien seulement). |

## Règles à ne pas casser

1. **L'inscription crée toujours un `dentist`.** Le rôle ne vient jamais du corps de la requête. Fichier : `auth/services/auth.service.ts` (`signUp`).
2. **Ne jamais révéler si un e-mail existe** : même réponse pour e-mail inconnu et mauvais mot de passe, même message pour « renvoyer le code » et « mot de passe oublié ». Fichier : `auth.service.ts`.
3. **`tokenVersion` révoque les sessions** : il augmente à chaque changement ou réinitialisation de mot de passe, et `JwtStrategy` le compare à chaque requête. Ne pas retirer ce contrôle. Fichiers : `auth.service.ts`, `auth/strategies/jwt.strategy.ts`.
4. **Le rôle vient de la base, pas du jeton.** Fichier : `jwt.strategy.ts`.
5. **Mot de passe temporaire = tout est fermé sauf le changement.** Une nouvelle route utile à l'écran `/onboarding/password` doit porter `@AllowPendingPasswordChange()` ; aucune autre. Fichiers : `auth/guards/password-change.guard.ts`, test `password-change.allowlist.spec.ts`.
6. **Son propre mot de passe se change seulement par `/auth/change-password`** (mot de passe actuel vérifié). `PUT /users/:id` avec `password` est une réinitialisation forcée d'un **autre** compte par un admin. Fichier : `users/services/user.service.ts` (`updateUser`).
7. **Hiérarchie super admin** : en dessous de super admin, personne ne donne ce rôle, ne change le rôle d'un super admin ni ne modifie son compte ; les actions en masse l'épargnent. Fichier : `user.service.ts` (`assertSuperAdminHierarchy`).
8. **Rien ne détruit l'historique** : un compte ou un patient s'archive d'abord ; la suppression définitive est refusée (409) s'il reste des patients / commandes. La base a aussi `onDelete: Restrict` en dernier filet. Fichiers : `user.service.ts`, `patients/services/patient.service.ts`.
9. **Le mot de passe temporaire par route dédiée est réservé aux techniciennes** (409 `TEMPORARY_PASSWORD_TECHNICIAN_ONLY`) : un admin ne doit jamais pouvoir se connecter à la place d'un praticien. Fichier : `user.service.ts` / `user.repository.ts`.
10. **Dormant ≠ Bloqué.** La règle d'inactivité ne bloque que les commandes et la carte, jamais la connexion ni les paiements, et ne touche jamais `isActive`. Ne pas activer `inactivityRuleEnabled` en production sans le propriétaire. Fichiers : `users/activity/doctor-ordering.policy.ts`, `doctor-inactivity-sweep.service.ts`.
11. **La carte publique est la décision de l'admin.** Les formulaires du praticien refusent `isListedPublicly` (400, car le `ValidationPipe` interdit les champs inconnus). Fichiers : `dentist-profile/controllers/dentist-profile.controller.ts`, `dto/dentist-profile.dto.ts`.
12. **Données privées jamais publiques** : `taxId`, `registrationNumber`, `clinicEmail` ne sortent pas par les routes publiques ; utiliser le bon `select` de `common/doctor/doctor-identity.ts`.
13. **Un praticien ne voit que ses patients** (`doctorId = appelant`), l'admin tous, designer et technicienne : 403. Fichier : `patient.service.ts` (`ensureCanManagePatients`, `buildWhere`).
14. **Les dates de la liste patients sont des jours de Tunis** des deux côtés (backend `businessDayRange`, front `formatBusinessDay`, jamais une date UTC). Fichiers : `common/time/business-day.ts`, `lib/utils/business-day.ts`.
15. **Les notifications passent par l'événement + le listener**, jamais par `prisma.notification` depuis un service métier ; `link` est un chemin, jamais une URL complète. Fichier : `notifications/services/notifications.service.ts`.
16. **Un compte clinique se reconnaît seulement à son nom sans « Dr. »** (pas de champ en base). Fichier : `oralign-frontend/src/lib/doctor/account-name.ts`.

## Modifier ce module : recettes pas à pas

### Recette 1 — Je veux ajouter un champ au patient (ex. « profession »)

1. `oralign-backend/prisma/schema.prisma` : ajouter `profession String?` dans `model Patient`.
2. Créer la migration (dossier `prisma/migrations/<date>_patient_profession/migration.sql`, `ALTER TABLE "Patient" ADD COLUMN "profession" TEXT;`). Les commandes Prisma se lancent dans le conteneur : voir [Installation](../02-installation-et-outils.md) et [Base de données](../03-base-de-donnees.md).
3. `src/patients/dto/patient.dto.ts` : ajouter le champ dans `CreatePatientDto`, `UpdatePatientDto` (avec la même normalisation que les champs voisins) et `PatientResponseDto`.
4. `src/patients/services/patient.service.ts` : le passer dans `createPatient`, `updatePatient` et `mapToDto`.
5. Front : type `Patient` dans `src/lib/types/entities.ts`, schéma zod `createPatientSchema` dans `src/lib/schemas/index.ts`.
6. Formulaire `src/components/patients/patient-form-sheet.tsx`, affichage dans `patient-panel.tsx`.
7. Textes FR + EN dans `src/lib/i18n/dict.patient-desk-domain.ts`.
8. Vérifier : `npx jest src/patients` (backend), `npx tsc --noEmit` (front), puis créer un patient à 375 px de large.

### Recette 2 — Je veux un nouveau filtre sur la liste des patients

1. `PatientFilterDto` (`patient.dto.ts`) : nouveau champ optionnel avec ses validateurs. Pour un booléen dans l'URL, lire la valeur brute (`rawBoolean` de `common/dto/query-transforms.ts`) : sinon `"false"` devient `true`.
2. `patient.service.ts` → `buildWhere` : ajouter la condition. Si elle touche aux commandes, réutiliser `orderScope` (sinon colonnes et filtre ne seront plus d'accord).
3. Front : `PatientFilterParams` dans `src/lib/types/query-params.ts`.
4. `src/components/patients/patients-filters.ts` : champ dans `PatientsFilters` et `EMPTY_PATIENTS_FILTERS`, clé dans `URL_KEYS`, lecture dans `readPatientsUrlState`, écriture dans `patientsUrlSearch`, envoi à l'API.
5. `patients-toolbar.tsx` : le contrôle (réutiliser `components/shared/filter-select.tsx`).
6. Textes dans `dict.list-ui-domain.ts` ou `dict.patient-desk-domain.ts`.
7. Ajouter un cas dans `src/patients/services/patient.service.list.spec.ts`.

### Recette 3 — Je veux changer les étapes de l'onboarding (ex. rendre la photo obligatoire)

1. `src/lib/hooks/use-onboarding.ts` : dans `useOnboardingStatus`, ajouter la condition (ex. `Boolean(user?.avatarUrl)` dans `profileComplete` pour un praticien).
2. Si vous ajoutez un écran : l'ajouter à `ONBOARDING_STEPS` dans `src/lib/onboarding/step-redirect.ts` (dans l'ordre), dans `nextOnboardingPath`, créer la page sous `src/app/onboarding/<etape>/page.tsx` avec `OnboardingShell`, et adapter `/onboarding/pending` qui refait ses propres contrôles.
3. Mettre à jour `src/lib/onboarding/step-redirect.test.mjs`.
4. Textes dans `dict.auth-domain.ts` (`onboardingPages`).
5. Si la règle doit vraiment protéger quelque chose, l'ajouter aussi côté backend : aujourd'hui l'API ne vérifie ni l'e-mail ni l'approbation.
6. Vérifier avec un compte neuf : inscription → code → chaque étape, à 375 px.

### Recette 4 — Je veux créer un compte admin, technicienne ou praticien à la main (sans code)

1. Se connecter en admin, aller sur `/dashboard/users`, bouton de création.
2. Choisir le rôle. Pour une technicienne, laisser « générer un mot de passe temporaire » ; copier le mot de passe affiché **une seule fois** et le lui transmettre par un canal sûr.
3. Pour un admin, un designer ou un praticien créé à la main : ouvrir sa fiche → onglet *Compte* → activer « E-mail vérifié » et enregistrer, puis **Approuver** dans la liste. Sinon il sera bloqué sur l'écran de vérification ou d'attente. Un praticien devra quand même remplir son cabinet à la première connexion.
4. Un super admin ne peut être créé que par un super admin. Le tout premier se crée avec le script `src/scripts/create-super-admin.ts` (commande dans le conteneur : voir le chapitre 02). Toujours définir `SUPER_ADMIN_EMAIL` et `SUPER_ADMIN_PASSWORD` : le script a des valeurs par défaut dans le code.

### Recette 5 — Je veux ajouter un nouveau type de notification

1. `schema.prisma` : nouvelle valeur dans `enum NotificationType`.
2. Migration **à part**, avec seulement `ALTER TYPE "NotificationType" ADD VALUE '...';` (PostgreSQL ne peut pas utiliser une valeur d'enum dans la transaction qui la crée : voir `20261127000000_spec_enums`).
3. `src/notifications/events/notification-events.ts` : nom de l'événement + type du payload.
4. Dans le service métier : `this.events.emit(NotificationEvents.MonEvenement, payload)` **après** l'écriture en base.
5. `src/notifications/listeners/notifications.listener.ts` : méthode `@OnEvent(..., { async: true })` dans `this.safe(...)`, texte `{ en, fr }`, `link` en chemin, `create` ou `broadcastToAdmins`.
6. Front : valeur dans `enum NotificationType` de `src/lib/types/notifications.ts`, icône éventuelle dans `TYPE_ICON` de `notification-bell.tsx`.
7. Test dans `notifications.listener.spec.ts`.

### Recette 6 — Je veux ajouter une carte de chiffres à l'accueil praticien

1. `src/dashboard/services/doctor-dashboard.service.ts` → `getKpis` : calculer la valeur (toujours filtrée sur le `doctorId` de l'appelant).
2. Si la valeur dépend d'un nouvel événement, invalider le cache dans `dashboard/listeners/dashboard-events.listener.ts` (sinon elle reste fausse jusqu'à 30 s).
3. Front : type dans `src/lib/types/dashboard.ts`, nouvelle `KpiCard` dans `components/dashboard/doctor-dashboard.tsx`.
4. Texte : dans un fichier `dict.*-domain.ts`, sous une clé de premier niveau **nouvelle ou propre à ce fichier** (voir Pièges : `dashboard.*` vit dans `dict.ts`).
5. Vérifier à 375 px puis sur ordinateur.

### Recette 7 — Je veux changer le slider de l'accueil praticien

- **Ajouter une image ou une vidéo** : aucun code. Admin → `/dashboard/media` (ordinateur et/ou téléphone, ordre, activer). Tous les praticiens connectés la voient tout de suite (événement `slider:changed`).
- **Changer les slides « cadeau / monitoring / packs »** : c'est du code dans `components/dashboard/dashboard-promo-slider.tsx` (liste `slides`, composants `MonitoringSlide`, `PacksSlide`) ; textes dans `dict.commerce-domain.ts` (`dashboardPromo`). Lancer `node --test src/components/dashboard/dashboard-promo-slider.test.mjs`.

### Recette 8 — Je veux changer les limites anti-abus de connexion

1. Par IP : `@Throttle({ long: { limit, ttl } })` au-dessus de la route dans `src/auth/controllers/auth.controller.ts`.
2. Par compte : `MAX_ATTEMPTS` et `LOCK_DURATION_MS` dans `signIn` (`auth.service.ts`), `MAX_VERIFY_ATTEMPTS` dans `verifyEmail`.
3. Mettre à jour `auth.service.spec.ts`, lancer `npx jest src/auth`.

## Demander à une IA

```text
Contexte : je maintiens Oralign (NestJS + Prisma + PostgreSQL côté backend,
Next.js 16 App Router + React 19 + TanStack Query v5 + Tailwind v4/shadcn côté
frontend). Je te colle le chapitre 15 du manuel (comptes, patients,
utilisateurs, tableau de bord) puis les fichiers :
- oralign-backend/prisma/schema.prisma (models User, DentistProfile, Patient)
- oralign-backend/src/patients/dto/patient.dto.ts
- oralign-backend/src/patients/services/patient.service.ts
- oralign-frontend/src/components/patients/patients-filters.ts
- oralign-frontend/src/components/patients/patients-toolbar.tsx

Demande : <décris ici le changement, ex. « ajouter un filtre par ville du patient »>.

Règles à respecter :
- un praticien ne voit que ses patients ; l'admin tous ; designer et technicienne 403 ;
- les dates de liste sont des jours Africa/Tunis (businessDayRange / formatBusinessDay) ;
- un booléen de query string se lit brut (rawBoolean), car "false" devient true sinon ;
- textes FR + EN dans un fichier src/lib/i18n/dict.*-domain.ts, jamais dans dict.ts ;
- ne pas modifier src/components/ui/* (base shadcn) ;
- écran conçu d'abord pour un téléphone de 375 px ;
- garder les fins de ligne de chaque fichier.
Donne-moi les changements fichier par fichier, dans l'ordre schema → migration →
DTO → service → type front → filtres → composant → i18n → tests, puis comment
vérifier.
```

```text
Contexte : je te colle le chapitre 15 du manuel Oralign et les fichiers
oralign-backend/src/auth/services/auth.service.ts,
oralign-backend/src/auth/strategies/jwt.strategy.ts,
oralign-backend/src/users/services/user.service.ts,
oralign-frontend/src/lib/hooks/use-onboarding.ts.

Question : <ex. « un praticien dit qu'il reste bloqué sur l'écran d'attente
après approbation, que vérifier ? »>.

Rappels : l'approbation et la vérification de l'e-mail ne sont contrôlées
que par le frontend (OnboardingGuard) ; JwtStrategy relit l'utilisateur en
base à chaque requête ; tokenVersion révoque les sessions ; dormant
(inactiveSince) ≠ bloqué (isActive=false). Réponds en étapes simples avec les
requêtes SQL ou appels API exacts pour vérifier l'état du compte.
```

## Pièges connus

- **Approbation et e-mail vérifié : contrôle front seulement.** Un praticien `pending` qui appelle l'API directement n'est pas refusé. Toute route sensible ajoutée plus tard doit faire son propre contrôle.
- **Compte créé par l'admin (hors technicienne) = non vérifié et en attente.** Sans les deux interrupteurs (recette 4), la personne reste coincée dans l'onboarding.
- **Tests qui échouent « à la connexion » sans raison** : la limite 10 connexions / 15 min / IP est en mémoire du processus backend. Relancer plusieurs fois les scripts `scripts/test-*.sh` la déclenche. Redémarrer le conteneur backend la remet à zéro. Le verrouillage **par compte** (5 erreurs) est en base et ne s'efface pas au redémarrage : attendre 15 min.
- **`@Roles` silencieux** : `RolesGuard` n'est pas global. Un contrôleur sans `@UseGuards(JwtAuthGuard, RolesGuard)` ignore ses `@Roles` (seule la connexion est exigée, car le garde JWT, lui, est global).
- **`includeDeleted=false` est lu comme vrai** sur `GET /patients` (conversion implicite avant la transformation). Ne jamais l'envoyer à `false` : l'omettre.
- **Corbeille patient** : le bouton est grisé seulement si l'appelant voit des commandes (`ordersCount`). Après une réaffectation du patient par l'admin, le praticien peut cliquer et recevoir le 409 : c'est normal.
- **409 même pour une commande terminée** : l'archivage compte toutes les commandes non archivées, pas seulement les « actives », malgré le texte du message.
- **Ne jamais ajouter « Dr » devant `fullName`** : le nom enregistré contient déjà « Dr. » pour un praticien et aucun titre pour une clinique. Ajouter « Dr » donnait « Dr Dr. Nom » ou « Dr SOS Dentaire » (corrigé le 17 décembre 2026 dans les notifications, `clinic-view-dialog.tsx`, `treatment-fee-receipt-dialog.tsx`, `quote-pack-panel.tsx` et la page patient `created_for_you`). Afficher le nom tel quel. Seule exception voulue : `app-sidebar.tsx` remet le nom de famille en premier mais garde le « Dr. » existant. Un compte créé par l'admin avec un nom sans « Dr. » s'affiche sans titre.
- **Si le praticien ferme la page avant « Profil »**, la connexion suivante saute cette étape (profil déjà complet). Il peut ajouter sa photo dans « Mon compte ».
- **Clés i18n** : les fichiers `dict.*-domain.ts` sont fusionnés par un simple `...` en haut de `dict.ts`. Une clé de premier niveau déjà définie dans `dict.ts` (ex. `dashboard`) écrase celle du même nom dans un fichier domaine. Utiliser une clé de premier niveau propre au fichier domaine.
- **Panneau patient sur un écran large** : la largeur vient de `data-[side=right]:sm:max-w-[560px]` ; sans ce sélecteur, la base shadcn limite la feuille.
- **`usePhoneLayout` vaut `null` au premier rendu** (le serveur ne connaît pas l'écran) : la fiche ne s'affiche qu'au rendu suivant. Ne pas « corriger » en devinant une valeur, sinon le panneau de droite clignote sur téléphone.
- **Le script `create-super-admin.ts` a un mot de passe par défaut dans le code** si `SUPER_ADMIN_PASSWORD` n'est pas défini. Toujours le définir, puis changer le mot de passe après la première connexion.
- **Pousser sur `main` ne déploie pas** : le déploiement se fait à la main sur le serveur avec `scripts/deploy.sh` (voir [Déploiement](../06-deploiement.md)).

## Tests

**Backend (jest)**, dans `oralign-backend` :

- Comptes : `src/auth/**/*.spec.ts` (service, DTO, JWT, garde mot de passe temporaire + liste autorisée), `src/users/**/*.spec.ts` (service, suppression, remise de mot de passe, activité, contrôleur, dépôt, DTO), `src/users/activity/*.spec.ts` (règles d'inactivité, balayage, blocage des commandes).
- Cabinet : `src/dentist-profile/**/*.spec.ts` (rôles des routes, recherche, DTO, service, dépôt).
- Patients : `src/patients/dto/patient.dto.spec.ts`, `src/patients/services/patient.service.list.spec.ts`.
- Tableau de bord : `src/dashboard/**/*.spec.ts` (badges, revenus, charges praticien, packs, listener).
- Notifications : `src/notifications/**/*.spec.ts`. Support / communauté : `support.service.retention.spec.ts`, `community-submission.service.deletion.spec.ts`.
- Pas de test pour `slider-media`, `working-hours`, `appointments`.

```bash
cd oralign-backend
npx jest src/auth src/users src/dentist-profile src/patients
npx jest src/dashboard src/notifications src/support src/community
```

**Frontend (`node --test`, Node 22.18 ou plus)**, dans `oralign-frontend` :

```bash
cd oralign-frontend
node --test src/lib/onboarding/step-redirect.test.mjs src/lib/doctor/*.test.mjs \
  src/lib/account-activity/account-activity.test.mjs src/components/dashboard/*.test.mjs \
  src/components/notifications/bell-message-clamp.test.mjs src/lib/realtime/dashboard-invalidation.test.mjs
npx tsc --noEmit
npx eslint
```

Il n'y a pas de test unitaire pour `patients-filters.ts` ni `users-filters.ts` (état URL) : vérifier à la main en collant une URL avec filtres.

**Scripts de bout en bout** (pile lancée, API sur `localhost:3000`) : `scripts/test-notifications.sh` (cloche, boîte de réception par utilisateur), `scripts/test-deletion-policy.sh` (archives, restaurations, 409), `scripts/test-welcome-gift.sh` (cadeau, dont le réglage admin). Attention à la limite de connexions (voir Pièges). Les commandes Docker exactes sont au [chapitre 02](../02-installation-et-outils.md).
