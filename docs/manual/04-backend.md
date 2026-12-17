# 4. Backend (NestJS)

> **B tounsi :** El backend howa el moteur mta3 Oralign : kol bouton tenzel 3lih fil site yab3ath requête lel backend. Howa yverifi chkoun enti w chnouwa 3andek el 7a9 ta3mel, ya9ra w yekteb fil base, yab3ath el mails w ya3mel el PDF. Houni tal9a el carte mta3 kol module, kifech yetlanca, w les recettes bech tzid route, module wala tâche automatique bla ma tkasser chay.

## En bref

- Le backend est une API REST écrite avec **NestJS 11** (framework Node.js en TypeScript), dans `oralign-backend/`. Il parle à **PostgreSQL** via **Prisma 7** (outil qui transforme le fichier `prisma/schema.prisma` en client TypeScript typé) et à **Redis** (cache mémoire partagé).
- Toutes les routes commencent par `/api` (ex. `POST /api/auth/sign-in`). Les fichiers publics sont servis sous `/uploads/...`, la documentation Swagger sous `/docs` (si activée).
- Rôles (enum `UserRole` dans le schéma) : `dentist` (praticien), `admin`, `super_admin` (passe partout), `designer` (concepteur de plans, voit les commandes qui lui sont assignées), `technician` (technicienne du labo, ne voit que la production, jamais l'argent).
- Le code est découpé en **modules** : un dossier par domaine (`orders`, `payments`, `production`…). Chaque module a des **contrôleurs** (routes HTTP), des **services** (logique) et des **DTO** (forme et validation des données reçues).
- Trois choses tournent à côté des requêtes : un **bus d'événements** en mémoire (pour les notifications), des **tâches planifiées** (minuteurs `setInterval`) et trois **WebSockets** Socket.IO (tableau de bord, chat support, chat plan de traitement).
- Ce chapitre décrit le socle commun. Le métier de chaque module est dans les chapitres 10 à 16 (liens dans la carte ci-dessous).

## Carte des modules

Chaque dossier de `oralign-backend/src/`, son module Nest et le chapitre qui le détaille.

| Dossier `src/` | Module(s) Nest | À quoi il sert | Chapitre |
|---|---|---|---|
| `aligner-deliveries/` | `AlignerDeliveryModule` | Journal des aligneurs remis au patient (« aligneurs 1 à 3 le 07/09 »). Ne touche ni le paiement ni le statut de la commande. Routes `orders/:orderId/aligner-deliveries`. | [10. Commandes](modules/10-commandes.md) |
| `appointments/` | `AppointmentsModule` | Demandes de rendez-vous d'un patient à un praticien depuis le site public, avec liens « accepter / refuser » envoyés par e-mail. | [16. Site vitrine](modules/16-site-vitrine-blog-marketing.md) |
| `auth/` | `AuthModule` | Inscription, connexion, vérification d'e-mail, mot de passe oublié, jetons JWT, changement de mot de passe. | Ce chapitre + [15. Comptes](modules/15-comptes-patients-utilisateurs.md) |
| `blog/` | `BlogModule` | Blog praticien : contrôleur admin (`admin/blog`) et contrôleur public (`blog`). | [16. Site vitrine](modules/16-site-vitrine-blog-marketing.md) |
| `common/` | `AccessModule`, `PdfModule`, `CommonModule` (vide) | Le socle partagé : config, gardes, décorateurs, erreurs, règles d'accès, PDF, dates de Tunis, facturation commune. Détail plus bas. | Ce chapitre |
| `community/` | `CommunityModule` | Témoignages envoyés depuis le site public, modérés par l'admin. | [16. Site vitrine](modules/16-site-vitrine-blog-marketing.md) |
| `dashboard/` | `DashboardModule` | Chiffres des tableaux de bord admin et praticien, cache Redis, WebSocket `/dashboard` qui dit au navigateur de recharger. | [5. Frontend](05-frontend.md) (écrans) |
| `dentist-profile/` | `DentistProfileModule` | Profil du cabinet, annuaire public « Trouver un praticien ». | [15. Comptes](modules/15-comptes-patients-utilisateurs.md) |
| `invoices/` | `InvoicesModule` | Factures (admin et praticien), PDF, export CSV, synthèse comptable. | [13. Factures et paiements](modules/13-factures-paiements.md) |
| `loyalty/` | `LoyaltyModule` | Programme de fidélité trimestriel (paliers, clôture des trimestres). | [12. Devis, packs, fidélité](modules/12-devis-packs-fidelite.md) |
| `mail/` | `MailModule` (global) | Envoi SMTP, modèles d'e-mails FR/EN, signature DKIM. | Ce chapitre |
| `marketing/` | `MarketingModule` | Balises marketing du site public (Google, Meta…). Exemple d'anatomie plus bas. | [16. Site vitrine](modules/16-site-vitrine-blog-marketing.md) |
| `media/` | `MediaModule` (global) | Optimisation des fichiers en arrière-plan (images, ZIP, scans 3D), scanner de sécurité des envois. | Ce chapitre + [10. Commandes](modules/10-commandes.md) |
| `notifications/` | `NotificationsModule` | Cloche in-app : table `Notification`, écouteur d'événements, routes `notifications`. | Ce chapitre |
| `orders/` | `OrderModule`, `DraftRemindersModule` | Commandes (cas), fichiers, envois fractionnés, demandes complémentaires, cadeau de bienvenue, frais d'étude, fiche PDF, rappels de brouillon. | [10. Commandes](modules/10-commandes.md) |
| `packs/` | `PackModule` | Packs de prix (admin `admin/packs`, public `packs`). | [12. Devis, packs, fidélité](modules/12-devis-packs-fidelite.md) |
| `patients/` | `PatientModule` | Fiches patients du praticien. | [15. Comptes et patients](modules/15-comptes-patients-utilisateurs.md) |
| `payments/` | `PaymentsModule` | Échéances, carte ClicToPay, virements et file de validation, passerelle factice en dev. | [13. Factures et paiements](modules/13-factures-paiements.md) |
| `payments-report/` | `PaymentsReportModule` | Rapport PDF de l'historique des paiements (`POST payments/report`). | [13. Factures et paiements](modules/13-factures-paiements.md) |
| `prisma/` | `PrismaModule` (global) | Connexion à la base (`PrismaService`). | Ce chapitre + [3. Base de données](03-base-de-donnees.md) |
| `production/` | `ProductionModule`, `ProductionNotificationsModule`, `ProductionReportsModule` | Suivi de fabrication au labo, avis de livraison au praticien, pilotage admin. | [14. Production labo](modules/14-production-labo.md) |
| `quotations/` | `QuotationModule` | Devis, échéanciers, réglages de facturation de la société, suivi du passage aux prix HT. | [12. Devis, packs, fidélité](modules/12-devis-packs-fidelite.md) |
| `reports/` | `ReportsModule` | Rapports admin (synthèse + export CSV, routes `reports`). | [13. Factures et paiements](modules/13-factures-paiements.md) (à vérifier : pas de chapitre dédié) |
| `scripts/` | (pas un module) | Scripts en ligne de commande : super admin, technicienne démo, outils production. | Ce chapitre, section Scripts |
| `slider-media/` | `SliderMediaModule` | Carrousel d'images/vidéos géré par l'admin, affiché sur le tableau de bord praticien. | [16. Site vitrine, marketing](modules/16-site-vitrine-blog-marketing.md) |
| `storage/` | `StorageModule` (global) | Écriture des fichiers sur le disque (`uploads/`). | Ce chapitre |
| `support/` | `SupportModule` | Chat praticien ↔ admin avec images, WebSocket `/support-chat`. | Ce chapitre (pas de chapitre dédié) |
| `treatment-plans/` | `TreatmentPlanModule` | Plans de traitement, IPR, documents d'analyse, chat du plan (WebSocket `/treatment-chat`), lien public patient. | [11. Plans de traitement](modules/11-plans-de-traitement.md) |
| `users/` | `UsersModule`, `DoctorActivityModule` | Comptes (admin et « moi »), avatar, mot de passe temporaire, inactivité des praticiens. | [15. Comptes](modules/15-comptes-patients-utilisateurs.md) |
| `working-hours/` | `WorkingHoursModule` | Horaires d'ouverture du cabinet. | [15. Comptes](modules/15-comptes-patients-utilisateurs.md) |

Fichiers à la racine de `src/` : `main.ts` (démarrage), `app.module.ts` (assemble tout), `app.controller.ts` (`GET /api` et `GET /api/health`), `app.service.ts`.

## Où est le code (le socle)

| Fichier / dossier | Rôle |
|---|---|
| `oralign-backend/src/main.ts` | Démarrage HTTP : en-têtes de sécurité, taille max des corps, `/uploads`, préfixe `/api`, CORS, filtre d'erreurs, validation, Swagger. |
| `oralign-backend/src/app.module.ts` | Liste de tous les modules, les 3 gardes globaux, limites anti-abus, cache Redis, bus d'événements. |
| `oralign-backend/src/common/config/env.ts` | **Le seul endroit** qui lit la configuration (`process.env`), avec valeurs par défaut et contrôle au démarrage. |
| `oralign-backend/src/common/config/required-secret.ts` | Lecture des secrets JWT (refus de démarrer en production si absent, trop court ou valeur d'exemple). |
| `oralign-backend/src/common/config/cors.ts` | Liste des origines navigateur autorisées (HTTP et WebSocket). |
| `oralign-backend/src/common/guards/jwt-auth.guard.ts` | Garde « connecté ? » (global). |
| `oralign-backend/src/common/guards/roles.guard.ts` | Garde « bon rôle ? » (à poser sur chaque contrôleur). |
| `oralign-backend/src/auth/strategies/jwt.strategy.ts` | Vérifie le jeton et recharge l'utilisateur en base à chaque requête. |
| `oralign-backend/src/auth/guards/password-change.guard.ts` | Bloque un compte sur mot de passe temporaire (global). |
| `oralign-backend/src/common/decorators/` | `@Public()`, `@Roles()`, `@CurrentUser()`, `@PublicReadThrottle()`, `@IsCalendarDate()`, `@IsClockTime()`. |
| `oralign-backend/src/common/access/caller.ts` | `Caller`, `ADMIN_ROLES`, `PRODUCTION_ROLES`, `isAdmin()`, `isTechnician()`. |
| `oralign-backend/src/common/access/order-access.policy.ts` | **La** règle « qui peut voir quelle commande ». |
| `oralign-backend/src/common/exceptions/` | Exceptions avec `errorCode`, filtre global, codes d'erreur métier stables. |
| `oralign-backend/src/common/dto/query-transforms.ts` | `rawBoolean`, `toQueryList`, `toOptionalTrimmed` pour les paramètres d'URL. |
| `oralign-backend/src/prisma/prisma.service.ts` | Client Prisma partagé (un « getter » par table). |
| `oralign-backend/src/prisma/serialized-transactions.ts` | Adaptateur qui envoie les requêtes d'une transaction une par une. |
| `oralign-backend/src/storage/local-storage.service.ts` | Écrit les fichiers simples (avatars, logos) dans `uploads/`. |
| `oralign-backend/src/common/http/private-uploads.ts` | Interdit l'accès public aux dossiers privés de `uploads/`. |
| `oralign-backend/src/media/file-security.ts` | Scanner de contenu des fichiers envoyés. |
| `oralign-backend/src/mail/mail.service.ts` + `templates*.ts` | Envoi d'e-mails et modèles HTML. |
| `oralign-backend/src/notifications/events/notification-events.ts` | Noms et contenus des événements métier. |
| `oralign-backend/src/notifications/listeners/notifications.listener.ts` | Transforme les événements en notifications (et en e-mails). |
| `oralign-backend/src/common/pdf/pdf-renderer.service.ts` | HTML → PDF avec Chromium (service partagé). |
| `oralign-backend/src/common/ws/socket-auth.ts` | Authentification des WebSockets. |
| `oralign-backend/src/common/time/business-day.ts` | Jours « heure de Tunis » (`Africa/Tunis`) pour tous les filtres de dates. |

Le reste de `common/` :

| Sous-dossier | Contenu |
|---|---|
| `common/audit/` | Écriture d'une ligne `OrderAuditLog` (historique d'une commande) sans dépendre du module commandes. |
| `common/billing/` | Numéros de facture, découpage TTC/HT/TVA (`tax-split.ts`), plafonds de montants. |
| `common/cache/cache-keys.ts` | Toutes les clés Redis et leurs durées (`TTL.hot` 1 min, `warm` 5 min, `cold` 30 min). |
| `common/csv/` | Écriture CSV. |
| `common/deletion/` | `DeletionBlockedException` (409 `DELETION_BLOCKED` avec la liste de ce qui bloque). |
| `common/doctor/` | Identité et coordonnées de facturation du praticien figées sur les documents. |
| `common/http/content-disposition.ts` | Nom de fichier des téléchargements. |
| `common/i18n/lang.ts` | Langues du backend : `en` et `fr` seulement (repli : anglais). |
| `common/utils/` | Recherche par montant, coordonnées bancaires, noms de codes. |

## Démarrage de l'application

### `main.ts`, dans l'ordre

1. `import 'dotenv/config'` : charge le fichier `.env` s'il existe.
2. `app.set('trust proxy', 1)` : en production, nginx est devant ; l'adresse IP du client (utilisée par les limites anti-abus et les logs) est lue dans l'en-tête du proxy.
3. **Helmet** (en-têtes de sécurité) : CSP coupée (Swagger a des scripts en ligne), `Cross-Origin-Resource-Policy` coupée globalement, **HSTS seulement en production** (1 an, sous-domaines, preload).
4. **Taille max des corps** : 1 Mo pour le JSON et les formulaires classiques. Les fichiers passent par Multer (bibliothèque d'envoi de fichiers) avec leurs propres limites, route par route.
5. **`/uploads`** :
   - d'abord `privateUploadsGuard` : les dossiers `orders`, `payments` et `treatment-fee-proofs` répondent **404**, quelle que soit l'écriture du chemin. Ces fichiers ne sortent que par des routes authentifiées ;
   - ensuite les fichiers de `process.cwd()/uploads` (dans le conteneur : `/app/uploads`, le volume Docker) avec : `Cross-Origin-Resource-Policy: cross-origin`, `X-Content-Type-Options: nosniff`, pas de `X-Frame-Options`, et une CSP « bac à sable » (sauf les PDF, qui gardent seulement `frame-ancestors` pour pouvoir s'afficher dans le frontend).
6. `app.setGlobalPrefix('api')` : toutes les routes des contrôleurs sont sous `/api`.
7. **CORS** (qui a le droit d'appeler l'API depuis un navigateur) : fonction `checkOrigin` de `common/config/cors.ts`.
   - Autorisés : `FRONTEND_URL` + `CORS_ORIGINS` (liste séparée par des virgules) ; hors production, aussi `localhost` sur les ports 3001, 3000 et 5173.
   - `localhost`, `127.0.0.1` et `[::1]` sont traités comme la même machine ; un domaine public admet aussi sa version `www.` (et l'inverse).
   - Une requête sans en-tête `Origin` (curl, healthcheck) passe.
   - Une origine refusée reçoit un **403** et une seule ligne d'avertissement dans les logs par origine.
   - `credentials: true`, en-tête exposé `Content-Disposition`, cache du pré-vol 600 s.
8. `AllExceptionsFilter` : format unique des erreurs (voir « Erreurs, logs et santé »).
9. `ValidationPipe` global : `whitelist`, `forbidNonWhitelisted`, `transform`, `enableImplicitConversion` (voir « Validation des entrées »).
10. **Swagger** (page web qui liste et teste toutes les routes) sur `/docs` si `ENABLE_SWAGGER` est vrai. Par défaut : actif hors production, coupé en production. Le `docker-compose.yml` local le met à `true` par défaut, la surcouche de production à `false`.
11. Écoute sur `HTTP_PORT` (3000 par défaut).

### `app.module.ts`

- `ConfigModule` global (lit `.env`).
- `EventEmitterModule` : bus d'événements **en mémoire**, avec jokers (`payment.*`).
- `ThrottlerModule` : limites anti-abus par adresse IP, **trois compteurs** :

  | Nom | Fenêtre | Limite |
  |---|---|---|
  | `short` | 10 s | 30 requêtes |
  | `medium` | 1 min | 120 requêtes |
  | `long` | 1 h | 1 000 requêtes |

  Les compteurs sont dans la mémoire du processus (pas dans Redis) : ils repartent à zéro au redémarrage.
- `CacheModule` global sur Redis (`REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`), durée par défaut 5 min.
- Tous les modules métier (liste ci-dessus).
- **Trois gardes globaux**, exécutés dans cet ordre sur chaque requête :
  1. `ThrottlerGuard` (limites anti-abus) ;
  2. `JwtAuthGuard` : **tout est fermé par défaut**, une route publique doit porter `@Public()` ;
  3. `PasswordChangeGuard` : un compte sur mot de passe temporaire reçoit 403 `PASSWORD_CHANGE_REQUIRED` partout, sauf les routes `@AllowPendingPasswordChange()` (`GET /api/users/me`, `POST /api/auth/change-password`).

Le chemin d'une requête :

```mermaid
flowchart LR
  A["Navigateur"] --> B["nginx (prod)"]
  B --> C["Helmet + corps 1 Mo + CORS"]
  C --> D["ThrottlerGuard"]
  D --> E["JwtAuthGuard (sauf @Public)"]
  E --> F["PasswordChangeGuard"]
  F --> G["RolesGuard (si posé)"]
  G --> H["ValidationPipe (DTO)"]
  H --> I["Contrôleur"]
  I --> J["Service"]
  J --> K["Prisma / PostgreSQL"]
  I -. "erreur" .-> L["AllExceptionsFilter"]
```

Au démarrage du conteneur, la commande est `node ./scripts/migrate.mjs && node dist/src/main` : les migrations Prisma sont appliquées **avant** le lancement de l'API (voir [3. Base de données](03-base-de-donnees.md) et [6. Déploiement](06-deploiement.md)).

## Anatomie d'un module

Il n'y a **pas de fichiers « entity »** : le modèle Prisma dans `prisma/schema.prisma` joue ce rôle, et ses types sont importés de `@prisma/client`.

### Exemple réel et petit : `src/marketing/`

```
oralign-backend/src/marketing/
├── marketing.module.ts              déclare les contrôleurs et les services
├── marketing-settings.controller.ts routes HTTP : une classe admin, une classe publique
├── marketing-settings.dto.ts        forme et validation du corps reçu (PUT)
├── marketing-settings.service.ts    logique + lecture/écriture en base via Prisma
├── marketing-providers.ts           règles pures (liste des fournisseurs, format des ID)
└── marketing-providers.spec.ts      tests jest des règles pures
```

| Pièce | Ce qu'elle fait dans l'exemple |
|---|---|
| **Module** (`marketing.module.ts`) | `@Module({ imports: [PrismaModule], controllers: [MarketingSettingsController, PublicMarketingSettingsController], providers: [MarketingSettingsService] })`. Puis il est ajouté dans `imports` de `app.module.ts`. |
| **Contrôleur** | Une classe par « public » : `MarketingSettingsController` sur `admin/marketing-settings` (admins seulement) et `PublicMarketingSettingsController` sur `marketing-settings` (route `GET public`, sans connexion). Le contrôleur reçoit, appelle le service, renvoie. Pas de logique métier. |
| **DTO** (Data Transfer Object : la forme attendue des données reçues) | `UpdateMarketingSettingsDto` avec `@IsObject()` et `@IsBoolean()`. Un champ inconnu dans le corps donne un 400. |
| **Service** | `MarketingSettingsService` : lit la ligne unique, valide les ID avec `parseIntegrations`, lève `BadRequestException('…', 'MARKETING_INVALID_TAGS', { errors })` si besoin, écrit avec `this.prisma.marketingSettings`. |
| **Règles pures** | `marketing-providers.ts` : fonctions sans base ni Nest, faciles à tester. Le projet met souvent les règles dans des fichiers `*.rules.ts` ou `*.ts` purs, à côté du service. |
| **Spec** | `marketing-providers.spec.ts` : tests jest des fonctions pures. |

Les décorateurs qui protègent le contrôleur admin (extrait réel) :

```ts
@Controller('admin/marketing-settings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(...ADMIN_ROLES)
export class MarketingSettingsController {
  constructor(private readonly service: MarketingSettingsService) {}
  @Put()
  update(@Body() dto: UpdateMarketingSettingsDto, @CurrentUser() user: JwtPayload) {
    return this.service.update(dto, user.sub);
  }
}
```

### Les modules plus gros

Ils rangent les mêmes pièces dans des sous-dossiers, par exemple `src/working-hours/` :

```
working-hours.module.ts
controllers/working-hours.controller.ts
dto/working-hours.dto.ts
services/working-hours.service.ts
repositories/working-hours.repository.ts   (rare : seulement users, dentist-profile, working-hours)
```

Les très gros modules (`orders/`, `payments/`, `production/`, `quotations/`) ajoutent des fichiers `*.rules.ts` (règles pures), `*.contract.ts` (codes d'erreur et limites partagés avec le frontend), `*.mapper.ts` (forme de la réponse), des `listeners/` (écouteurs d'événements) et des `gateways/` (WebSockets).

**Injection de dépendances** : un service reçoit ce dont il a besoin par son constructeur (`constructor(private readonly prisma: PrismaService) {}`) ; Nest le fournit. Les modules **globaux** (`PrismaModule`, `AccessModule`, `MailModule`, `StorageModule`, `MediaModule`) n'ont pas besoin d'être importés pour être injectés.

## Authentification et rôles

### Les jetons

- Connexion (`POST /api/auth/sign-in`) : la réponse contient l'utilisateur et `authToken = { accessToken, refreshToken, expiresIn }`.
- **Jeton d'accès** (JWT signé avec `JWT_SECRET`) : valable **15 minutes**. Contenu : `sub` (id), `email`, `role`, `tv` (version du jeton).
- **Jeton de rafraîchissement** (signé avec `JWT_REFRESH_SECRET`) : valable **7 jours**. `POST /api/auth/refresh-token` rend une nouvelle paire.
- Lien de réinitialisation du mot de passe : jeton signé avec `JWT_RESET_SECRET`, valable 1 heure, utilisable une seule fois.
- Ces durées sont **écrites dans le code** (`auth.service.ts`, `auth.module.ts`). Les variables `JWT_EXPIRATION` et `JWT_REFRESH_EXPIRATION` présentes dans `.env.example` et `docker-compose.yml` ne sont lues nulle part.
- `tokenVersion` (colonne `User.tokenVersion`) : augmentée à chaque changement ou réinitialisation de mot de passe. Tous les anciens jetons (accès, rafraîchissement, WebSocket) deviennent invalides.
- Côté frontend, le jeton d'accès est envoyé en `Authorization: Bearer …` et copié dans un cookie `accessToken` pour la garde des pages (`oralign-frontend/src/lib/api/client.ts`, voir [5. Frontend](05-frontend.md)).

```mermaid
sequenceDiagram
  participant F as Frontend
  participant A as API
  F->>A: POST /api/auth/sign-in
  A-->>F: accessToken (15 min) + refreshToken (7 j)
  F->>A: GET /api/... (Bearer accessToken)
  A-->>F: 401 quand le jeton a expiré
  F->>A: POST /api/auth/refresh-token
  A-->>F: nouvelle paire
```

### Ce que vérifie chaque requête connectée

`JwtStrategy.validate()` (`src/auth/strategies/jwt.strategy.ts`), après la signature :

1. le compte existe, n'est pas archivé (`deletedAt`) ni bloqué (`isActive`) ;
2. `tv` du jeton = `tokenVersion` en base (sinon « Session revoked ») ;
3. le **rôle et l'e-mail sont relus en base** : un changement de rôle s'applique à la requête suivante ;
4. `mustChangePassword` est copié pour `PasswordChangeGuard`.

Coût : une lecture de `User` par requête. `JwtAuthGuard` marque la requête pour ne pas refaire la lecture si la garde est déclarée deux fois (globale + `@UseGuards`).

### Protéger une route

| Je veux… | J'écris |
|---|---|
| Une route publique (sans connexion) | `@Public()` sur la méthode. Pour une lecture publique appelée par le site vitrine, ajouter `@PublicReadThrottle()` (limites plus larges, car tout le trafic serveur du site arrive d'une seule IP). |
| Une route pour tout utilisateur connecté | Rien : `JwtAuthGuard` est global. |
| Une route réservée à des rôles | `@UseGuards(JwtAuthGuard, RolesGuard)` sur la classe + `@Roles(...ADMIN_ROLES)` (ou `@Roles(UserRole.dentist, ...)`) sur la classe ou la méthode. |
| Lire l'utilisateur dans la méthode | `@CurrentUser() user: JwtPayload` puis `user.sub` (id) et `user.role`. Les services prennent souvent un `Caller = { userId, role }`. |
| Vérifier qu'un dentiste ne lit que **ses** objets | Dans le service : `OrderAccessPolicy` (`scope(caller)` pour filtrer une liste, `assertCanRead(order, caller)` pour un objet). Règle : admin/super_admin tout ; dentist ses commandes (`doctorId`) ; designer les commandes assignées ; technician jamais (403), sauf les lectures production. Objet absent ou archivé : 404. |

Listes de rôles prêtes (`src/common/access/caller.ts`) : `ADMIN_ROLES` = admin + super_admin ; `PRODUCTION_ROLES` = technician + admin + super_admin. `RolesGuard` laisse **toujours** passer `super_admin`.

> **B tounsi :** `@Roles(...)` wa7dou ma ya3mel 7atta chay : `RolesGuard` mouch global, lazem tkoun `@UseGuards(JwtAuthGuard, RolesGuard)` 3al classe. W route `@Public()` ma t7otthech fi contrôleur 3andou `@Roles` 3al classe, sinon tjik 403 : a3mel classe wa7da lel public kima `marketing`.

### Autres contrôles côté serveur

- **Limites sur les routes d'authentification** (en plus des trois compteurs globaux), par IP :

  | Route | Limite |
  |---|---|
  | `POST /api/auth/sign-up` | 5 par heure |
  | `POST /api/auth/sign-in` | 10 par 15 min |
  | `POST /api/auth/verify-email` | 10 par 15 min |
  | `POST /api/auth/resend-verification` | 5 par heure |
  | `POST /api/auth/forgot-password` | 3 par heure |
  | `POST /api/auth/reset-password` | 10 par heure |

- **Verrouillage du compte** : 5 mauvais mots de passe → compte bloqué 15 minutes (`ACCOUNT_LOCKED`). Code de vérification d'e-mail : 6 chiffres, 15 minutes, 5 essais. Mots de passe hachés avec bcrypt (coût 12).
- **Praticien inactif** : création et envoi de commande refusés en 403 `ACCOUNT_DORMANT` (`src/users/activity/doctor-ordering.policy.ts`).
- **E-mail non vérifié, compte pas encore validé par l'admin, profil incomplet** : la connexion n'est pas refusée et aucun contrôle `isEmailVerified` / `verificationStatus` n'a été trouvé dans les services commandes et paiements au commit 53647c3. Ces étapes sont guidées par le frontend (garde d'onboarding). « À vérifier » si c'est voulu.
- **WebSockets** (`/dashboard`, `/support-chat`, `/treatment-chat`) : `SocketAuth` (`src/common/ws/socket-auth.ts`) fait les mêmes contrôles à la connexion et coupe la socket à l'expiration du jeton. Même liste CORS que le HTTP.

## Validation des entrées

Chaque corps (`@Body()`), paramètre d'URL (`@Query()`) ou formulaire est décrit par une classe DTO avec les décorateurs de **class-validator** (`@IsString()`, `@IsOptional()`, `@IsEnum()`, `@MaxLength()`, `@IsUUID()`…) et de **class-transformer** (`@Transform()`, `@Type()`).

Réglages du `ValidationPipe` global (`main.ts`) :

| Option | Effet |
|---|---|
| `whitelist: true` | Les champs sans décorateur sont retirés. |
| `forbidNonWhitelisted: true` | Un champ inconnu donne **400** (« property x should not exist »). Un nouveau champ envoyé par le frontend doit donc être déclaré dans le DTO. |
| `transform: true` | Le contrôleur reçoit une vraie instance de la classe DTO. |
| `enableImplicitConversion: true` | Les textes de l'URL sont convertis selon le type TypeScript (`"3"` → `3`). |

Décorateurs maison : `@IsCalendarDate()` (jour `YYYY-MM-DD` qui existe vraiment), `@IsClockTime()` (heure) dans `src/common/decorators/`. Aides de `src/common/dto/query-transforms.ts` : `toQueryList` (liste `a,b` ou `?x=a&x=b`), `toOptionalTrimmed` (texte vide = pas de filtre), `rawBoolean`.

**Le piège des booléens.** Avec `enableImplicitConversion`, un champ `boolean` reçu sous forme de texte (paramètre d'URL ou formulaire `multipart/form-data`) passe par `Boolean()` **avant** `@Transform` : la chaîne `"false"` devient `true`. Le JSON n'est pas touché. Règle pour tout nouveau booléen d'URL ou de multipart :

```ts
@IsOptional()
@Transform(rawBoolean)   // lit la valeur brute dans obj[key]
@IsBoolean()
includeArchived?: boolean;
```

Champs encore écrits avec l'ancienne façon (ils lisent `value`, donc `"false"` y vaut `true`) au commit 53647c3 :

- `src/community/dto/community-submission.dto.ts` : `consent`, `contactConsent` (formulaire multipart) ;
- `src/slider-media/dto/slider-media.dto.ts` : `clearDesktopUrl`, `clearMobileUrl`, `includeDeleted`, `deletedOnly` ;
- `src/support/dto/support.dto.ts` : `unreadOnly`, `includeDeleted` ;
- `src/invoices/dto/invoice.dto.ts` : `includeDeleted` (fonction `toBool`) ;
- `src/orders/dto/order.dto.ts` et `src/patients/dto/patient.dto.ts` : `includeDeleted`.

Le frontend n'envoie souvent que `true` pour ces filtres, donc le bug reste caché. À corriger avec `rawBoolean` quand on touche ces fichiers.

## Base de données côté code

- `PrismaService` (`src/prisma/prisma.service.ts`) est **global** : on l'injecte partout avec `constructor(private readonly prisma: PrismaService)`.
- Connexion : un pool `pg` de 20 connexions max, l'adaptateur `PrismaPg`, et autour l'adaptateur `withSerializedTransactions`.
- **Un getter par table** : `this.prisma.dentalOrder`, `this.prisma.payment`… Ces getters sont écrits à la main. Trois modèles n'en ont pas (`SupplementalToothSelection`, `SupplementalToothContact`, `DataMigrationRun`) : on ne les utilise que dans une transaction (`tx.supplementalToothSelection`). Un **nouveau modèle** = un nouveau getter à ajouter, sinon TypeScript refuse `this.prisma.nouveauModele`.
- **Transactions** : `this.prisma.$transaction(async (tx) => { ... })`. Dans le callback, utiliser `tx`, jamais `this.prisma` (sinon la requête sort de la transaction). Le SQL brut (`$queryRaw`, `$executeRaw`) n'est exposé que sur `tx`.
- **Verrous de ligne** : le projet n'utilise pas de niveau d'isolation spécial. Pour éviter deux écritures concurrentes, il verrouille la ligne parente avec `SELECT … FOR UPDATE` en SQL brut au début de la transaction (exemples : `lockProductionOrder` dans `src/production/production-batch-projection.ts`, `lockQuoteForEdit` dans `src/quotations/quote-money.ts`, `lockInstallmentRow` dans `src/payments/services/transfer-transitions.ts`).
- **Pourquoi `withSerializedTransactions`** (`src/prisma/serialized-transactions.ts`) : Prisma 7 charge les relations d'un `select` imbriqué en parallèle ; dans une transaction, elles partagent une seule connexion. `pg` 8 met alors en file avec un avertissement (« client.query() when the client is already executing a query »), et `pg` 9 ne le fera plus. L'adaptateur envoie les requêtes une par une. **Tout nouveau `new PrismaClient(...)` qui fait des transactions** (scripts) doit envelopper son adaptateur de la même façon (voir `src/scripts/rebuild-production-progress.ts`).
- **Erreurs Prisma** traduites par le filtre global : `P2002` (doublon) → 409 `UNIQUE_CONSTRAINT`, `P2025` (ligne disparue) → 404 `RECORD_NOT_FOUND`, `P2003` (clé étrangère) → 409 `FOREIGN_KEY_CONSTRAINT`.
- **Habitudes du projet** :
  - suppression douce : colonne `deletedAt` (corbeille), suppression définitive seulement si rien n'en dépend (`DeletionBlockedException`) ; règles dans `DELETION-POLICY.md` à la racine ;
  - historique d'une commande : `OrderAuditLog`, écrit dans la même transaction que le changement (`src/common/audit/order-audit-entry.ts`) ;
  - montants en `Decimal` (Prisma), dinars à 3 décimales ;
  - dates « du jour » toujours en heure de Tunis (`src/common/time/business-day.ts`) : les conteneurs tournent en UTC ;
  - listes paginées : `PaginatedResponse` (`data`, `total`, `page`, `limit`, `totalPages`) dans `src/common/dto/response.dto.ts`.
- Schéma, migrations et commandes Prisma : [3. Base de données](03-base-de-donnees.md).

## Fichiers et stockage

- **Racine unique** : `process.cwd()/uploads`. Dans le conteneur : `/app/uploads`, monté sur un volume Docker (local) ou un dossier de l'hôte (`UPLOADS_HOST_DIR` en production). Ne jamais ajouter un deuxième `ServeStaticModule` : c'était un bug (404 sur tous les avatars).
- `StorageModule` (global) fournit `LocalStorageService` (aussi sous le jeton `STORAGE_SERVICE`) : `uploadFile(file, dossier, { optimizeImage })` écrit un fichier avec un nom aléatoire (UUID) et renvoie `/uploads/<dossier>/<nom>`. Avec `optimizeImage`, l'image est réencodée en WebP 512 px par `sharp` ; un fichier qui n'est pas une vraie image est refusé. Les gros modules (commandes, plans, paiements, support, blog…) écrivent eux-mêmes sous la même racine.

| Dossier sous `uploads/` | Contenu | Accès |
|---|---|---|
| `orders/<orderId>/…` | Photos, scans, ZIP, plans, devis, reçus de virement récents | **Privé** (404 en statique) : routes authentifiées seulement |
| `payments/` | Anciens reçus d'échéances | **Privé** |
| `treatment-fee-proofs/` | Anciens reçus de frais d'étude | **Privé** |
| `tmp/chunked/<sessionId>/` | Morceaux d'un envoi fractionné en cours | Interne (nettoyé après 24 h) |
| `avatars/`, `patient-photos/`, `company-logos/`, `blog/`, `slider/`, `community/<id>/`, `support/<convId>/` | Images publiques ou à nom aléatoire (UUID) | Public par URL (quiconque a l'adresse peut ouvrir le fichier) |

- **Nouveau dossier privé** : l'ajouter à `PRIVATE_UPLOAD_DIRS` dans `src/common/http/private-uploads.ts` et servir les fichiers par une route protégée.
- **Scanner de sécurité** (`src/media/file-security.ts`, fonctions `scanUploadContent`, `scanUploadFile`, `scanZipBuffer`, `isDangerousUploadExtension`) :
  - politique choisie par le propriétaire : **tout type accepté sauf scripts et exécutables** (liste noire d'extensions) ;
  - refuse un contenu exécutable (`MZ`, ELF, Mach-O, `#!`…) même renommé ;
  - pour les formats à signature (JPEG, PNG, PDF, ZIP, MP4…), le contenu doit correspondre à l'extension ;
  - pour les formats texte (STL ASCII, PLY, OBJ, DICOM sans préambule), cherche des marqueurs de script ;
  - pour un ZIP, lit seulement le répertoire central (jamais décompressé) : entrées dangereuses, chemins `../`, ratios de « bombe ZIP ».
  - Utilisé par les fichiers de commande, les reçus de paiement et les documents de plan.
- **Optimisation en arrière-plan** (`MediaModule`, global) : après l'écriture, `mediaProcessing.enqueue(kind, id)`. File en mémoire, **un seul travail à la fois** (sharp et le rendu 3D sont lourds). L'état est dans la colonne `processingStatus` ; au démarrage, `MediaReconciliationService` remet en file ce qui était en cours.
- **Envois fractionnés et reprise** des gros fichiers (CBCT) : `UploadSession`, voir [10. Commandes](modules/10-commandes.md).

## E-mails

- `MailModule` est **global** : `MailService` (`src/mail/mail.service.ts`) et `OrderNotificationService` (`src/mail/order-notification.service.ts`, qui envoie les e-mails du cycle de vie d'une commande à « tous les admins actifs » + au praticien).
- **Transport** : nodemailer en SMTP. Variables : `MAIL_HOST`, `MAIL_PORT` (TLS direct si 465), `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_FROM_NAME`, `MAIL_REPLY_TO`, `MAIL_LOGO_URL`, `MAIL_EHLO_NAME`.
- **Sans `MAIL_HOST` + `MAIL_USER` + `MAIL_PASSWORD`**, rien ne part : un avertissement au démarrage, puis une ligne `[MAIL DISABLED] To: … | Subject: …` par e-mail. Hors production, cette ligne contient aussi le code OTP ou le lien : pratique pour tester une inscription en local.
- `MAIL_FROM` peut contenir un nom affiché : seule l'adresse est gardée dans l'enveloppe SMTP. Sans `MAIL_FROM`, l'expéditeur est `MAIL_USER`.
- **Délivrabilité** :
  - le domaine de l'expéditeur doit être authentifié (SPF + DKIM) chez le fournisseur SMTP, sinon les e-mails vont en spam. Un avertissement est écrit au démarrage si le domaine de `MAIL_FROM` diffère de celui de `MAIL_USER` ;
  - **DKIM** (signature du message) par l'application, en option : `MAIL_DKIM_SELECTOR` + `MAIL_DKIM_PRIVATE_KEY` (clé PEM, ou PEM encodé en base64 pour rester compatible avec `deploy.sh`), `MAIL_DKIM_DOMAIN` facultatif (`src/mail/mail-auth.ts`). Au démarrage, une vérification DNS (SPF, DMARC, DKIM) écrit son résultat dans les logs ;
  - chaque e-mail part en HTML + texte brut (le texte est déduit du HTML).
- **Modèles** : fonctions TypeScript qui renvoient `{ html, subject }`, en anglais et en français seulement (`Lang = 'en' | 'fr'`) :
  - `src/mail/templates.ts` : vérification, mot de passe, commandes, plans, devis, factures, production, rendez-vous ;
  - `src/mail/templates.account-activity.ts` : inactivité (exporte les briques `shell`, `button`, `greeting`, `paragraph`, `escapeHtml`) ;
  - `src/mail/templates.draft-reminder.ts` : rappel de brouillon (réutilise ces briques).
- **Langue** : celle du destinataire (`User.preferredLanguage`), lue par `resolveLang` ou passée par l'appelant ; repli anglais. Les patients ne sont pas des utilisateurs : les e-mails de rendez-vous reçoivent la langue en paramètre.
- **Règle d'or** : un e-mail ne doit **jamais** faire échouer l'action métier. `OrderNotificationService` et l'écouteur des notifications attrapent les erreurs et les écrivent dans les logs. Un e-mail qui ne doit pas se perdre passe par une table « boîte d'envoi » (outbox) relancée par une tâche planifiée (avis de livraison de la production, voir [14. Production](modules/14-production-labo.md)).
- Configuration réelle de production et procédure DNS : [6. Déploiement](06-deploiement.md) et `DEPLOYMENT.md`.

## Notifications

- **Cloche in-app** = table `Notification` (`recipientId`, `type` de l'enum `NotificationType`, `title`, `message`, `link` (chemin du frontend), `metadata`, `readAt`, `subjectKey`).
- Le texte est **déjà traduit** au moment de l'écriture, dans la langue du destinataire (`NotificationsService.create` reçoit `{ en, fr }`).
- **Chemin normal** :

```mermaid
flowchart LR
  S["Service métier"] -- "events.emit('order.submitted', ...)" --> B["Bus EventEmitter2 (mémoire)"]
  B --> L["NotificationsListener @OnEvent"]
  L --> N["NotificationsService.create (table Notification)"]
  L --> M["OrderNotificationService / MailService (e-mail)"]
  B --> D["DashboardEventsListener"]
  D --> W["WebSocket /dashboard : 'recharge'"]
```

  1. Le service métier émet un événement nommé `<objet>.<verbe au passé>` (liste et contenus dans `src/notifications/events/notification-events.ts`), après sa transaction.
  2. `NotificationsListener` (`src/notifications/listeners/notifications.listener.ts`, 36 gestionnaires `@OnEvent`) écrit les lignes et envoie les e-mails, chaque gestionnaire enveloppé dans `safe()` (une erreur est écrite dans les logs, jamais remontée).
  3. D'autres écouteurs réagissent au même bus : `DashboardEventsListener` (vide le cache et prévient les navigateurs), `draft-reminder-notices.listener.ts`, `doctor-activity-notices.listener.ts`, `invoice-auto.service.ts`.
- Le bus est **en mémoire** : un événement émis juste avant un crash est perdu. Pour ce qui doit survivre (avis de livraison au praticien, e-mail groupé aux admins), la production utilise des tables outbox (`ProductionNotice`, `ProductionAdminDigest`) lues toutes les 60 s, avec 5 essais et des délais croissants (1 min, 5 min, 15 min, 1 h). Détails : [14. Production labo](modules/14-production-labo.md).
- **Lecture** : `GET /api/notifications`, `GET /api/notifications/unread-count`, `POST /api/notifications/:id/read`, `POST /api/notifications/read-all`, `POST /api/notifications/subject/:subjectKey/read`. Chacun ne voit que **ses** lignes, admin compris. Le frontend interroge le compteur toutes les 20 s (`oralign-frontend/src/lib/hooks/use-notifications.ts`) ; il n'y a pas de poussée temps réel pour la cloche.
- Ajouter une notification : (1) valeur dans l'enum `NotificationType` + migration ; (2) événement dans `notification-events.ts` ; (3) gestionnaire `@OnEvent` dans le listener ; (4) `this.events.emit(...)` dans le service, sans bloquer l'action ; (5) spec dans `notifications.listener.spec.ts`.

## PDF

- **Principe** : on construit une page HTML (chaîne de caractères avec `<style>` intégré), puis Chromium l'« imprime » en PDF via `puppeteer-core`. Le Chromium est celui du système : installé dans l'image Docker (`apk add chromium`, `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser`). Sur un PC, il cherche `PUPPETEER_EXECUTABLE_PATH`, `CHROME_BIN`, `CHROMIUM_PATH` puis les chemins Chrome habituels (Windows, macOS, Linux).
- **Service partagé** : `PdfRendererService` (`src/common/pdf/pdf-renderer.service.ts`, à importer via `PdfModule`). Un navigateur par processus, relancé s'il meurt ; une page par document ; A4 ; en-tête et pied de page Chromium (« Page X / Y ») ; **toute requête réseau est bloquée** (images en `data:` seulement) ; délai max 60 s. Logo des documents : `src/common/pdf/document-logo.ts` (logo des réglages de facturation, sinon `assets/app-logo.svg`).
- Qui fait des PDF :

| Document | Fichier | Langues |
|---|---|---|
| Devis | `src/quotations/services/quotation-pdf.service.ts` (son propre Chromium) | fr, en, **ar** |
| Facture | `src/invoices/services/invoice-pdf.service.ts` (son propre Chromium) | fr, en |
| Synthèse comptable (factures) | `src/invoices/services/invoice-accounting.service.ts` via `PdfRendererService` | à vérifier |
| Fiche de commande (`GET /api/orders/:id/sheet`) | `src/orders/services/order-pdf.service.ts` (son propre Chromium, préchauffé au démarrage) | à vérifier |
| Rapport des paiements (`POST /api/payments/report`) | `src/payments-report/` via `PdfRendererService` | fr, en |

- **Arabe** : l'image installe `font-noto-arabic` (la police `ttf-dejavu` n'a pas de glyphes arabes ; sans police arabe on voit des carrés). En option, déposer `Amiri-Regular.ttf` dans `oralign-backend/assets/fonts/` ou indiquer `ORALIGN_ARABIC_FONT_PATH` : le devis l'intègre (`fontFaceCss()`), pour un rendu identique partout.
- Un nouveau document doit utiliser `PdfRendererService` (pas un nouveau lancement de Chromium). On ne peut pas prévisualiser ces PDF avec le serveur du frontend : il faut de vraies données et le backend.

## Tâches planifiées

Le projet n'utilise **pas** `@nestjs/schedule`. Chaque tâche est un service avec `onModuleInit` (ou `onApplicationBootstrap`) qui lance un `setTimeout` (premier passage) puis un `setInterval`, avec `.unref()` et arrêt dans `onModuleDestroy`. Chaque passage traite ce qui est **dû** (pas un instant exact) : un passage manqué ne fait que retarder.

| Tâche | Fichier | 1er passage après démarrage | Puis toutes les | Coupée si `NODE_ENV=test` | Ce qu'elle fait |
|---|---|---|---|---|---|
| Rappels de brouillon | `src/orders/draft-reminders/draft-reminder-sweep.service.ts` | 3 min | 1 h | oui | E-mail + cloche après 3 puis 7 jours sans modification (2 max), réglage admin on/off. [10](modules/10-commandes.md) |
| Inactivité des praticiens | `src/users/activity/doctor-inactivity-sweep.service.ts` | 5 min | 24 h | oui | Avertit puis met en sommeil (`inactiveSince`) un praticien sans commande. [15](modules/15-comptes-patients-utilisateurs.md) |
| Fidélité trimestrielle | `src/loyalty/services/loyalty.service.ts` | 30 s | 6 h | non | Clôture les trimestres terminés (`LoyaltyQuarterResult`). [12](modules/12-devis-packs-fidelite.md) |
| Nettoyage technique | `src/orders/services/upload-cleanup.service.ts` | 1 min | 6 h | non | Envois fractionnés abandonnés (> 24 h), fichiers de commande en corbeille depuis > 30 jours, conversations support archivées depuis > 30 jours. |
| Réconciliation carte ClicToPay | `src/payments/services/clictopay-reconciliation.service.ts` | 30 s | `CLICTOPAY_RECONCILE_INTERVAL_MS` (5 min) | non (mais seulement si ClicToPay est configuré) | Redemande à la banque l'état des paiements carte en cours (25 par passage) : payé, expiré ou encore en attente. [13](modules/13-factures-paiements.md) |
| Avis de livraison labo | `src/production/notifications/production-notice.dispatcher.ts` | 15 s | 60 s | oui | Envoie la cloche + l'e-mail au praticien après le délai de grâce `PRODUCTION_NOTICE_DELAY_MINUTES`. [14](modules/14-production-labo.md) |
| E-mail groupé aux admins (actes labo) | `src/production/notifications/admin-digest.dispatcher.ts` | 20 s | 60 s | oui | Un e-mail par commande et par fenêtre `PRODUCTION_ADMIN_DIGEST_MINUTES`. [14](modules/14-production-labo.md) |
| Suivi du passage aux prix HT | `src/quotations/services/ht-switch-followup.service.ts` | `HT_SWITCH_BOOT_DELAY_MS` (20 s) | `HT_SWITCH_RETRY_MS` (10 min), pendant 7 jours | oui (et `HT_SWITCH_DISABLED=true`) | Recalcule les anciens devis que le SQL du jour du passage HT n'a pas pu traiter, cloches aux praticiens concernés. [12](modules/12-devis-packs-fidelite.md) |
| Rattrapage des médias | `src/media/media-reconciliation.service.ts` | 15 s | une fois par démarrage | non | Remet en file les optimisations interrompues, traite les anciens fichiers (300 max par table et par démarrage). |

Avec **deux conteneurs backend**, chaque tâche tournerait deux fois. Les tâches d'argent et d'envoi sont protégées par des verrous de ligne et des statuts, mais il n'y a aujourd'hui qu'une seule instance.

## Configuration (.env)

- Le code lit la configuration **à un seul endroit** : `src/common/config/env.ts` (objet `env`, ex. `env.frontendUrl`), plus `requiredSecret()` pour les secrets JWT. Exceptions : `DATABASE_URL` (Prisma, scripts), la recherche de Chromium et les variables `HT_SWITCH_*` et des scripts.
- Local : fichier `oralign-backend/.env` (modèle : `.env.example`) et `.env` à la racine pour Docker Compose. Production : `.env.production` sur le serveur.
- **Attention production** : `docker-compose.production.yml` vide `env_file`. Une variable n'arrive au conteneur que si elle est listée dans un bloc `environment:` de `docker-compose.yml` (colonne « B ») ou de `docker-compose.production.yml` (colonne « P »). Sinon le code prend sa valeur par défaut.

Valeurs : jamais de vraie valeur dans ce manuel ni dans git. « Défaut » = valeur prise par le code si la variable est absente.

| Variable | Sert à | Obligatoire ? | Défaut dans le code | Prod (B/P) |
|---|---|---|---|---|
| `NODE_ENV` | `development`, `test` ou `production`. Change les contrôles (secrets, CORS, Swagger, HSTS, `DevController`). | non | `development` (mais `docker-compose.yml` met `production` par défaut) | B, P |
| `HTTP_PORT` | Port d'écoute. | non | 3000 | B |
| `DATABASE_URL` | Connexion PostgreSQL (API, migrations, scripts, seeds). | **oui** | aucun | B |
| `JWT_SECRET` | Signe les jetons d'accès (et vérifie les WebSockets). | **oui** (prod : 32 caractères min., pas une valeur d'exemple, sinon refus de démarrer) | valeur de secours non sûre hors prod, avec avertissement | B |
| `JWT_REFRESH_SECRET` | Signe les jetons de rafraîchissement. | **oui** (mêmes règles) | idem | B |
| `JWT_RESET_SECRET` | Signe les liens « mot de passe oublié ». | **oui** (mêmes règles) | idem | B |
| `JWT_EXPIRATION`, `JWT_REFRESH_EXPIRATION` | **Non lues** (durées écrites dans le code). | non | — | B |
| `FRONTEND_URL` | Liens dans les e-mails, CORS, `frame-ancestors` de `/uploads`. | **oui en prod** (refus de démarrer) | `http://localhost:3001` | B |
| `API_PUBLIC_URL` (ancien nom `APP_URL`) | URL publique de l'API pour les liens « accepter / refuser » des rendez-vous. | non (liens omis + avertissement) | aucun | P |
| `CORS_ORIGINS` | Origines navigateur en plus, séparées par des virgules. | non | vide | absent |
| `ENABLE_SWAGGER` | Page `/docs`. | non | vrai hors prod | B, P |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Cache Redis. | oui (cache) | `localhost`, 6379, aucun | B |
| `LOG_LEVEL` | **Non lue** par le code. | non | — | B, P |
| `MAIL_HOST`, `MAIL_USER`, `MAIL_PASSWORD` | Serveur SMTP et compte. | non (sans eux : aucun e-mail) | aucun | P |
| `MAIL_PORT` | Port SMTP (465 = TLS direct). | non | 587 | P |
| `MAIL_FROM`, `MAIL_FROM_NAME`, `MAIL_REPLY_TO` | Expéditeur, nom affiché, adresse de réponse. | non | `MAIL_USER`, « Oralign », `MAIL_FROM` | P |
| `MAIL_LOGO_URL` | Logo dans les e-mails. | non | logo sous `FRONTEND_URL` | P |
| `MAIL_EHLO_NAME` | Nom annoncé au serveur SMTP. | non | domaine de l'expéditeur | P |
| `MAIL_DKIM_DOMAIN`, `MAIL_DKIM_SELECTOR`, `MAIL_DKIM_PRIVATE_KEY` | Signature DKIM par l'application. | non | coupée | P |
| `CLICTOPAY_API_URL`, `CLICTOPAY_USERNAME`, `CLICTOPAY_PASSWORD`, `CLICTOPAY_RETURN_URL`, `CLICTOPAY_FAIL_URL` | Paiement carte ClicToPay. Les 5 sont nécessaires pour activer la carte. | non dans le code ; **oui** pour `docker-compose.production.yml` | aucun | P |
| `CLICTOPAY_CURRENCY` | Code devise (dinar). | non | 788 | P |
| `CLICTOPAY_TIMEOUT_MS` | Délai d'un appel à la banque. | non | 15 000 | P |
| `CLICTOPAY_SESSION_TTL_MS` | Durée de vie d'une page de paiement. | non | 15 min | absent |
| `CLICTOPAY_RECONCILE_INTERVAL_MS` | Fréquence de la réconciliation. | non | 5 min | absent |
| `MOCK_PAYMENT_CONTROLLABLE` | Dev/QA : en-tête `X-Mock-Outcome` sur la passerelle factice. | non | faux | absent |
| `ALLOW_MOCK_PAYMENTS` | Autoriser la passerelle factice en production (à ne jamais activer). | non | faux | absent |
| `PRODUCTION_NOTICE_DELAY_MINUTES` | Délai de grâce des avis de livraison. | non | 10 | P |
| `PRODUCTION_ADMIN_DIGEST_MINUTES` | Fenêtre de l'e-mail groupé aux admins. | non | 10 | absent |
| `HT_SWITCH_DISABLED`, `HT_SWITCH_BELLS_DISABLED` | Couper le suivi HT / ses cloches (`true`). | non | faux | P |
| `HT_SWITCH_BOOT_DELAY_MS`, `HT_SWITCH_RETRY_MS` | Délais du suivi HT. | non | 20 s, 10 min | P |
| `ORALIGN_ARABIC_FONT_PATH` | Police arabe à intégrer au devis. | non | `assets/fonts/Amiri-Regular.ttf` si présent | absent |
| `PUPPETEER_EXECUTABLE_PATH`, `CHROME_BIN`, `CHROMIUM_PATH` | Où trouver Chromium. | non (fixé dans le `Dockerfile`) | recherche automatique | Dockerfile |
| `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_NAME`, `SUPER_ADMIN_PHONE`, `SUPER_ADMIN_COUNTRY` | Script `create-super-admin`. | toujours passer email et mot de passe | valeurs d'exemple dans le script | à passer avec `-e` |
| `DEMO_TECHNICIAN_EMAIL`, `DEMO_TECHNICIAN_PASSWORD`, `DEMO_TECHNICIAN_NAME` | Script `create-demo-technician`. | non | adresse démo, mot de passe généré | à passer avec `-e` |
| `PRODUCTION_SCRIPT_PAGE_SIZE` | Taille des pages des scripts production. | non | 200 | à passer avec `-e` |

Côté Docker seulement (lues par Compose, pas par le code) : `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `UPLOADS_HOST_DIR`. Voir [6. Déploiement](06-deploiement.md).

## Erreurs, logs et santé

**Format d'erreur** (toujours le même, produit par `src/common/exceptions/exception.filter.ts`) :

```json
{
  "statusCode": 409,
  "message": "Texte lisible (peut changer)",
  "errorCode": "CODE_STABLE",
  "timestamp": "2026-12-17T10:00:00.000Z"
}
```

- Lancer les erreurs métier avec les classes de `src/common/exceptions/app.exception.ts` : `BadRequestException(message, errorCode?, details?)`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `ConflictException`, `GoneException`. Les membres de `details` sont ajoutés au JSON (ex. `{ warnings: [...] }`), sans écraser les 4 clés ci-dessus.
- Le frontend réagit au **`errorCode`**, jamais au message. Les codes stables partagés sont rangés dans `src/common/exceptions/domain-error-codes.ts` et dans les fichiers `*.contract.ts` des modules ; le frontend a leur miroir (`oralign-frontend/src/lib/types/billing.ts`, `entities.ts`…).
- Les exceptions natives de Nest (`@nestjs/common`) marchent aussi : un deuxième argument en MAJUSCULES_SOULIGNÉES est renvoyé comme `errorCode`.
- Erreur de validation de DTO : 400 avec `message` = **tableau** de textes, sans `errorCode`.
- Erreur inattendue : 500 `Internal server error` (aucun détail technique envoyé), et le vrai message + la pile dans les logs.

**Logs** : le `Logger` de Nest écrit sur la sortie standard ; Prisma y ajoute ses avertissements et erreurs. Lire : `docker logs --tail 200 oralign-backend` (local) ; en production, voir [6. Déploiement](06-deploiement.md). Pas de fichier de log, pas de service externe. Lignes utiles à chercher : `[MAIL DISABLED]`, `Origin refused by CORS allowlist`, `Unhandled error on`, `DKIM`.

**Santé** :

| Route | Réponse | Remarque |
|---|---|---|
| `GET /api/health` | `{ "status": "ok", "timestamp": "…" }` | Public. Utilisé par le `HEALTHCHECK` du `Dockerfile`, `docker-compose.yml` et `scripts/deploy.sh`. **Ne teste pas la base** : `PrismaService.isHealthy()` existe mais n'est appelé nulle part. |
| `GET /api` | `Hello World!` | Reste du modèle NestJS. |

## API du socle

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `/api/health` | public | Santé du processus. |
| POST | `/api/auth/sign-up` | public | Crée un compte praticien, envoie le code de vérification. |
| POST | `/api/auth/sign-in` | public | Connexion, renvoie les jetons. |
| POST | `/api/auth/verify-email` | public | Valide le code à 6 chiffres, renvoie des jetons. |
| POST | `/api/auth/resend-verification` | public | Renvoie un code. |
| POST | `/api/auth/forgot-password` | public | Envoie le lien de réinitialisation. |
| POST | `/api/auth/reset-password` | public | Nouveau mot de passe via le lien (révoque les sessions). |
| POST | `/api/auth/refresh-token` | public (jeton de rafraîchissement) | Nouvelle paire de jetons. |
| POST | `/api/auth/change-password` | connecté (même sur mot de passe temporaire) | Change le mot de passe, révoque les autres sessions, renvoie une paire neuve. |
| GET | `/api/users/me` | connecté (même sur mot de passe temporaire) | Profil de l'utilisateur courant. |
| GET / POST | `/api/notifications…` | connecté | Cloche (voir Notifications). |
| GET | `/docs` | public si `ENABLE_SWAGGER` | Swagger : toutes les routes, testables avec un jeton (« Authorize »). |
| GET | `/uploads/<dossier>/<fichier>` | public sauf dossiers privés | Fichiers statiques. |

Les routes métier sont décrites dans les chapitres 10 à 16. La liste complète et à jour est dans Swagger (`http://localhost:3000/docs` en local).

## Scripts

### Scripts npm (`oralign-backend/package.json`)

| Script | Fait quoi |
|---|---|
| `build` | `prisma generate` puis `nest build` → `dist/`. |
| `start`, `start:dev`, `start:debug` | Lance l'API (avec rechargement / débogueur). |
| `start:prod` | `node dist/src/main`. |
| `lint` | ESLint **avec `--fix` sur tout l'arbre** : à éviter (voir Pièges). |
| `format` | Prettier sur tout `src/` et `test/` : à éviter pour la même raison. |
| `test`, `test:watch`, `test:cov`, `test:debug` | jest. |
| `test:e2e` | `test/app.e2e-spec.ts` (modèle NestJS, demande une base et Redis ; pas lancé en CI, à vérifier s'il passe). |
| `db:migrate` | `prisma migrate deploy`. |
| `db:generate` | `prisma generate`. |
| `create-super-admin` / `:dev` | Voir ci-dessous. |
| `create-demo-technician` / `:dev` | Voir ci-dessous. |
| `production:rebuild-progress` / `:dev` | Voir ci-dessous. |
| `production:import-history` / `:dev` | Voir ci-dessous. |

### Scripts de `src/scripts/` (compilés dans `dist/src/scripts/`)

Le conteneur de production n'a que `node` et `dist/` (pas de `ts-node`, pas de `jest`). On lance donc la version compilée :

| Script | Rôle | Commande (local, service `backend`) |
|---|---|---|
| `create-super-admin.ts` | Crée ou met à jour le compte `super_admin` (vérifié, actif, téléphone et pays remplis pour passer l'onboarding). Le script contient des valeurs par défaut d'exemple : **toujours** passer un e-mail et un mot de passe. | `docker compose exec -e SUPER_ADMIN_EMAIL=… -e SUPER_ADMIN_PASSWORD=… backend node dist/src/scripts/create-super-admin` |
| `create-demo-technician.ts` | Crée ou remet à zéro une technicienne de démo (mot de passe temporaire). Refuse la production sans `--force`. | `docker compose exec backend node dist/src/scripts/create-demo-technician` |
| `rebuild-production-progress.ts` | Recalcule la table `ProductionProgress` depuis les événements. Sans risque, rejouable. | `docker compose exec backend node dist/src/scripts/rebuild-production-progress` |
| `import-production-history.ts` | Import unique : transforme les lots déjà livrés « à l'ancienne » en événements de production. Rejouable (ignore ce qui est déjà importé). | `docker compose exec backend node dist/src/scripts/import-production-history` |

En production, même commande avec le projet et les fichiers Compose du serveur : voir [6. Déploiement](06-deploiement.md).

### Autres scripts

| Fichier | Rôle |
|---|---|
| `oralign-backend/scripts/migrate.mjs` | Lancé à **chaque démarrage** du conteneur : reconnaît une ancienne base faite avec `db push`, répare un échec de migration connu (ClicToPay), puis `prisma migrate deploy`. |
| `oralign-backend/scripts/clictopay-acceptance.js` | Recette ClicToPay : copier dans le conteneur (`docker cp`) puis `docker exec oralign-backend node /app/clictopay-acceptance.js register <ref>`. Voir `CLICTOPAY.md`. |
| `oralign-backend/prisma/seeds/run-seeds.ts` | Données de départ (packs + paliers de fidélité). Demande `ts-node` : à lancer dans un conteneur `node:22-alpine` qui voit la base (voir [3. Base de données](03-base-de-donnees.md)). |

## Recettes pas à pas

Après chaque recette : TypeScript, ESLint sur les fichiers touchés, jest (section Tests), puis essai réel (Swagger ou frontend), à 375 px d'abord pour l'écran concerné. Un push sur `main` ne déploie pas : voir [6. Déploiement](06-deploiement.md).

### Je veux ajouter un endpoint à un module existant

Exemple : `DELETE /api/admin/marketing-settings` qui remet les balises marketing à zéro.

1. **Service** `src/marketing/marketing-settings.service.ts` : ajouter `async reset(userId: string)` qui écrit avec `this.prisma.marketingSettings…` et renvoie `this.getForAdmin()`. Toute règle va ici, pas dans le contrôleur.
2. **DTO** : si la route reçoit un corps ou des paramètres d'URL, créer une classe dans `marketing-settings.dto.ts` (chaque champ décoré ; booléen d'URL avec `rawBoolean`).
3. **Contrôleur** `src/marketing/marketing-settings.controller.ts` : dans `MarketingSettingsController`, ajouter `@Delete() reset(@CurrentUser() user: JwtPayload) { return this.service.reset(user.sub); }` avec `@ApiOperation({ summary: '…' })`. La classe porte déjà `@UseGuards(JwtAuthGuard, RolesGuard)` + `@Roles(...ADMIN_ROLES)`.
4. **Ordre des routes** : une route fixe (`'summary'`) doit être déclarée **avant** une route à paramètre (`':id'`) du même contrôleur, sinon `:id` l'avale.
5. **Erreurs** : lever `BadRequestException('…', 'CODE_STABLE')` (classes de `common/exceptions/app.exception.ts`).
6. **Test** : ajouter un cas dans un `*.spec.ts` du module (service avec un faux `PrismaService`).
7. **Frontend** : fonction dans `oralign-frontend/src/lib/api/marketing.service.ts`, hook dans `src/lib/hooks/use-marketing-settings.ts` (voir [5. Frontend](05-frontend.md)).
8. **Vérifier** : Swagger `/docs`, bouton « Authorize » avec un jeton admin, appeler la route ; puis un jeton dentist → 403.

### Je veux créer un nouveau module

Exemple : un module `announcements`.

1. Si une table est nécessaire : modèle dans `prisma/schema.prisma`, migration ([3. Base de données](03-base-de-donnees.md)), puis **un getter** dans `src/prisma/prisma.service.ts` (`get announcement() { return this.prisma.announcement; }`).
2. Créer `src/announcements/` avec `announcements.module.ts`, `controllers/announcements.controller.ts`, `services/announcements.service.ts`, `dto/announcement.dto.ts` (copier la forme de `src/marketing/` ou `src/working-hours/`). Option : `npx nest g module announcements` dans un conteneur `node:22-alpine`, puis ranger les fichiers.
3. Contrôleur : `@ApiTags('announcements')`, `@ApiBearerAuth('access-token')`, `@Controller('announcements')`, `@UseGuards(JwtAuthGuard, RolesGuard)`, `@Roles(...)`. Une route publique va dans une **autre classe** de contrôleur sans `@Roles`.
4. Module : `@Module({ controllers: [...], providers: [AnnouncementsService] })`. Pas besoin d'importer Prisma, Mail, Storage, Media ni Access (globaux). Ajouter `exports` si un autre module doit injecter le service.
5. Ajouter `AnnouncementsModule` dans `imports` de `src/app.module.ts`.
6. Mettre les règles pures dans `announcements.rules.ts` et les tester dans `announcements.rules.spec.ts`. Un test de rôles comme `src/dentist-profile/controllers/clinic-routes.roles.spec.ts` attrape une route oubliée.
7. Frontend : type (`src/lib/types/`), service API (`src/lib/api/`), hook (`src/lib/hooks/`), textes dans un `dict.*-domain.ts`.
8. Vérifier : `tsc`, jest, puis l'API démarre (`docker logs oralign-backend` sans erreur de dépendance « Nest can't resolve dependencies »).

### Je veux réserver une route à un rôle

1. Sur la classe du contrôleur : `@UseGuards(JwtAuthGuard, RolesGuard)` (sans `RolesGuard`, `@Roles` est ignoré).
2. Sur la classe ou la méthode : `@Roles(...ADMIN_ROLES)` (admin + super_admin), `@Roles(...PRODUCTION_ROLES)` (technicienne + admins) ou `@Roles(UserRole.dentist, UserRole.admin, UserRole.super_admin)`. Le `@Roles` de la méthode **remplace** celui de la classe.
3. Si la route touche une commande ou ce qui en dépend : dans le service, `this.access.assertCanRead(order, caller)` ou `where: { ...this.access.scope(caller) }` (`OrderAccessPolicy`, injectable partout). Une technicienne ne doit jamais recevoir de montant.
4. Test : rôle accepté, rôle refusé (`RolesGuard` renvoie faux → 403), objet d'un autre praticien (403 ou 404). Modèle : `src/dentist-profile/controllers/clinic-routes.roles.spec.ts`.
5. Vérifier dans Swagger avec deux jetons de rôles différents.

### Je veux ajouter une tâche planifiée

1. Créer un service `src/<module>/<nom>-sweep.service.ts` en copiant la forme de `src/orders/draft-reminders/draft-reminder-sweep.service.ts` :
   - constantes `BOOT_DELAY_MS` et `SWEEP_INTERVAL_MS` en haut du fichier ;
   - `onModuleInit()` : `if (env.nodeEnv === 'test') return;` puis `setTimeout` + `setInterval`, chacun avec `.unref?.()` ;
   - `onModuleDestroy()` : `clearTimeout` / `clearInterval` ;
   - `tick()` appelle `sweep()` dans un `.catch()` qui écrit l'erreur dans les logs (une tâche ne doit jamais planter le processus) ;
   - `sweep()` garde la promesse en cours dans `running` pour ne jamais lancer deux passages en même temps ;
   - `sweep(now = new Date())` accepte la date en paramètre : les tests l'appellent directement.
2. Traiter ce qui est **dû** (requête « tout ce qui aurait dû partir avant maintenant ») et marquer chaque ligne traitée : un passage raté ou doublé ne doit rien casser. Pour un envoi qui ne doit pas se perdre : une table outbox avec statut et nombre d'essais (modèle : `src/production/notifications/`).
3. Si un délai doit être réglable : variable dans `env.ts` (recette « variable d'environnement »).
4. Déclarer le service dans `providers` du module.
5. Test : appeler `sweep(new Date('…'))` avec un faux Prisma.
6. Vérifier : en local, lire les logs après le délai de démarrage.

### Je veux ajouter un e-mail

1. **Modèle** : une fonction `renderMonEmail(args, lang): { html, subject }` dans `src/mail/templates.ts`, ou dans un nouveau `src/mail/templates.<domaine>.ts` qui réutilise `shell`, `button`, `greeting`, `paragraph`, `escapeHtml` de `templates.account-activity.ts`. Textes `en` **et** `fr`. Toute valeur dynamique (nom, patient, code) passe par `escapeHtml`. Vocabulaire : « aligneurs transparents ».
2. **Envoi** : méthode `sendMonEmail(...)` dans `src/mail/mail.service.ts` qui appelle le modèle puis `this.send({ to, subject, html })` (renvoie `false` si le SMTP n'est pas configuré). Langue : `lang` passée par l'appelant ou `await this.resolveLang(to)`.
3. **Déclenchement** : depuis un écouteur d'événement (`notifications.listener.ts`) ou un service, **sans bloquer** l'action : `try/catch` + log, ou `void this.mail.sendMonEmail(...).catch(...)`. S'il ne doit jamais se perdre : outbox + tâche planifiée.
4. **Test** : un `templates.<domaine>.spec.ts` (sujet, présence des valeurs échappées, les deux langues), comme `src/mail/templates.draft-reminder.spec.ts`.
5. **Vérifier en local** : sans SMTP, chercher `[MAIL DISABLED] … Subject: …` dans `docker logs oralign-backend` ; avec un SMTP de test, regarder l'e-mail reçu (FR et EN). Voir aussi [7. Recettes](07-recettes.md), recette 6.

### Je veux ajouter une variable d'environnement

1. La déclarer dans `src/common/config/env.ts`, dans le bon groupe, avec `str()`, `int()`, `bool()` ou `url()` et une valeur par défaut sûre. Un secret : `requiredSecret('NOM')`. Ne pas lire `process.env` ailleurs.
2. L'utiliser via `env.monGroupe.maValeur`.
3. L'ajouter, **sans vraie valeur**, dans `oralign-backend/.env.example` (avec un commentaire), et dans `.env.docker.example` / `.env.production.example` à la racine si elle concerne Docker.
4. **Production** : l'ajouter dans le bloc `environment:` du service `backend` de `docker-compose.production.yml` (ou de `docker-compose.yml`), sinon elle n'arrive pas au conteneur. Valeur dans `.env.production` du serveur : pas d'espace ni de `$` (lu par bash dans `scripts/deploy.sh`).
5. Vérifier : redémarrer le backend ; une valeur invalide (`int` négatif, URL mal formée) fait échouer le démarrage avec `[config] NOM must be …` dans les logs.

### Je veux ajouter un champ renvoyé par une API

1. Trouver la méthode du service qui construit la réponse (contrôleur → service). Si elle utilise `select: { … }` ou `include`, y ajouter le champ ; si elle passe par un `*.mapper.ts` ou construit un objet à la main, l'ajouter là.
2. Si une classe de réponse Swagger existe (ex. `src/auth/dto/auth-response.dto.ts`), y ajouter la propriété avec `@ApiProperty()`.
3. **Fuite** : se demander quels rôles voient cette réponse. Un montant ne doit jamais aller à la technicienne (`src/production/production.leak-guard.spec.ts` vérifie les réponses production) ; un dentiste ne voit que ses données.
4. Mettre à jour le test du service ou du mapper.
5. Frontend : ajouter le champ au type dans `oralign-frontend/src/lib/types/*.ts`, puis l'afficher (voir [7. Recettes](07-recettes.md), recette 2, pour le chemin complet base → écran).
6. Vérifier dans Swagger ou l'onglet Réseau du navigateur.

## Demander à une IA

Coller ce chapitre, puis le ou les fichiers concernés.

```text
Contexte : backend NestJS 11 + Prisma 7 (PostgreSQL) du projet Oralign. Je colle le chapitre
« 4. Backend » du manuel, puis ces fichiers : <src/.../x.controller.ts>, <src/.../x.service.ts>,
<src/.../dto/x.dto.ts>, <extrait de prisma/schema.prisma pour le modèle concerné>.

Demande : <ce que je veux, ex. « ajouter GET /api/admin/... qui renvoie ... pour les admins »>.

Règles à respecter :
- toutes les routes sont sous /api ; JwtAuthGuard est global ; une route publique porte @Public() ;
  un contrôleur à rôles porte @UseGuards(JwtAuthGuard, RolesGuard) + @Roles(...ADMIN_ROLES ou autre) ;
- accès aux commandes via OrderAccessPolicy ; la technicienne ne voit jamais de montant ;
- DTO class-validator obligatoires (forbidNonWhitelisted) ; booléen d'URL ou multipart :
  @IsOptional() @Transform(rawBoolean) @IsBoolean() ;
- erreurs avec les classes de src/common/exceptions/app.exception.ts et un errorCode stable ;
- config seulement via src/common/config/env.ts ; un nouveau modèle Prisma = un getter dans PrismaService ;
- dans une transaction, utiliser tx, verrouiller la ligne parente avec SELECT ... FOR UPDATE si besoin ;
- un e-mail ou une notification ne doit jamais faire échouer l'action ;
- garder les fins de ligne du fichier (souvent CRLF), ne pas reformater le code non touché ;
- donne les fichiers modifiés en entier ou en diff, plus un test jest *.spec.ts.
```

```text
Le backend Oralign (NestJS) renvoie <code HTTP + JSON d'erreur> sur <méthode + route>,
appelé par <rôle>. Voici les logs : <docker logs --tail 200 oralign-backend>. Voici le chapitre
« 4. Backend » et les fichiers <contrôleur, service, DTO>. Explique la cause en suivant le chemin
de la requête (garde global, RolesGuard, ValidationPipe, service, Prisma), puis propose le plus
petit correctif et le test qui le prouve.
```

Plus de modèles de messages : [8. Travailler avec une IA](08-travailler-avec-une-ia.md).

## Pièges connus

- **`@Roles` sans `RolesGuard` ne protège rien.** `RolesGuard` n'est pas global. Toujours `@UseGuards(JwtAuthGuard, RolesGuard)` sur la classe.
- **Route `@Public()` dans un contrôleur à `@Roles` de classe** : `RolesGuard` ne trouve pas d'utilisateur et répond 403. Faire une classe de contrôleur publique à part (comme `PublicMarketingSettingsController`).
- **Booléens d'URL et de multipart** : `"false"` devient `true` sans `rawBoolean` (liste des champs encore touchés dans « Validation des entrées »).
- **Champ inconnu = 400** : `forbidNonWhitelisted` refuse tout champ non déclaré dans le DTO. Ajouter le champ côté backend **avant** de l'envoyer depuis le frontend.
- **Corps JSON limité à 1 Mo.** Un gros contenu passe par un envoi de fichier (multipart).
- **`@SkipThrottle()` sans argument ne sert à rien ici** : il ne coupe que le compteur nommé `default`, or les compteurs s'appellent `short`, `medium`, `long`. Les routes de téléchargement marquées ainsi restent limitées à 30 requêtes / 10 s par IP (constaté au test de charge du 2026-11-16 avec `@nestjs/throttler` 6.5 ; non corrigé au commit 53647c3 ; à revérifier après une mise à jour du paquet). Correctif : `@SkipThrottle({ short: true, medium: true, long: true })`.
- **Limites par IP, en mémoire** : un cabinet derrière une seule box partage un compteur ; un redémarrage remet tout à zéro. Plusieurs lancements d'un test d'intégration à la suite bloquent la connexion (10 / 15 min) : `docker restart oralign-backend`.
- **Nouveau modèle Prisma** : ajouter son getter dans `PrismaService`. **Nouveau `PrismaClient`** (script) avec transactions : envelopper l'adaptateur avec `withSerializedTransactions`.
- **`this.prisma` dans une transaction** : la requête sort de la transaction. Utiliser `tx`.
- **Variable d'environnement absente en production** : elle doit être listée dans un bloc `environment:` (voir Configuration). `PRODUCTION_ADMIN_DIGEST_MINUTES`, `CLICTOPAY_SESSION_TTL_MS`, `CLICTOPAY_RECONCILE_INTERVAL_MS` et `CORS_ORIGINS` n'y sont pas aujourd'hui : en production, le code prend leur valeur par défaut.
- **Variables qui ne font rien** : `JWT_EXPIRATION`, `JWT_REFRESH_EXPIRATION`, `LOG_LEVEL`. Changer la durée d'un jeton = changer le code (`auth.service.ts` et `auth.module.ts`).
- **`.env.example` donne pour `FRONTEND_URL` le port 5173** (ancien outil Vite) alors que le frontend tourne sur 3001 : les liens des e-mails locaux seraient faux. Le défaut du code (3001) est le bon.
- **`NODE_ENV` vaut `production` par défaut dans `docker-compose.yml`** : en local aussi, des secrets JWT courts ou « exemple » font refuser le démarrage, et les routes `/api/dev/*` de test des paiements n'existent pas.
- **`/api/health` répond « ok » même si la base est en panne.**
- **Dossier d'upload privé** : tout dossier hors `orders`, `payments`, `treatment-fee-proofs` est lisible par qui connaît l'URL.
- **E-mails et notifications en anglais/français seulement** : `Lang = 'en' | 'fr'`. L'arabe existe pour le devis PDF et le site public, pas pour les e-mails.
- **PDF arabe en carrés** : il manque une police arabe (image Docker sans `font-noto-arabic`, ou PC sans police) : voir PDF.
- **Trois anciens services PDF lancent chacun leur Chromium** (devis, facture, fiche de commande) : mémoire en plus. Les nouveaux documents passent par `PdfRendererService`.
- **`npm run lint` et `npm run format` réécrivent tout l'arbre** (dette de formatage ancienne) : le diff devient illisible. Lancer ESLint sur les fichiers touchés seulement ; la CI fait pareil (`scripts/ci/lint-changed.sh backend`).
- **Fins de ligne** : la plupart des fichiers du backend sont en CRLF dans la copie Windows. Garder celles du fichier.
- **`jest` n'existe pas dans le conteneur `oralign-backend`** (image de production sans dépendances de dev) : lancer les tests dans un conteneur `node:22-alpine` (section Tests).
- **Le CLI Prisma installé sur le PC Windows du propriétaire est bloqué par l'antivirus** : passer par un conteneur.
- **Une spec qui échoue bloque l'image Docker** : le `Dockerfile` lance `npx jest --ci --silent` pendant la construction.
- **Bus d'événements en mémoire** : un événement émis juste avant un arrêt est perdu. Ce qui doit arriver à coup sûr passe par une outbox.

## Tests

- **jest** (bibliothèque de tests) avec `ts-jest`. Config dans `oralign-backend/package.json` : `rootDir: src`, fichiers `*.spec.ts` placés **à côté** du code testé. 253 fichiers `.spec.ts` au commit 53647c3. Pas de base de données : Prisma est remplacé par de faux objets. jest met `NODE_ENV=test`, ce qui coupe la plupart des minuteurs.
- Tests du socle les plus utiles : `src/common/guards/*.spec.ts`, `src/auth/**/*.spec.ts`, `src/common/config/cors.spec.ts`, `src/common/exceptions/exception.filter.spec.ts`, `src/common/dto/query-transforms.spec.ts`, `src/common/http/private-uploads.spec.ts`, `src/common/access/order-access.policy.spec.ts`, `src/prisma/serialized-transactions.spec.ts`, `src/media/file-security.spec.ts`, `src/mail/*.spec.ts`, `src/notifications/**/*.spec.ts`, `src/dentist-profile/controllers/clinic-routes.roles.spec.ts`.
- `test/app.e2e-spec.ts` + `test/jest-e2e.json` : modèle NestJS d'origine, demande PostgreSQL et Redis, pas lancé en CI.

**Commandes** (PowerShell, depuis la racine du dépôt). Les dépendances Linux vont dans un volume Docker nommé, pour ne pas mélanger avec Windows. Commandes générales de l'outillage : [2. Installation et outils](02-installation-et-outils.md).

```powershell
# 1) Une fois, puis après chaque changement de package-lock.json ou de schema.prisma
docker run --rm -v "${PWD}/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine `
  sh -c "npm ci --legacy-peer-deps && DATABASE_URL=postgresql://u:p@localhost:5432/db npx prisma generate"

# 2) Toute la suite
docker run --rm -v "${PWD}/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine npx jest

# 3) Un seul fichier de test
docker run --rm -v "${PWD}/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine `
  npx jest src/marketing/marketing-providers.spec.ts

# 4) Un seul test, par une partie de son nom
docker run --rm -v "${PWD}/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine `
  npx jest marketing-providers -t "normalises their case"

# 5) TypeScript, puis ESLint sur les fichiers touchés seulement
docker run --rm -v "${PWD}/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine npx tsc --noEmit -p tsconfig.json
docker run --rm -v "${PWD}/oralign-backend:/app" -v oralign-be-nm:/app/node_modules -w /app node:22-alpine `
  npx eslint src/marketing/marketing-settings.service.ts
```

L'adresse de base dans la commande 1 est factice : `prisma generate` lit seulement le schéma. Sous Git Bash, préfixer les commandes par `MSYS_NO_PATHCONV=1` pour que `/app` ne soit pas transformé en chemin Windows.

Preuve complète, comme la construction de l'image : `docker build --target builder oralign-backend` (installe, génère Prisma, lance jest, compile).

**CI** (`.github/workflows/ci.yml`, job backend) : `prisma validate` + `generate`, toutes les migrations sur une base vide (`node scripts/migrate.mjs`), contrôle « schéma = migrations » (`prisma migrate diff --exit-code`), `tsc`, ESLint sur les fichiers changés, `jest --ci --coverage`, `npm run build`.

## Anciens documents

Les fichiers Markdown du dossier `oralign-backend/` datent de l'import initial du dépôt (2026-05-10) et n'ont pas suivi le projet. Ne pas s'y fier ; ce manuel les remplace.

| Document | État | Exemples vérifiés dans le code |
|---|---|---|
| `ARCHITECTURE.md` | Dépassé | Présente « Controller → Service → Repository » comme règle générale ; seuls `users`, `dentist-profile` et `working-hours` ont un dossier `repositories/`, les autres services utilisent Prisma directement. |
| `START_HERE.md` | Dépassé | « 24 endpoints », « 3 entités » (User, DentistProfile, WorkingHours) ; il y a aujourd'hui 47 modèles Prisma et une trentaine de modules. Cite Redis comme « étape suivante » : le cache Redis existe. |
| `API_DOCUMENTATION.md` | Dépassé | « Three roles: admin, dentist, designer » : il y en a cinq (`super_admin`, `technician` en plus). Conseille `npx prisma migrate dev` ; le conteneur applique `migrate deploy` via `scripts/migrate.mjs`. `FRONTEND_URL` sur le port 5173. |
| `QUICK_START.md` | Dépassé | Installation sur le PC (`npm install`, `prisma migrate dev`, `npm run start:dev`) ; le projet tourne dans Docker ([2. Installation](02-installation-et-outils.md)). Seule l'adresse Swagger `/docs` est encore juste. |
| `FILE_GUIDE.md` | Dépassé | Ne liste que `auth`, `users`, `dentist-profile`, `working-hours`. |
| `IMPLEMENTATION_SUMMARY.md` | Dépassé (quelques faits justes) | Encore juste : jetons 15 min / 7 jours, verrouillage après 5 essais pendant 15 min. Faux : « 6 endpoints » d'authentification (il y en a 8 : `resend-verification` et `change-password` en plus). |
| `USAGE_EXAMPLES.md` | Dépassé | Un dentiste y liste `GET /api/dentist-profile?page=…` et cherche par ville : ces routes sont aujourd'hui réservées aux admins (`@Roles(admin, super_admin)`) ; l'annuaire public est `GET /api/dentist-profile/public`. |
| `README.md` | Sans valeur | README par défaut de NestJS. |
| `CLICTOPAY.md` | Plus récent (2026-09-21), encore utile | Noms de variables cohérents avec `env.ts` ; ne cite pas `CLICTOPAY_SESSION_TTL_MS` ni `CLICTOPAY_RECONCILE_INTERVAL_MS` (à vérifier pour le reste). |

Documents de la racine encore cités par le code : `DELETION-POLICY.md` (règles de suppression), `SECURITY-AUDIT.md` (les codes « audit M-6 », « L-1 »… des commentaires), `DEPLOYMENT.md`.
