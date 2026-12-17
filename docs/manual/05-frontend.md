# 5. Frontend (Next.js)

> **B tounsi :** El frontend howa kol chay ychoufou el user fel navigateur : el site vitrine public (FR / EN / AR) w el application (tableau de bord, compte, onboarding, FR / EN). Houni tal9a win tetkhabba kol page, kifeh el login w el menus 7asb el rôle ykhdmou, kifeh nkallmou el API, w kifeh tzid page, texte wala champ men ghir ma tkasser chay.

## En bref

- Le frontend est l'application `oralign-frontend` : **Next.js 16** (App Router), **React 19**, **Tailwind CSS 4** + composants **shadcn/ui**, **TanStack Query v5** pour les données, **axios** pour les appels HTTP, **react-hook-form + zod** pour les formulaires, **sonner** pour les messages (toasts), icônes **lucide-react**.
- Il tourne sur le port **3001** (le backend NestJS sur le port 3000). Le port vient de `PORT` dans `.env.local` (script `scripts/run-next.mjs`), 3001 par défaut.
- Une seule application contient deux mondes :
  1. **Le site vitrine public** (pages marketing, blog, annuaire des praticiens, QR) : français à la racine, anglais sous `/en`, arabe (de droite à gauche) sous `/ar`. Surtout des composants serveur, pensés pour Google.
  2. **L'application connectée** (`/dashboard`, `/account`, `/onboarding`) : composants client, français et anglais seulement.
- Rôles (enum `UserRole` dans `src/lib/types/enums.ts`, valeurs en minuscules) : `dentist`, `admin`, `super_admin`, `technician` (atelier, écrans de production seulement), `designer` (lecture des commandes). Dans le code, `isAdmin` = `admin` **ou** `super_admin`.
- Ce chapitre décrit le socle commun (routes, connexion, API, traductions, design, formulaires, erreurs, vérifications). Chaque écran métier est expliqué dans son chapitre de module : [Commandes](modules/10-commandes.md), [Plans de traitement](modules/11-plans-de-traitement.md), [Devis, packs, fidélité](modules/12-devis-packs-fidelite.md), [Factures et paiements](modules/13-factures-paiements.md), [Production](modules/14-production-labo.md), [Comptes, patients, utilisateurs](modules/15-comptes-patients-utilisateurs.md), [Site vitrine, blog, marketing](modules/16-site-vitrine-blog-marketing.md).

## Carte des dossiers

Tous les chemins ci-dessous partent de `oralign-frontend/`.

### Les routes (`src/app`)

Dans l'App Router, **un dossier = un morceau d'URL** et le fichier `page.tsx` dedans est la page. Un dossier entre parenthèses, comme `(showcase)`, est un **groupe de routes** : il partage un layout mais n'ajoute rien à l'URL. Un dossier entre crochets, comme `[id]`, est un **paramètre** d'URL.

| URL | Dossier | Qui la voit |
|---|---|---|
| `/`, `/cas`, `/prix`, `/guide`, `/praticiens`, `/communaute`, `/aligneurs-adolescents`, `/qui-sommes-nous`, `/contact`, `/shop`, la page de comparaison, les pages légales (`/mentions-legales`, `/conditions-vente`, …) | `src/app/(showcase)/<dossier>/page.tsx` | Public (français) |
| `/blog`, `/blog/<slug>` | `src/app/(showcase)/blog/` | Public |
| `/trouver-un-praticien`, `/trouver-un-praticien/<praticien>`, `/trouver-un-praticien/ville/<ville>` | `src/app/(showcase)/trouver-un-praticien/` | Public |
| `/en`, `/ar`, `/en/<slug>`, `/ar/<slug>`, `/<lang>/<slug>/<praticien>`, `/<lang>/<slug>/ville/<ville>` | `src/app/[lang]/` (seuls `en` et `ar` sont acceptés, le reste donne 404) | Public (anglais, arabe) |
| `/qr` (+ `/qr/contact.vcf`) | `src/app/(qr)/qr/` | Public (carte d'accueil des QR codes imprimés) |
| `/created_for_you/<token>` | `src/app/created_for_you/[token]/` | Patient qui a reçu le lien du plan de traitement (pas de compte) |
| `/login`, `/signup`, `/forgot-password` | `src/app/login/`, `signup/`, `forgot-password/` | Visiteur non connecté (un connecté est renvoyé vers `/dashboard`) |
| `/reset-password`, `/verify-email`, `/auth/verify-email` | `src/app/reset-password/`, `verify-email/`, `auth/verify-email/` | Tout le monde (lien reçu par e-mail). Les deux pages « verify-email » affichent le même composant. |
| `/onboarding/profile`, `/onboarding/clinic`, `/onboarding/pending`, `/onboarding/password` | `src/app/onboarding/` | Compte connecté dont l'inscription n'est pas finie (voir « La garde d'onboarding »). Le portier ne protège que `/onboarding/password` ; les autres étapes vérifient elles-mêmes l'état du compte. |
| `/dashboard/...` | `src/app/dashboard/` | Connecté. Le menu dépend du rôle (voir « Menus selon le rôle ») |
| `/account/...` (profil, cabinet, réglages, facturation, marketing) | `src/app/account/` | Connecté |
| `/payment/return`, `/payment/fail` | `src/app/payment/` | Retour du paiement par carte (ClicToPay), voir [13. Factures et paiements](modules/13-factures-paiements.md) |
| `/401`, `/403` | `src/app/401/`, `src/app/403/` | Pages d'information (voir « Pages d'erreur ») |
| `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/llms.txt` | `src/app/sitemap.ts`, `robots.ts`, `manifest.ts`, `llms.txt/route.ts` | Robots et moteurs de recherche ([16. Site vitrine](modules/16-site-vitrine-blog-marketing.md)) |
| `/og.png`, image Open Graph par défaut | `src/app/og.png/route.tsx`, `src/app/opengraph-image.tsx` | Aperçu d'un lien partagé (WhatsApp, Facebook…) |

Fichiers spéciaux à la racine de `src/app` : `layout.tsx` (le layout racine, qui monte tous les « providers »), `globals.css` (Tailwind + thème), `error.tsx`, `global-error.tsx`, `not-found.tsx`.

Redirections dans `next.config.ts` : anciennes URL `/patient/*` et `/practitioner/*`, `/decouvrir` → `/`, `/en/discover` → `/en`, `/qr2` → `/qr`, `/production/*` → `/dashboard/production/*`. Le même fichier relaie `/uploads/*` vers l'API (photos de praticiens, logos).

Les pages du tableau de bord suivent presque toutes le même modèle : un `page.tsx` très court (souvent `'use client'` + un `<Suspense>`) qui monte un fichier `<nom>-content.tsx` voisin ou un composant de `src/components/<domaine>/`.

### Les composants (`src/components`)

| Dossier / fichier | Rôle |
|---|---|
| `ui/` | Composants de base shadcn (bouton, dialog, sheet, select, sidebar, …) **plus** quelques composants maison rangés là (`phone-input.tsx`, `country-city-picker.tsx`, `location-picker*.tsx`, `decimal-input.tsx`, `searchable-combobox.tsx`, `section-card.tsx`, `figure-row.tsx`, `image-lightbox.tsx`). Voir « Interface et design ». |
| `app-sidebar.tsx`, `nav-main.tsx`, `nav-secondary.tsx`, `nav-user.tsx`, `nav-drawer.ts` | La barre latérale du tableau de bord et ses classes pour le téléphone. |
| `site-header.tsx` | L'en-tête : bouton menu (téléphone), choix de langue, cloche de notifications. |
| `layout/language-switcher.tsx` | Le choix FR / EN de l'application. |
| `shared/` | Blocs de liste réutilisés : `list-search.tsx`, `list-pagination.tsx`, `filter-select.tsx`, `dentist-filter.tsx`, `day-range-form.tsx`, `permanent-delete-dialog.tsx`. |
| `error-pages/error-screen.tsx` | L'écran d'erreur commun (404, 500, 401, 403). |
| `dashboard/` | Pages d'accueil admin et dentiste, `onboarding-guard.tsx`, sélecteur de période, cartes KPI. |
| `orders/`, `payments/`, `invoices/`, `billing/`, `production/`, `production-admin/`, `patients/`, `users/`, `account/`, `onboarding/`, `notifications/`, `support/`, `blog/`, `marketing/`, `welcome-gift/`, `auth/` | Composants des modules (voir les chapitres de module). `orders/` est le plus gros (plus de 100 fichiers). |
| `login-form.tsx`, `signup-form.tsx`, `auth-film-panel.tsx` | Écrans de connexion et d'inscription. |

Le site vitrine a ses propres composants **dans** `src/app/(showcase)/_components/` et sa logique dans `src/app/(showcase)/_lib/` (un dossier qui commence par `_` n'est pas une route).

### La bibliothèque (`src/lib`)

| Dossier / fichier | Rôle |
|---|---|
| `api/client.ts` | Le client axios unique : URL de base, jeton, renouvellement, redirections spéciales. |
| `api/<domaine>.service.ts` | Un objet par domaine (`patientsService`, `ordersService`, …) : une fonction par appel HTTP. |
| `api/error.ts`, `api/error-copy.ts` | Classement des erreurs et messages FR / EN. |
| `api/authed-fetch.ts` | `authedFetch` / `fetchAuthedBlob` : appels `fetch` authentifiés (téléchargements, progression). |
| `hooks/use-<domaine>.ts` | Les hooks TanStack Query (lecture et écriture) ; `hooks/index.ts` les réexporte. |
| `providers/auth-provider.tsx`, `providers/query-provider.tsx` | Le contexte de connexion et le client TanStack Query. |
| `i18n/` | Le dictionnaire FR / EN de l'application (`dict.ts` + `dict.*-domain.ts`), `useT`, `use-lang.ts`. |
| `types/` | Les types TypeScript des objets de l'API (un fichier par domaine, tout réexporté par `types/index.ts`). |
| `schemas/index.ts` | Les schémas zod des formulaires. |
| `toast.ts` | Le `toast` de l'application (à importer à la place de celui de sonner). |
| `realtime/dashboard-invalidation.ts` | Ce que rafraîchit un message temps réel du socket `/dashboard`. |
| `utils.ts` (`cn`, `getAvatarUrl`), `utils/` | Petits outils : dates, jours ouvrés de Tunis, montants, téléphone, octets, impression PDF. |
| `orders/`, `payments/`, `billing/`, `packs/`, `doctor/`, `production/`, `marketing/`, `onboarding/`, `account-activity/`, `legal/`, `viewer/`, `pdf/` | Règles « pures » (sans React) d'un domaine, souvent avec un test `*.test.mjs` à côté. |
| `error-pages/copy.ts` | Textes FR / EN / AR des pages d'erreur. |

Et à côté : `src/hooks/use-mobile.ts` (`useIsMobile`, sous 768 px) et `src/hooks/use-phone-layout.ts` (`usePhoneLayout`, même seuil, `null` tant que l'écran n'est pas connu), `src/fonts/` (polices auto-hébergées), `src/proxy.ts` (le « portier », ci-dessous).

## Accès et connexion

### Le portier : `src/proxy.ts`

Avec Next.js 16, l'ancien fichier `middleware.ts` s'appelle **`proxy.ts`**. Il n'y a **pas** de `middleware.ts` dans le projet. Le portier tourne avant chaque page et décide seulement d'une redirection :

| Liste dans `proxy.ts` | Chemins | Règle |
|---|---|---|
| `PROTECTED_PREFIXES` | `/dashboard`, `/account`, `/onboarding/password` | Sans cookie `accessToken` → redirection vers `/login?from=<chemin>`. |
| `AUTH_ONLY_PATHS` | `/login`, `/signup`, `/forgot-password` | Avec cookie → redirection vers `/dashboard`. |
| `ALWAYS_PUBLIC_PREFIXES` | `/auth/verify-email`, `/reset-password`, `/verify-email` | Jamais redirigés. |
| (le reste) | tout le site vitrine, `/qr`, `/created_for_you/...`, `/payment/...` | Public. |

Détails importants :

- La comparaison se fait sur des **segments entiers** (`pathname === prefix || pathname.startsWith(prefix + '/')`) : une future page `/accountability` ne serait pas protégée par erreur.
- Le portier regarde seulement **si le cookie existe**, pas s'il est encore valide. La vraie vérification est faite par le backend à chaque appel.
- Il replie aussi `/QR` ou `/Qr` (QR codes imprimés en majuscules) vers `/qr`.
- Les fichiers statiques (`/_next`, images, polices, vidéos, `robots.txt`, `sitemap.xml`, fichiers `google*.html`) sont ignorés.

### Où sont les jetons, et comment ils se renouvellent

Tout est dans `src/lib/api/client.ts` :

- À la connexion, le backend renvoie un **jeton d'accès** (JWT valable 15 minutes, `expiresIn: '15m'` dans `oralign-backend/src/auth/auth.module.ts`) et un **jeton de renouvellement** (refresh token).
- `setTokens()` les range dans le `localStorage` (clés `accessToken` et `refreshToken`) et écrit une **copie du jeton d'accès dans un cookie** `accessToken` (`Path=/`, `SameSite=Lax`, `Secure` en HTTPS). Ce cookie n'est pas `HttpOnly` : il est écrit par JavaScript et sert seulement au portier.
- L'intercepteur de requête ajoute `Authorization: Bearer <jeton>` et `Accept-Language: fr|en` (la langue de l'application, lue dans `localStorage['oralign.dashboard.lang']`).
- L'intercepteur de réponse, sur un **401** : appelle une seule fois `POST /auth/refresh-token`, range les nouveaux jetons et rejoue la requête. Plusieurs 401 en même temps attendent **le même** renouvellement (`refreshAccessToken()`), car le refresh token change à chaque appel. Si le renouvellement échoue : jetons effacés, et retour à `/login` **seulement si la page est sous `/dashboard`**.
- Les routes d'authentification (`/auth/sign-in`, `/auth/sign-up`, `/auth/forgot-password`, …, liste `PRE_AUTH_PATHS`) ne passent jamais par le renouvellement : un 401 y veut dire « mauvais mot de passe ».
- **403 `PASSWORD_CHANGE_REQUIRED`** (compte créé par un admin avec un mot de passe provisoire) : redirection vers `/onboarding/password`.
- **403 `ACCOUNT_DORMANT`** (dentiste inactif) : le message est traduit et les écouteurs (`onAccountDormant`) relisent `/users/me`, ce qui ferme tous les boutons « Nouvelle commande ».
- Les sockets temps réel et `authedFetch` appellent `ensureValidAccessToken()`, qui renouvelle le jeton s'il lui reste moins de 30 secondes.
- La déconnexion (`useLogout` dans `src/lib/hooks/use-auth.ts`) vide le cache, efface les jetons et les brouillons de photos, puis va sur `/login`. Elle ne prévient pas le serveur (il n'y a pas de route de déconnexion côté backend).

```mermaid
sequenceDiagram
    participant P as Page
    participant C as client.ts (axios)
    participant A as API
    P->>C: GET /orders
    C->>A: Authorization: Bearer (jeton expiré)
    A-->>C: 401
    C->>A: POST /auth/refresh-token
    A-->>C: nouveaux jetons
    C->>A: GET /orders (rejouée)
    A-->>C: 200
    C-->>P: les données
```

### Le contexte d'authentification

`src/lib/providers/auth-provider.tsx` fournit `useAuth()` :

- `user` : l'utilisateur courant. Il est lu par `GET /users/me` et rangé dans le cache TanStack Query sous la clé `userKeys.currentUser()` : **une seule source de vérité**. Après une modification du profil, il suffit d'invalider ou de mettre à jour cette clé.
- `isAuthenticated`, `isAdmin` (`admin` ou `super_admin`), `isDentist`, `isTechnician`, `hasRole(role)`, `login(user)`, `logout()`.
- Si `/users/me` échoue alors qu'un jeton existe, la session est jugée morte : jetons effacés, l'application s'affiche « déconnectée ».
- Au chargement, la langue préférée du profil (`preferredLanguage`) est appliquée à l'interface.

Les providers sont montés une seule fois dans `src/app/layout.tsx`, dans cet ordre : `QueryProvider` → `AuthProvider` → `LangProvider` → `TooltipProvider`, puis le `Toaster` (messages) et `MarketingTagsLoader` (balises marketing du site public).

### Menus selon le rôle

Le menu est défini dans `src/components/app-sidebar.tsx`, dans des tableaux statiques :

- `NAV_MAIN` : chaque entrée a une clé de traduction (`titleKey`), une URL, une icône lucide et une liste `roles`. Une entrée sans `roles` est visible par tous.
- `NAV_TECHNICIAN` : le menu complet du `technician` (« Production » et « Ma journée »).
- `NAV_PRODUCTION_ADMIN` : le groupe « Production » des admins (file de production et « Pilotage »).
- `NAV_SECONDARY` (bas du menu) : Réglages (tous), Historique des paiements et Aide (tous sauf `technician`).
- Le bouton « Nouvelle commande » en haut est réservé à `dentist`, `admin`, `super_admin` ; un dentiste inactif voit un bouton grisé avec un cadenas.
- Des pastilles (badges) affichent des compteurs pour les admins (nouvelles commandes, dentistes à approuver, nouveaux virements, messages de support). Ils sont relus régulièrement et rafraîchis par socket.

Résumé de ce que voit chaque rôle :

| Rôle | Menu principal |
|---|---|
| `dentist` | Tableau de bord, Patients, Commandes, Packs + bas du menu |
| `admin`, `super_admin` | Tableau de bord, Utilisateurs, Patients, Commandes, Packs, Paiements en attente, Factures, Support, Médias, Blog, Communauté, Rapports, groupe Production (file + Pilotage) + bas du menu |
| `technician` | Production, Ma journée, Réglages |
| `designer` | Tableau de bord (panneau vide), Commandes + bas du menu |

**Attention : cacher une entrée de menu ne protège rien.** La vraie protection est le contrôle des rôles côté backend ([4. Backend](04-backend.md)). Une page réservée fait en plus une redirection côté client, par exemple `src/app/dashboard/reports/page.tsx` : `if (user && !isAdmin) router.replace('/dashboard')`.

### La garde d'onboarding

`src/components/dashboard/onboarding-guard.tsx` entoure **toutes les pages `/dashboard`** (monté dans `src/app/dashboard/layout.tsx`). Elle calcule l'état avec `useOnboardingStatus` et `nextOnboardingPath` (`src/lib/hooks/use-onboarding.ts`) et redirige dans cet ordre :

```mermaid
flowchart TD
    A[Page /dashboard demandée] --> B{Mot de passe provisoire ?}
    B -- oui --> B1["/onboarding/password"]
    B -- non --> C{E-mail vérifié ?}
    C -- non --> C1["/auth/verify-email"]
    C -- oui --> D{Profil complet ?<br/>dentiste : nom + téléphone + pays}
    D -- non --> D1["/onboarding/profile"]
    D -- oui --> E{Dentiste : cabinet + position<br/>+ au moins un jour ouvert ?}
    E -- non --> E1["/onboarding/clinic"]
    E -- oui --> F{Compte approuvé<br/>par un admin ?}
    F -- non --> F1["/onboarding/pending"]
    F -- oui --> G{technician hors des<br/>écrans de production ?}
    G -- oui --> G1["/dashboard/production"]
    G -- non --> H[La page s'affiche]
```

Pendant une redirection, la page n'est pas montée (elle n'enverrait que des requêtes refusées) : un simple « Chargement… » s'affiche. Les écrans autorisés au `technician` sont définis par `isTechnicianRoute()` : tout `/dashboard/production/...` sauf `/dashboard/production/pilotage`. Après connexion, `landingPathFor(role)` envoie le `technician` sur `/dashboard/production` et les autres sur `/dashboard`.

À savoir : `/account/...` n'a **pas** cette garde (son layout ne la monte pas). Un compte pas encore approuvé peut donc ouvrir ses réglages ; le backend refuse ce qui doit l'être.

## Appeler l'API

### Le client et les services

- On n'appelle **jamais** `axios` ou `fetch` directement depuis un composant. On passe par un service de `src/lib/api/` qui utilise `apiClient` (importé de `./client`). Exemple réel : `src/lib/api/patients.service.ts` (`apiClient.get('/patients', { params })`, `apiClient.put('/patients/:id', data)`…).
- Les chemins des services commencent par la ressource (`/patients`), sans `/api` : l'URL de base le contient déjà.
- Pour un envoi de fichier, passer un `FormData` sans fixer `Content-Type` : axios met lui-même `multipart/form-data` avec la bonne frontière. Le client ne fixe volontairement aucun `Content-Type` par défaut (sinon axios transforme le `FormData` en JSON et le backend reçoit « No file uploaded »).
- Délai maximum d'une requête axios : 30 secondes (`timeout: 30000`). Les gros envois (CBCT, ZIP) utilisent d'autres outils (`api/chunked-upload.ts`, voir [10. Commandes](modules/10-commandes.md)).
- Téléchargements protégés avec progression ou annulation : `authedFetch()` / `fetchAuthedBlob()` (`api/authed-fetch.ts`), jamais un `fetch` avec un jeton lu à la main.

### Variables d'environnement

Fichier `oralign-frontend/.env.local` en local (modèle : `.env.example`). Seulement les noms ici :

| Variable | Rôle |
|---|---|
| `NEXT_PUBLIC_API_URL` | URL de l'API vue par le navigateur, `/api` compris. En local sous Windows : utiliser `127.0.0.1`, pas `localhost` (voir « Pièges connus »). |
| `API_INTERNAL_URL` | URL de l'API vue **depuis le serveur Next** (dans Docker : le nom du service backend). Utilisée par les pages serveur du site vitrine et par le relais `/uploads`. |
| `NEXT_PUBLIC_APP_URL` | URL publique du site (balises SEO, `metadataBase`). |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Jeton Search Console (vide en local). |
| `NEXT_PUBLIC_ORALIGN_GUIDE_*_VIDEO_URL` | Vidéos optionnelles du guide de port des aligneurs. |
| `PORT` | Port du serveur Next (3001 par défaut). |

Une variable `NEXT_PUBLIC_*` est **copiée dans le JavaScript** au démarrage de `npm run dev` et au moment du `next build` (le `Dockerfile` la reçoit en `ARG`). Après l'avoir changée : redémarrer le serveur de dev, ou reconstruire l'image en production.

L'API doit aussi accepter l'origine du site : côté backend, `FRONTEND_URL` (+ `CORS_ORIGINS`) dans `oralign-backend/src/common/config/cors.ts`. En développement, `localhost`, `127.0.0.1` et `[::1]` sont équivalents.

### Erreurs : classement, messages, toasts

- `classifyApiError(error)` (`src/lib/api/error.ts`) range chaque échec dans une **sorte** (`kind`) : `offline` (pas de réseau), `timeout` (la requête a peut-être été exécutée), `network` (pas de réponse : DNS, TLS, connexion coupée, ou réponse bloquée par CORS), `upstream` (502/503/504, l'API redémarre), `throttled` (429), `auth` (401), `forbidden` (403), `not_found`, `conflict` (409), `validation` (400/422), `payload_too_large` (413), `server` (500), `unknown`.
- Le message affiché est celui du backend s'il en donne un (sauf pour `upstream` et `throttled`), sinon le texte FR / EN de `src/lib/api/error-copy.ts`. Ces textes sont gardés hors du dictionnaire exprès : `lib/api` doit rester léger.
- Fonctions à utiliser : `extractApiErrorMessage(error)` (texte), `extractApiError(error)` (`status`, `message`, `errorCode`), `toastMutationError(error)` (toast d'erreur ; un 409 reste 9 secondes à l'écran car c'est une explication), `isDeletionBlocked(error)` (409 `DELETION_BLOCKED`).
- Les écrans de connexion ont leur propre traduction des codes d'erreur : `getApiErrorMessage()` dans `src/lib/hooks/use-auth.ts`.
- **Toasts** : toujours `import { toast } from '@/lib/toast'`, jamais depuis `sonner`. Ce module ajoute des durées par type (succès 3 s, avertissement 5 s, erreur 6 s) et évite les doublons (un même message remplace l'ancien au lieu de s'empiler). Le `Toaster` est réglé dans `src/components/ui/sonner.tsx`, son style dans `globals.css` (`.toaster …`).

### TanStack Query : conventions

TanStack Query garde en mémoire (cache) les réponses de l'API et les relit quand il faut. Réglages globaux dans `src/lib/providers/query-provider.tsx` :

- lectures : données « fraîches » 5 minutes (`staleTime`), pas de relecture au retour sur l'onglet, **2 nouvelles tentatives** espacées seulement si l'erreur est sans risque (`isRetryableApiError`) ;
- écritures (mutations) : **jamais rejouées automatiquement** (une écriture qui a expiré a peut-être été appliquée ; la rejouer crée des doublons).

Conventions dans `src/lib/hooks/` (modèle simple : `use-patients.ts`) :

1. Une **fabrique de clés** par domaine :
   ```ts
   export const patientKeys = {
     all: ['patients'] as const,
     lists: () => [...patientKeys.all, 'list'] as const,
     list: (params?: PatientFilterParams) => [...patientKeys.lists(), params] as const,
     details: () => [...patientKeys.all, 'detail'] as const,
     detail: (id: string) => [...patientKeys.details(), id] as const,
   };
   ```
   Les filtres font partie de la clé : changer un filtre lance une nouvelle lecture.
2. Une lecture = `useQuery({ queryKey: xKeys.list(params), queryFn: () => xService.getX(params) })`. Pour une liste paginée qui ne doit pas « clignoter » : `placeholderData: keepPreviousData`.
3. Une écriture = `useMutation` avec, dans `onSuccess`, `queryClient.invalidateQueries({ queryKey: xKeys.lists() })` (et `setQueryData(xKeys.detail(id), …)` après une mise à jour), puis `toast.success(t('…'))` ; dans `onError`, `toastMutationError(error)`.
4. Quand une écriture touche un autre domaine, invalider aussi ses clés (exemple : les clés des commandes sont dans `hooks/order-keys.ts` pour être partagées sans import circulaire).
5. Nouveau fichier de hooks : l'ajouter à `src/lib/hooks/index.ts`.

### Temps réel (sockets)

Quelques écrans reçoivent des événements Socket.IO (`socket.io-client`) : `use-dashboard-socket.ts` (espace `/dashboard`), `use-support-socket.ts`, `use-treatment-chat-socket.ts`. Un événement ne transporte pas les données : il **invalide** des clés TanStack Query, qui relisent l'API. Ce qu'un message `stats:invalidate` rafraîchit est décrit dans `src/lib/realtime/dashboard-invalidation.ts` (avec son test).

### Clés d'idempotence

Une **clé d'idempotence** est un identifiant unique envoyé dans l'en-tête `Idempotency-Key`. Si la même requête arrive deux fois (double clic, réseau qui coupe), le backend reconnaît la clé et ne crée pas de doublon. Elle est utilisée pour :

- la création d'une commande (`components/orders/order-wizard.tsx`, `createKeyRef`, envoyée par `ordersService`) ;
- les déclarations de paiement et de virement (`components/orders/treatment-fee-payment-dialog.tsx`, `quote-pack-panel.tsx`, `components/payments/record-transfer-fields.tsx`, générateur `src/lib/payments/idempotency.ts`) ;
- les demandes supplémentaires (`components/orders/supplemental/use-create-supplemental-draft.ts`) ;
- les déclarations de production (`components/production/declare-form.tsx`, générateur dans `src/lib/api/production.service.ts`).

Règle : générer la clé **une fois par action voulue** (dans un `useRef`), la renvoyer telle quelle en cas de nouvel essai, et en créer une nouvelle seulement quand l'action est réussie ou abandonnée. Ne l'ajouter que si la route backend la gère (voir le contrôleur).

## Traductions (i18n)

Il y a **deux systèmes de langue séparés**. Ne pas les mélanger.

### L'application : FR / EN (`src/lib/i18n/`)

- Le dictionnaire est un gros objet TypeScript : `dict.ts` importe et **étale** (`...domainDict`) des fichiers de domaine `dict.<domaine>-domain.ts` (`dict.payments-desk-domain.ts`, `dict.production-domain.ts`, `dict.patient-desk-domain.ts`, …), puis ajoute ses propres sections (`common`, `orders`, `chrome`, `toasts`, …).
- Chaque feuille a la forme `{ en: '…', fr: '…' } as T`. Pas d'arabe dans l'application.
- Dans un composant client : `const { t, lang } = useT();` puis `t('patientDesk.validation.email')` ou, avec une variable, `t('sidebarBadges.orders', { count: 3 })` (le texte contient `{count}`).
- Hors composant (hook, module) : `translate(chemin, lang, vars)` de `dict.ts`.
- `t()` applique aussi une règle typographique (`typography.ts`) : « 19 % » ne se coupe jamais entre le nombre et le signe.
- La langue est stockée dans `localStorage['oralign.dashboard.lang']` (`use-lang.ts`). La langue par défaut est **l'anglais** (`DEFAULT_LANG = 'en'`) jusqu'à ce que le profil (`preferredLanguage`) soit lu. Le sélecteur de l'en-tête enregistre aussi le choix sur le profil : le backend s'en sert pour les e-mails et notifications.
- **Les clés ne sont pas vérifiées par TypeScript** : `t()` accepte n'importe quelle chaîne (le commentaire en tête de `dict.ts` dit le contraire, il est dépassé). Une clé fausse **affiche son chemin à l'écran** (par exemple `patientDesk.validation.emial`). Il faut donc regarder l'écran dans les deux langues.

**Règle du projet** : ne plus ajouter de clés dans le grand `dict.ts`. Les nouveaux textes vont dans un fichier `dict.<domaine>-domain.ts`.

> **B tounsi :** Kol fichier `dict.*-domain.ts` 3andou namespace (el clé el louwla) wa7dou. El fusion fi `dict.ts` sat7iya : ken zouz fichiers 3andhom nafs el clé el louwla, wa7ed yfasakh el ekher bla 7atta erreur, w ken `dict.ts` 3andou section b nafs el esm (kima `chrome` wala `toasts`), hiya elli terba7. Ma t7ottech klem jdid ta7t `chrome.nav` wala `toasts` men fichier domaine : a3mel namespace jdid.

### Le site vitrine : FR / EN / AR (`src/app/(showcase)/_lib/i18n/`)

- Dictionnaire séparé `dict.ts` avec des feuilles `{ fr, en, ar }`, hook `useShowcaseLang()` (`lang-context.tsx`), stockage `localStorage['oralign.showcase.lang']`, français par défaut.
- Les pages marketing ont une **URL par langue** : français à la racine, anglais sous `/en/…`, arabe sous `/ar/…` (layout `src/app/[lang]/layout.tsx`, qui « force » la langue de l'URL). Changer de langue sur ces pages **navigue** vers l'URL sœur. Le blog et les pages légales gardent un simple changement sur place.
- En arabe, le provider met `dir="rtl"` sur `<html>`. Le provider de l'application ne touche pas à `<html>` quand un élément `[data-theme="showcase"]` est à l'écran, pour ne pas écraser ce réglage.
- Tout le détail (registre des pages, slugs, hreflang) est dans [16. Site vitrine, blog et marketing](modules/16-site-vitrine-blog-marketing.md).

## Interface et design

### Base shadcn (`components/ui`)

shadcn/ui n'est pas une bibliothèque installée : ses composants ont été **copiés** dans `src/components/ui/` (style `radix-nova`, voir `components.json`) et reposent sur Radix UI.

- Règle du projet : **ne pas modifier `components/ui/*`** pour un besoin d'écran. Un changement là touche toutes les pages. On ajuste à l'endroit où on utilise le composant (classes passées en `className`), ou dans `globals.css` pour un réglage global.
- Ce dossier a déjà été modifié volontairement, avec précaution : `sidebar.tsx` (ouverture animée par `clip-path` pour la performance, `useSidebarActions`, `useRailLayout`) utilise même les traductions de l'application. Le dossier contient aussi des composants maison (liste dans « Carte des dossiers »). Avant de toucher un de ces fichiers, lire ses commentaires.
- Exemple de réglage fait sans toucher au composant : la largeur du tiroir téléphone est fixée par `sidebar.tsx` à `10rem` et **surchargée** dans `globals.css` (`[data-slot="sidebar"][data-mobile="true"] { --sidebar-width: min(18rem, calc(100vw - 3.5rem)) !important; }`).

### Blocs partagés

Avant d'écrire un composant de liste, regarder `src/components/shared/` (recherche, pagination, filtre déroulant, filtre par dentiste, choix de période, dialogue de suppression définitive). Pour les cartes et lignes de chiffres : `ui/section-card.tsx`, `ui/figure-row.tsx`. Pour un téléphone : `ui/phone-input.tsx` (format international E.164).

### Mise en page : barre latérale, en-tête, tiroir

`src/app/dashboard/layout.tsx` (et `src/app/account/layout.tsx`, même structure) assemble : `SidebarProvider` → `AppSidebar` (variante `sidebar`, repliable en rail d'icônes) → `SidebarInset` qui contient `SiteHeader` puis la page. Le dashboard ajoute `OnboardingGuard` autour de la page et la bulle de support (`SupportBubble`, dentistes seulement). Le compte ajoute ses onglets (`AccountNavTabs`).

- **Sur ordinateur** (768 px et plus) : la barre est un rail d'icônes fermé au chargement. Elle s'ouvre au survol de la souris et se referme 220 ms après la sortie. Son état n'est pas mémorisé.
- **Sur téléphone** (moins de 768 px) : la barre devient un **tiroir** (composant `Sheet`, marqué `data-mobile="true"`) ouvert par le bouton menu de l'en-tête. Les classes `DRAWER_ROW`, `DRAWER_CTA`, `DRAWER_LABEL` de `src/components/nav-drawer.ts` donnent des lignes d'au moins 44 px et des libellés qui passent à la ligne au lieu d'être coupés.
- **En-tête** (`site-header.tsx`) : hauteur fixe, bouton menu (téléphone seulement), choix de langue, cloche de notifications (pas pour le `technician`).

<img src="images/a-dashboard-desktop.jpg" alt="Le cadre de l'application (admin, ordinateur) : barre latérale repliée à gauche, en-tête avec langue et cloche." width="820">

*Le cadre de l'application (admin, ordinateur) : barre latérale repliée à gauche, en-tête avec langue et cloche.*

<img src="images/d-drawer-phone.jpg" alt="Le menu du praticien sur téléphone (tiroir ouvert)." width="300">

*Le menu du praticien sur téléphone (tiroir ouvert).*

<img src="images/t-drawer-phone.jpg" alt="Le menu de la technicienne sur téléphone : seulement la production." width="300">

*Le menu de la technicienne sur téléphone : seulement la production.*

### Règles de design appliquées dans le code

- **Téléphone d'abord.** Chaque écran est conçu et vérifié d'abord à **375 px** de large, puis sur ordinateur. Pas de défilement horizontal, une seule action principale par zone, pas de rangée de 4 boutons.
- **Cibles tactiles d'au moins 44 px.** Le code utilise des constantes **locales**, déclarées en haut du composant (jamais dans `components/ui`) : `const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';` et `const FIELD = 'h-11 sm:h-9 pointer-coarse:h-12';` (exemples : `components/notifications/notification-bell.tsx`, `components/orders/quote-review.tsx`). `pointer-coarse:` vise les écrans tactiles.
- **Champs de saisie en 16 px sur téléphone** (`text-base md:text-sm`), sinon l'iPhone zoome.
- **Graisse des titres : `font-semibold`, pas `font-medium`.** La police de l'application est la police système (`--font-sans: "Segoe UI", "Helvetica Neue", Helvetica, Arial, sans-serif` dans `globals.css`) ; Segoe UI n'a pas de graisse 500, donc `font-medium` s'affiche comme du texte normal. On trouve encore beaucoup de `font-medium` dans l'ancien code.
- **Montants** : `whitespace-nowrap` et chiffres tabulaires ; un bouton dont le libellé contient un montant doit pouvoir passer à la ligne (`min-h-…`, pas `h-…`).
- **Rangées de boutons** : garder `flex-wrap`.
- **Texte discret sur fond gris opaque** : `text-foreground/60` à `/70`, pas `text-muted-foreground` (contraste insuffisant).
- **Fenêtres larges** : `DialogContent` impose `sm:max-w-sm` (384 px). Pour un dialog plus large, surcharger au même point de rupture : `sm:max-w-[600px] lg:max-w-[920px]` (un simple `max-w-4xl` perd sur ordinateur).
- **Un champ `sr-only` ou `absolute` dans un dialog** doit avoir un parent `relative`, sinon le dialog « saute » au focus.

Il n'y a **pas** de fichier `DESIGN.md` sur `main` (celui d'une ancienne refonte de la vitrine n'a pas été retenu).

### Polices et icônes

- **Application** : police système (voir ci-dessus), aucun fichier à charger.
- **Site vitrine, visionneuse patient, cadeau de bienvenue** : polices **auto-hébergées** dans `src/fonts/` (Jost, DM Sans, Playfair Display, avec leurs licences OFL et un `README.md`), chargées avec `next/font/local` dans `src/app/(showcase)/_components/showcase-chrome.tsx`, `src/app/created_for_you/layout.tsx` et `src/components/welcome-gift/fonts.ts`.
- **Interdit : `next/font/google`.** Cette fonction télécharge les polices chez Google pendant `next build` ; une réponse de Google a déjà cassé la construction en production.
- Avec Turbopack, une police locale prend **le nom de la constante** : nommer la constante comme la police (`jost`, `dmSans`, `playfairDisplay`), jamais `sans` ou `serif`.
- **Icônes** : `lucide-react` uniquement (`import { PlusIcon } from 'lucide-react'`).

## Formulaires, état et URL

### Formulaires

Modèle : **react-hook-form** (gère l'état du formulaire) + **zod** (décrit les règles) via `zodResolver`. Exemples : `src/components/patients/patient-form-sheet.tsx`, `src/components/account/profile-form.tsx`, `src/components/users/create-user-dialog.tsx`.

1. Le schéma est dans `src/lib/schemas/index.ts` (exemple `createPatientSchema`). Les **messages d'erreur sont des clés de traduction** (`'patientDesk.validation.email'`), traduites à l'affichage avec `t(errors.email?.message)`.
2. Les champs vides deviennent `undefined` avant validation (`z.preprocess(normalizeOptionalString, …)`), pour qu'un champ facultatif vidé ne déclenche pas d'erreur.
3. Avant l'envoi, une fonction transforme les valeurs du formulaire en objet pour l'API (exemple `normalizePatientForm`) : à la création on omet les champs vides, à la modification on envoie `null` pour effacer une valeur.
4. L'envoi passe par un hook de mutation (`useCreatePatient`, `useUpdatePatient`…), qui affiche le toast.

Le grand formulaire de commande (`components/orders/order-wizard.tsx`) a ses propres règles : voir [10. Commandes](modules/10-commandes.md).

### État dans l'URL

Les listes gardent leurs filtres dans l'adresse (`?search=…&role=…&page=2`), pour qu'un lien ou un rechargement ramène au même écran. Le modèle (`src/components/users/users-filters.ts` + `src/app/dashboard/users/users-content.tsx`, même chose dans `components/patients/patients-filters.ts`) :

1. Un module **pur** fait les conversions : `readXUrlState(searchParams)` (URL → état, valeurs inconnues ignorées), `xUrlSearch(state, window.location.search)` (état → query string, valeurs par défaut omises, paramètres étrangers gardés), `toXFilterParams(filters, page)` (état → paramètres de l'API).
2. La page lit l'URL **une seule fois** au montage (`useState(() => readXUrlState(searchParams))`).
3. À chaque changement d'état, un `useEffect` écrit l'URL avec `window.history.replaceState(...)` : pas de navigation, pas de requête serveur. Next 16 met `useSearchParams` à jour tout seul.
4. Pour un panneau qu'on ouvre et que « Retour » doit fermer (le patient ouvert, `?patient=<id>`), on utilise `pushState` au lieu de `replaceState`.
5. `useSearchParams()` exige un `<Suspense>` autour du composant : c'est pour ça que `page.tsx` est souvent un simple `<Suspense fallback={<XSkeleton />}><XContent /></Suspense>`.

### Brouillons locaux

- **Photos cliniques** : les rotations et recadrages restent sur l'appareil jusqu'au clic sur « Enregistrer ». Ils sont gardés en mémoire puis dans **IndexedDB** (`src/lib/orders/photo-edit-cache.ts`), par utilisateur, 7 jours maximum, effacés après l'envoi et à la déconnexion.
- **Demande supplémentaire** : la clé d'idempotence en cours est gardée dans `sessionStorage` (`components/orders/supplemental/use-create-supplemental-draft.ts`).
- Autres clés du navigateur : `oralign.dashboard.lang`, `oralign.showcase.lang`, `oralign.cookie-consent` (bandeau de consentement du site), `accessToken`, `refreshToken`.

## Pages d'erreur et chargement

Toutes les pages d'erreur utilisent le même écran : `src/components/error-pages/error-screen.tsx`, textes FR / EN / AR dans `src/lib/error-pages/copy.ts`. **Tous les styles y sont écrits en ligne** (pas de classes Tailwind), car `global-error.tsx` remplace le layout racine et `globals.css` peut ne pas être chargé.

| Fichier | Quand |
|---|---|
| `src/app/not-found.tsx`, `src/app/(showcase)/not-found.tsx` | URL inconnue ou `notFound()` (vrai statut 404). |
| `src/app/error.tsx`, `src/app/(showcase)/error.tsx` | Erreur pendant l'affichage d'une page. |
| `src/app/dashboard/error.tsx` | Erreur dans une page du tableau de bord : s'affiche **dans** le layout, la barre latérale reste utilisable. |
| `src/app/global-error.tsx` | Le layout racine lui-même a planté. Le bouton recharge la page (`window.location.reload()`), pas `reset()`. |
| `src/app/401/page.tsx`, `src/app/403/page.tsx` | Vraies routes (le mécanisme `forbidden.tsx` de Next 16 est expérimental, volontairement pas activé). Utilisables avec `redirect('/403')`. Aujourd'hui aucun code n'y redirige. |

Prop importante : `langSource`. `'showcase'` (par défaut) lit la langue du site (FR / EN / AR), `'app'` lit celle de l'application (FR / EN). Toute erreur dans le tableau de bord doit passer `langSource="app"`, sinon un écran en arabe peut apparaître dans une application qui n'a pas d'arabe.

Les erreurs 502 / 504 produites par nginx (API ou site arrêté pendant un déploiement) sont des pages statiques côté serveur : voir [6. Déploiement](06-deploiement.md).

**Chargement** : il n'y a que deux `loading.tsx` (`src/app/account/loading.tsx`, `src/app/account/billing-settings/loading.tsx`). Ailleurs, chaque écran affiche ses propres squelettes (`ui/skeleton.tsx`) pendant que ses requêtes chargent, et un `<Suspense fallback>` quand il lit l'URL.

<img src="images/p-404-phone.jpg" alt="La page d'erreur 404 sur téléphone." width="300">

*La page d'erreur 404 sur téléphone.*

## Recettes pas à pas

### Je veux ajouter une page au tableau de bord, avec une entrée de menu pour un rôle

1. Côté backend, la route API existe et est protégée par rôle ([4. Backend](04-backend.md)).
2. Créer `src/app/dashboard/<nom>/page.tsx`. Si la page n'a pas besoin de l'URL, elle peut être un composant serveur qui exporte `metadata` (exemple `src/app/dashboard/help/page.tsx`) et monte un composant client `<nom>-content.tsx`. Si elle lit `useSearchParams`, l'entourer d'un `<Suspense>` (exemple `src/app/dashboard/users/page.tsx`).
3. Dans le composant client, réserver la page au bon rôle comme `src/app/dashboard/reports/page.tsx` : `const { user, isAdmin } = useAuth();` puis un `useEffect` qui fait `router.replace('/dashboard')` si le rôle ne convient pas.
4. Rien à faire pour la connexion : `src/proxy.ts` protège déjà tout `/dashboard/*`, et le layout ajoute barre latérale, en-tête et garde d'onboarding.
5. Ajouter le libellé du menu dans un fichier de traduction de domaine (pas dans `dict.ts`, et pas sous `chrome.nav`), par exemple `monDomaine: { nav: { title: { en: 'Stock', fr: 'Stock' } as T } }`.
6. Dans `src/components/app-sidebar.tsx`, ajouter une entrée à `NAV_MAIN` : `{ titleKey: "monDomaine.nav.title", url: "/dashboard/<nom>", icon: <BoxIcon />, roles: [UserRole.ADMIN, UserRole.SUPER_ADMIN] }` (icône importée de `lucide-react`).
7. Pour le `technician` : ajouter l'entrée à `NAV_TECHNICIAN` **et** vérifier que l'URL est acceptée par `isTechnicianRoute()` dans `src/lib/hooks/use-onboarding.ts`, sinon la garde le renvoie vers la file de production.
8. Vérifier à 375 px (tiroir : la ligne fait 44 px, le libellé passe à la ligne) puis sur ordinateur (rail fermé, puis ouvert au survol), avec chaque rôle concerné et un rôle non concerné.

### Je veux ajouter un appel API et l'utiliser dans un écran

Exemple fictif : une ressource `widgets` (elle n'existe pas dans le projet ; remplacer par le vrai nom).

1. Le type de la réponse : dans `src/lib/types/<domaine>.ts`, exporté par `src/lib/types/index.ts`.
2. Le service : dans `src/lib/api/<domaine>.service.ts`.
   ```ts
   import apiClient from './client';
   import type { Widget } from '@/lib/types';

   export const widgetsService = {
     list: async (params?: { search?: string }): Promise<Widget[]> => {
       const response = await apiClient.get<Widget[]>('/widgets', { params });
       return response.data;
     },
     create: async (data: { name: string }): Promise<Widget> => {
       const response = await apiClient.post<Widget>('/widgets', data);
       return response.data;
     },
   };
   ```
3. Les hooks : dans `src/lib/hooks/use-widgets.ts`, puis une ligne `export * from './use-widgets';` dans `src/lib/hooks/index.ts`.
   ```ts
   'use client';
   import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
   import { toast } from '@/lib/toast';
   import { toastMutationError } from '@/lib/api';
   import { widgetsService } from '@/lib/api/widgets.service';
   import { useT } from '@/lib/i18n/lang-context';

   export const widgetKeys = {
     all: ['widgets'] as const,
     lists: () => [...widgetKeys.all, 'list'] as const,
     list: (params?: { search?: string }) => [...widgetKeys.lists(), params] as const,
   };

   export function useWidgets(params?: { search?: string }) {
     return useQuery({
       queryKey: widgetKeys.list(params),
       queryFn: () => widgetsService.list(params),
     });
   }

   export function useCreateWidget() {
     const queryClient = useQueryClient();
     const { t } = useT();
     return useMutation({
       mutationFn: widgetsService.create,
       onSuccess: () => {
         queryClient.invalidateQueries({ queryKey: widgetKeys.lists() });
         toast.success(t('widgets.toasts.created'));
       },
       onError: (error) => toastMutationError(error),
     });
   }
   ```
4. Dans le composant : `const { data, isLoading, isError } = useWidgets({ search });` et `const create = useCreateWidget();` puis `create.mutate({ name })`. Désactiver le bouton pendant `create.isPending`.
5. Si l'appel crée quelque chose et que la route backend accepte `Idempotency-Key`, ajouter la clé (voir « Clés d'idempotence »).
6. Ajouter les textes (`widgets.toasts.created`) dans un fichier de domaine (recette suivante).
7. Vérifier : `tsc`, puis l'écran avec le réseau du navigateur ouvert (une seule requête, relue après la création).

### Je veux ajouter un texte traduit

1. Trouver le fichier de domaine qui correspond à l'écran dans `src/lib/i18n/` (par exemple `dict.patient-desk-domain.ts` pour les patients). Chercher le namespace existant de l'écran avec la recherche de l'éditeur.
2. Ajouter la feuille sous ce namespace, en anglais **et** en français :
   ```ts
   emptyState: { en: 'No patient yet.', fr: 'Aucun patient pour le moment.' } as T,
   ```
3. Pour un tout nouveau domaine : créer `src/lib/i18n/dict.<domaine>-domain.ts` sur le modèle de `dict.doctor-identity-domain.ts` (un seul namespace racine, **nom jamais utilisé ailleurs**), puis ajouter dans `dict.ts` seulement l'`import` et la ligne `...monDomaineDict,` dans l'objet `dict`.
4. Utiliser : `const { t } = useT();` puis `t('patientDesk.emptyState')`.
5. Vérifier l'écran en FR **et** en EN (sélecteur de l'en-tête) : si le chemin de la clé s'affiche, la clé est fausse.
6. Texte du site vitrine : c'est l'autre dictionnaire, `src/app/(showcase)/_lib/i18n/dict.ts`, avec `fr`, `en` **et** `ar` ([16. Site vitrine](modules/16-site-vitrine-blog-marketing.md)). Message d'erreur réseau générique : `src/lib/api/error-copy.ts`.

### Je veux ajouter un champ à un formulaire et l'envoyer à l'API

Exemple : un champ « profession » sur la fiche patient.

1. Backend d'abord : colonne Prisma + migration ([3. Base de données](03-base-de-donnees.md)), puis le DTO. Le backend refuse tout champ inconnu (`forbidNonWhitelisted: true` dans `oralign-backend/src/main.ts`) : si le DTO n'est pas à jour, l'API répond 400 « property … should not exist ».
2. Types du frontend : ajouter le champ à `Patient`, `CreatePatientDto` et `UpdatePatientDto` dans `src/lib/types/patient.ts`.
3. Schéma : ajouter le champ à `createPatientSchema` dans `src/lib/schemas/index.ts`, avec un message qui est une clé de traduction (`'patientDesk.validation.profession'`). Le type `CreatePatientFormData` suit tout seul.
4. Formulaire (`src/components/patients/patient-form-sheet.tsx`) : valeur par défaut dans `useForm`, le champ (`Input` + `{...register('profession')}` ou un `Controller`), son erreur `errorText(errors.profession?.message)`. Sur téléphone : hauteur `FIELD`, texte 16 px.
5. Envoi : compléter `normalizePatientForm` (omis s'il est vide à la création, `null` pour l'effacer à la modification). Le service `patientsService` envoie l'objet entier : rien à changer.
6. Textes (libellé, aide, erreur) dans `dict.patient-desk-domain.ts`.
7. Vérifier : créer, modifier, vider le champ, recharger la page ; la valeur doit revenir de l'API.

### Je veux ajouter un filtre gardé dans l'URL

1. Côté API, le paramètre de filtre est accepté par la route de liste (DTO de filtre côté backend) et ajouté au type de paramètres du frontend (`src/lib/types/query-params.ts` ou le type du domaine).
2. Dans le module pur de la page (exemple `src/components/users/users-filters.ts`) : ajouter le champ à l'interface des filtres et à la valeur vide, la liste des valeurs permises, la lecture dans `readXUrlState`, l'écriture dans `xUrlSearch` (seulement s'il n'a pas sa valeur par défaut), la clé dans `URL_KEYS`, la conversion dans `toXFilterParams`.
3. Dans la page : le contrôle (souvent `components/shared/filter-select.tsx`) met à jour l'état **et remet la page à 1**. Le `useEffect` existant écrit l'URL ; la clé de requête contient les paramètres, donc la liste se relit seule.
4. `users-filters.ts` et `patients-filters.ts` n'ont pas encore de test : c'est le bon moment pour créer `<nom>.test.mjs` à côté (voir « Tests ») et tester la lecture et l'écriture de l'URL.
5. Vérifier : choisir le filtre, recharger la page (le filtre reste), copier l'URL dans un autre onglet, utiliser « Retour ».

### Je veux ajouter une page publique au site vitrine

Le site vitrine a ses propres règles (registre SEO, trois langues, sitemap) : suivre la recette de [16. Site vitrine, blog et marketing](modules/16-site-vitrine-blog-marketing.md). En résumé, une page marketing :

1. a une clé dans le registre `src/app/(showcase)/_lib/seo/routes.ts` (`MARKETING_PAGES`, `PAGE_SLUGS`, `PAGE_LANGS`) ;
2. a un corps dans `src/app/(showcase)/_lib/seo/page-bodies.tsx` ;
3. a sa route française `src/app/(showcase)/<slug-fr>/page.tsx` (modèle : `prix/page.tsx`, deux lignes : `marketingMetadata("pricing", "fr")` et `<MarketingPageBody page="pricing" lang="fr" />`) ;
4. obtient ses versions `/en/<slug>` et `/ar/<slug>` toute seule par `src/app/[lang]/[slug]/page.tsx`, et entre dans `sitemap.xml` et `llms.txt` par le même registre.

## Vérifier son travail

### Les contrôles (les mêmes que la CI)

Depuis `oralign-frontend/`, après `npm ci` :

```bash
npx tsc --noEmit -p tsconfig.json        # types
npx eslint                               # lint de tout le projet (0 erreur attendue)
node --test $(git ls-files 'src/**/*.test.mjs')   # tests unitaires, Node >= 22.18
npm run build                            # construction de production
```

La CI (`.github/workflows/ci.yml`, job « Frontend ») lance exactement ces quatre étapes, avec Node 22.

- **Node trop ancien sur le PC.** `node --test` importe des fichiers `.ts` directement ; il faut Node **22.18 ou plus**. Si la machine a une version plus ancienne, lancer les contrôles dans un conteneur, par exemple dans PowerShell depuis `oralign-frontend/` (les `node_modules` Linux restent dans un volume nommé) :
  ```powershell
  docker run --rm -v "${PWD}:/app" -v oralign-fe-nm:/app/node_modules -w /app node:22-alpine sh -c 'npm ci && npx tsc --noEmit -p tsconfig.json && npx eslint && node --test $(find src -name "*.test.mjs")'
  ```
  La forme exacte des commandes Docker sur ce poste est dans [2. Installation et outils](02-installation-et-outils.md).
- **Linter un seul fichier**, sans les fins de ligne Windows : `tr -d "\r" < src/components/app-sidebar.tsx | ./node_modules/.bin/eslint --stdin --stdin-filename src/components/app-sidebar.tsx`. La configuration du frontend (`eslint.config.mjs`, règles `eslint-config-next`) n'a pas de règle Prettier : les CRLF n'y causent normalement pas d'erreur, contrairement au backend.
- **Ne jamais lancer `npx prettier`** sur le frontend (pas de Prettier dans le projet : la commande en télécharge un et reformate des fichiers entiers), ni `eslint --fix` sur tout le dossier.
- Fins de ligne : dans Git, les fichiers du frontend sont en LF ; sur Windows (`core.autocrlf=true`), ils sont extraits en CRLF. Ne pas mélanger les deux dans un même fichier.

### Voir l'écran avec la pile locale

1. Démarrer la pile (base, backend, frontend) comme décrit dans [2. Installation et outils](02-installation-et-outils.md). Le site est sur `http://localhost:3001` (ou `http://127.0.0.1:3001`).
2. En dev hors Docker : `npm run dev` dans `oralign-frontend/`, avec `NEXT_PUBLIC_API_URL=http://127.0.0.1:3000/api` dans `.env.local`.
3. Se connecter avec un compte de **test** local du bon rôle (jamais un vrai compte de production).
4. Outils du navigateur → mode appareil → largeur **375 px** d'abord, puis ordinateur.

### Voir un écran sans se connecter (banc d'essai jetable)

Pour un écran protégé quand on ne peut pas se connecter, ou pour des captures automatiques, la méthode déjà utilisée sur ce projet :

1. Dans un dossier temporaire **hors du dépôt**, écrire un petit fichier d'entrée qui monte le vrai composant dans `QueryClientProvider` + `LangProvider`.
2. Le regrouper avec **esbuild** (`tsconfig` du frontend, `node_modules` du frontend) et un plugin `onResolve` qui remplace `@/lib/api/client` (ou les fichiers `*.service`) par une **fausse API** en mémoire (réponses copiées des vrais chemins des services), et qui remplace `next/navigation` et `next/link` par des versions simples.
3. Compiler le CSS de l'application avec Tailwind à partir de `src/app/globals.css`, pour que les classes utilisées existent.
4. Servir le dossier avec un petit serveur statique et prendre les captures avec **puppeteer-core** et le Chromium déjà présent dans l'image Docker du backend (`oralign-app-backend`, Chromium sert aux PDF).
5. Pour un test de logique sans navigateur, un harnais **jsdom** + Testing Library fonctionne aussi ; il faut alors simuler `ResizeObserver`, `matchMedia`, `scrollIntoView` et remplacer `Event`/`CustomEvent` de Node par ceux de jsdom (sinon Radix plante).

Ne jamais committer ce banc d'essai.

## AGENTS.md, CLAUDE.md et README.md : sont-ils à jour ?

- `oralign-frontend/AGENTS.md` : le court avertissement standard de Next.js 16 (« ce n'est pas le Next.js que vous connaissez, lisez `node_modules/next/dist/docs/` avant d'écrire du code »). **Toujours valable et utile**, surtout pour une IA. (Présence de ce dossier `node_modules/next/dist/docs/` après `npm ci` : À vérifier.)
- `oralign-frontend/CLAUDE.md` : contient seulement `@AGENTS.md` (il inclut le fichier ci-dessus). À jour.
- `oralign-frontend/README.md` : **dépassé**, ne pas s'y fier. Il cite `middleware.ts` (c'est `src/proxy.ts`), des scripts `npm test` et `npm run test:coverage` qui n'existent pas (`package.json` a seulement `dev`, `build`, `start`, `lint`), « Node.js 18+ » (le projet tourne sur Node 22 dans Docker et en CI, et les tests demandent 22.18+), des liens de documentation vides (`https://github.com/.../…`), et une liste de fonctions qui s'arrête à la gestion des utilisateurs. Ce chapitre le remplace.

## Demander à une IA

```text
Contexte : je travaille sur le frontend Oralign (Next.js 16 App Router, React 19,
Tailwind 4 + shadcn, TanStack Query v5, axios, react-hook-form + zod).
Je colle ci-dessous le chapitre « 5. Frontend » du manuel, puis ces fichiers :
- src/components/app-sidebar.tsx
- src/lib/hooks/use-<domaine>.ts et src/lib/api/<domaine>.service.ts
- le composant de l'écran concerné : src/components/<domaine>/<fichier>.tsx
- le fichier de traduction src/lib/i18n/dict.<domaine>-domain.ts

Ce que je veux : <décrire le changement, l'écran, le rôle concerné>.

Règles à respecter :
- Next.js 16 : la protection des routes est dans src/proxy.ts (pas de middleware.ts).
  Les API de Next 16 peuvent différer de tes connaissances : signale-le si tu as un doute.
- Appels API seulement via un service de src/lib/api et un hook TanStack Query
  (fabrique de clés, invalidation après écriture, toastMutationError en cas d'erreur,
  toast importé de @/lib/toast).
- Textes : en FR et EN, dans un fichier dict.<domaine>-domain.ts, jamais dans dict.ts.
- Ne modifie pas src/components/ui/* ; règle la taille à l'endroit d'utilisation.
- Téléphone d'abord (375 px) : cibles de 44 px (const TAP = 'h-11 sm:h-9 pointer-coarse:h-12'),
  champs en 16 px sur téléphone, font-semibold (pas font-medium), pas de débordement horizontal.
- Pas de next/font/google, pas de Prettier, garde les fins de ligne du fichier.
Donne-moi les modifications fichier par fichier, puis comment vérifier
(tsc, eslint, node --test, et quoi regarder à l'écran en FR et en EN).
```

```text
J'ai une erreur dans le frontend Oralign : <copier le message exact, l'URL de la page,
le rôle connecté, ce que montre l'onglet Réseau du navigateur (méthode, URL, statut, réponse)>.
Voici le chapitre « 5. Frontend » du manuel et les fichiers src/lib/api/client.ts,
src/lib/api/error.ts et <le hook / composant concerné>.
Explique d'abord la cause probable en t'appuyant sur le classement des erreurs
(offline, network, upstream, auth, forbidden…), puis propose la plus petite correction.
Ne propose pas de désactiver une vérification de sécurité.
```

## Pièges connus

- **Pas de `middleware.ts`.** Le portier est `src/proxy.ts` (Next 16). Chercher `middleware.ts` et conclure « il n'y a pas de protection » est faux.
- **Connexion qui tourne sans fin en local (Windows).** `localhost` passe par l'IPv6 et le relais Docker se bloque. Mettre `NEXT_PUBLIC_API_URL=http://127.0.0.1:3000/api` dans `.env.local`, **redémarrer** `npm run dev` et recharger la page.
- **Variable `NEXT_PUBLIC_*` changée sans effet.** Elle est copiée dans le code au démarrage du serveur de dev et au `next build`. Redémarrer, ou reconstruire l'image.
- **Un seul `next dev` par dossier.** Next 16 refuse un deuxième serveur de dev dans le même dossier (« Another next dev server is already running »). Arrêter le premier, ou vérifier le HTML du serveur déjà lancé (`curl http://127.0.0.1:3001/<page>`).
- **`next/font/google` interdit**, et avec `next/font/local` nommer la constante comme la police (Turbopack s'en sert comme nom de famille).
- **Barre latérale lente.** Ne jamais faire dépendre le style de la page de l'état de la barre avec `:has()` (chaque ouverture recalculait toute la page, 300 à 700 ms sur le formulaire de commande). Avec Tailwind 4, deux variantes `group-data-[…]` sur la même propriété ne gagnent pas dans l'ordre où on les écrit : choisir la classe en JavaScript. Pas d'animation de largeur, hauteur ou ombre dans la barre (seul `clip-path` est animé).
- **Dialog trop étroit sur ordinateur.** Surcharger `sm:max-w-…` (voir « Règles de design »).
- **Fusion du dictionnaire.** Deux fichiers de domaine avec le même namespace racine s'écrasent sans erreur ; une section de `dict.ts` (`chrome`, `toasts`, `common`…) écrase une section du même nom venant d'un domaine.
- **Clé de traduction fausse** : pas d'erreur de compilation, le chemin s'affiche à l'écran. Toujours regarder l'écran en FR et en EN.
- **Langue par défaut de l'application = anglais.** Un nouvel utilisateur voit l'anglais tant que son profil n'a pas été lu ; les pages d'erreur de l'application doivent passer `langSource="app"`.
- **`?from=` ignoré.** Le portier ajoute `?from=<page demandée>` en renvoyant vers `/login`, mais l'écran de connexion ne le lit pas : après connexion, on arrive toujours sur `/dashboard` (ou la file de production pour le `technician`).
- **Session morte hors du tableau de bord.** Le retour automatique vers `/login` après un échec de renouvellement ne se fait que sous `/dashboard` ; ailleurs, l'écran s'affiche « déconnecté ».
- **Outil d'écriture qui décode les `\u…`.** Certains outils d'IA transforment une séquence d'échappement écrite dans le code en vrai caractère. Écrire plutôt `String.fromCharCode(0xa0)` (comme `src/lib/i18n/typography.ts`) et vérifier avec `od -c`. Exemple réel dans le dépôt : `src/components/orders/zip-upload-dialog.tsx`, ligne 427, contient un octet NUL brut dans `includes('…')` ; à cause de lui Git traite le fichier comme **binaire** (pas de `git diff` lisible). Origine exacte : À vérifier.
- **Tests qui importent un `.ts`.** Un module testé par `node --test` ne doit faire **aucun import exécuté vers un autre fichier du projet** : Node ne connaît pas l'alias `@/`. Seuls `import type` (effacé à l'exécution) et les paquets npm (`zod`, par exemple) passent.
- **Le panneau navigateur de l'application Claude** gèle les transitions CSS : un toast semble bloqué hors de l'écran. Vérifier les animations avec puppeteer.
- **Version d'ESLint figée.** `eslint-config-next` est bloqué à `16.2.6` et `eslint-plugin-react-hooks` à `7.0.1` (`overrides` dans `package.json`) : la version suivante ajoute des erreurs « set-state-in-effect » à corriger d'abord. Ne pas accepter la mise à jour automatique sans ce travail.
- **Code mort à ne pas prendre pour modèle** : `src/components/chart-area-interactive.tsx`, `data-table.tsx`, `section-cards.tsx`, `nav-documents.tsx`, `src/app/dashboard/data.json` (restes du modèle shadcn) et `src/lib/router/app-routes.ts` : rien ne les importe.

## Tests

Il n'y a **pas** d'outil de test de composants (ni Jest ni Vitest) dans le frontend. Les tests sont des tests **unitaires** `node:test` sur des modules purs (sans React), écrits en `.test.mjs` à côté du fichier testé. Il y en a 49, par exemple :

| Dossier | Tests |
|---|---|
| `src/lib/i18n/` | `review-copy.test.mjs` (textes présents en FR et EN), `typography.test.mjs` |
| `src/lib/hooks/` | `order-keys.test.mjs`, `plan-approval-refusal.test.mjs` |
| `src/lib/realtime/` | `dashboard-invalidation.test.mjs` |
| `src/lib/payments/`, `src/lib/billing/`, `src/lib/packs/` | montants, virements, idempotence, refus de paiement |
| `src/lib/orders/`, `src/lib/doctor/`, `src/lib/onboarding/`, `src/lib/marketing/`, `src/lib/account-activity/`, `src/lib/utils/` | règles métier de ces domaines (brouillons photo, IPR, statut du plan, formulaire cabinet, consentement…) |
| `src/components/**/` | règles d'affichage extraites des composants (`dashboard/`, `orders/`, `payments/pending/`, `production/`, `production-admin/`, `invoices/`, `notifications/`) |

Commandes (depuis `oralign-frontend/`, Node 22.18+) :

```bash
# tous les tests, comme la CI
node --test $(git ls-files 'src/**/*.test.mjs')

# un seul fichier
node --test src/lib/payments/record-transfer.test.mjs
```

Pour ajouter un test : mettre la règle dans un fichier `.ts` **pur** (pas de JSX, pas d'import exécuté vers un autre fichier du projet, seulement `import type` ou un paquet npm), créer `<nom>.test.mjs` à côté avec `import { describe, it } from 'node:test'` et `import assert from 'node:assert/strict'`, et importer le module avec son extension (`from './mon-module.ts'`). Les écrans eux-mêmes se vérifient à la main ou avec le banc d'essai décrit plus haut ; les suites de bout en bout utilisées pendant le développement ne sont pas dans le dépôt.
