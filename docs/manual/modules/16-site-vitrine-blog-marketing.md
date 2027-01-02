# 16. Site vitrine, blog, SEO et marketing

> **B tounsi :** Hedha el site el public elli ychoufou el nes lkol (patients w tbeba) : el page d'accueil, el blog, l'annuaire mta3 el tbeba w les pages légales, b 3 lou8at (français, anglais, 3arbi).
> Fih zeda el SEO bech Google yla9ana, w les pixels mta3 el pub (Google, Meta, TikTok…).
> El admin yekteb articles w y7ot les ID mta3 el pub men el dashboard, bla ma ybadel el code.

## En bref

- Le **site vitrine** (en anglais *showcase*) est la partie publique de `oralign-frontend`. Il présente les aligneurs transparents ORALIGN® aux patients et aux praticiens. Aucun prix n'y est publié.
- Trois langues, chacune avec ses propres adresses : le français à la racine (`/`, `/prix`…), l'anglais sous `/en`, l'arabe sous `/ar` (écrit de droite à gauche, on dit **RTL**).
- Les visiteurs sont anonymes (rôle `PUBLIC` dans les captures). Les outils de contenu sont réservés aux rôles `admin` et `super_admin` (la constante `ADMIN_ROLES` du backend) : le blog, les balises marketing, les données légales de la société, les témoignages. Les rôles `dentist`, `designer` et `technician` n'y ont pas accès ; les dentistes approuvés apparaissent dans l'annuaire public.
- Le **SEO** (référencement dans Google) est piloté par un **registre** écrit dans le code : un fichier qui donne, pour chaque page et chaque langue, l'adresse, le titre, la description et les mots-clés.
- Objets principaux : le registre SEO (`routes.ts`), les articles `Blog` et leurs images `BlogImage`, la ligne unique `MarketingSettings` (balises), les données légales de `CompanyBillingSettings` (lues seulement), et `DentistProfile` pour l'annuaire (lu seulement).
- À côté : la page `/qr` ouverte par les QR codes imprimés sur les kits, les films de l'accueil, les pages d'erreur, les polices et les animations du site.

## Les écrans

| Écran | URL | Rôle | Ce qu'on y fait |
|---|---|---|---|
| Accueil | `/`, `/en`, `/ar` | PUBLIC | Film plein écran, définition d'un aligneur (`#aligneur`), cinq cas en détail (`#avant-apres`), aligneurs ou bagues : la photo et le tableau (`#aligneurs-ou-bagues`), puis ce que les bagues imposent (`#avec-des-bagues`), puis ce qui change avec ORALIGN (`#avec-oralign`), série et simulation 3D (`#principe`), étapes (`#how-it-works`), trois repères et film guide (`#porter`), six autres cas (`#autres-cas`), témoignages acceptés (`#temoignages`), quatre questions, villes du réseau (chiffres lus dans l'annuaire). `/cas`, l'ancienne page avant/après, y renvoie en 308 |
| Trouver un praticien | `/trouver-un-praticien` (`/en/find-a-practitioner`, `/ar/find-a-practitioner`) | PUBLIC | Liste ou carte des cabinets, fiche, demande de rendez-vous |
| Fiche d'un cabinet | `/trouver-un-praticien/<cabinet>-<ville>-<uuid>` (+ `/en`, `/ar`) | PUBLIC | Adresse, horaires, rendez-vous |
| Page d'une ville | `/trouver-un-praticien/ville/<ville>` (+ `/en`, `/ar`) | PUBLIC | Cabinets d'une ville |
| Guide | `/guide` | PUBLIC | Port, entretien, FAQ |
| Communauté | `/communaute` | PUBLIC | Formulaire « partager mon expérience » en premier, puis les témoignages. On y arrive par le bouton « Ajouter mon témoignage » de l'accueil |
| Espace praticiens (B2B) | `/praticiens` (`/en/for-dentists`) | PUBLIC | Offre pour les dentistes : même film que l'accueil, suivi à mi-traitement (`#monitoring`), 15 raisons (`#raisons`, chacune mène à sa partie), planification, fabrication, études publiées avec leurs limites (`#etudes`, `#references`), livraison, cabinet, carte des patients, étapes |
| Prix, comparatif, ados | `/prix`, `/oralign-ou-invisalign`, `/aligneurs-adolescents` | PUBLIC | Pages d'intention de recherche (clés `pricing`, `comparison`, `teens`) |
| Qui sommes-nous, contact | `/qui-sommes-nous`, `/contact` (+ `/en/about-us`, `/en/contact`, pas d'arabe) | PUBLIC | Texte légal + coordonnées |
| Blog | `/blog`, `/blog/<slug>` | PUBLIC | Articles, onglets Tous / Patients / Praticiens |
| Pages légales | `/mentions-legales`, `/politique-confidentialite`, `/conditions-utilisation`, `/conditions-vente`, `/reclamations-remboursements` | PUBLIC | Textes exigés par le prestataire de paiement |
| Boutique | `/shop` | PUBLIC | Page d'attente, `noindex` |
| Accueil QR | `/qr` (`/qr2` et `/QR` y mènent en 307) | PUBLIC | Film guide, contact officiel, annuaire, espace praticien |
| Fichiers pour les robots | `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/og.png` | PUBLIC | Générés par le code |
| Pages d'erreur | `/401`, `/403`, toute page inconnue (404), erreur serveur | PUBLIC | Écran d'erreur commun |
| Blog (gestion) | `/dashboard/blog` | ADMIN | Écrire, publier, archiver les articles |
| Paramètres → Marketing | `/account/marketing` | ADMIN | IDs des balises, bannière cookies |
| Paramètres → Configuration | `/account/billing-settings` | ADMIN | Données de la société (raison sociale, téléphone, e-mail, hébergeur…) lues par les pages légales, `/qr` et le JSON-LD. Détail : [Factures et paiements](13-factures-paiements.md) |
| Témoignages | `/dashboard/community` | ADMIN | Accepter ou refuser les témoignages envoyés |
| Gestion des médias (slider) | `/dashboard/media` | ADMIN | Slider du tableau de bord, voir [Comptes, patients, utilisateurs](15-comptes-patients-utilisateurs.md) |

<img src="../images/p-accueil-phone.jpg" alt="L'accueil du site vitrine sur téléphone." width="300">

*L'accueil du site vitrine sur téléphone.*
<img src="../images/p-accueil-desktop.jpg" alt="L'accueil du site vitrine sur ordinateur." width="820">

*L'accueil du site vitrine sur ordinateur.*

<img src="../images/p-avant-apres-phone.jpg" alt="La section « Avant / après » de l'accueil sur téléphone." width="300">

*La section « Avant / après » de l'accueil sur téléphone : la photo reste à l'écran et le défilement passe de « avant » à « après », puis à la vue suivante, puis au patient suivant.*

## Où est le code

Chemins depuis la racine du dépôt.

**Backend**

| Fichier/dossier | Rôle |
|---|---|
| `oralign-backend/src/blog/controllers/public-blog.controller.ts` | Routes publiques `/blog/*` (articles publiés seulement) |
| `oralign-backend/src/blog/controllers/blog.controller.ts` | Routes admin `/admin/blog/*` et envoi d'images (multer, 25 Mo max, dossier `uploads/blog/`) |
| `oralign-backend/src/blog/services/blog.service.ts` | Slug unique, nettoyage des blocs (`sanitizeBlock`), publication, URLs d'images réécrites, compteur de vues |
| `oralign-backend/src/blog/dto/blog.dto.ts` | Types des 8 blocs, limites (`BLOG_MAX_BLOCKS = 200`, `BLOG_MAX_GALLERY_IMAGES = 24`) |
| `oralign-backend/src/media/media-processing.service.ts` | Travail `blog-image` : variantes WebP `thumb`/`md`/`lg` + AVIF |
| `oralign-backend/src/media/media.constants.ts` | Tailles des variantes (300 / 800 / 1600 px), formats acceptés |
| `oralign-backend/src/media/media-reconciliation.service.ts` | Au démarrage, relance les images restées en attente |
| `oralign-backend/src/main.ts` | Sert `/uploads` en fichiers statiques (sauf `uploads/orders`, privé) |
| `oralign-backend/src/marketing/marketing-providers.ts` | Liste des fournisseurs de balises et motif de chaque ID |
| `oralign-backend/src/marketing/marketing-settings.service.ts` (+ `.controller.ts`, `.dto.ts`) | Ligne unique des réglages, routes admin et publique |
| `oralign-backend/src/quotations/controllers/company-billing-settings.controller.ts` | `PublicLegalInfoController` : `GET /company-billing-settings/legal-info` sans connexion |
| `oralign-backend/src/quotations/services/company-billing-settings.service.ts` | `getLegalInfo()` et les valeurs de secours `DEFAULT_LEGAL_COMPANY` |
| `oralign-backend/src/dentist-profile/controllers/dentist-profile.controller.ts` | Annuaire public `GET /dentist-profile/public` et `/public/:id` |
| `oralign-backend/src/users/activity/doctor-ordering.policy.ts` | `PUBLIC_PRACTITIONER_PROFILE_WHERE` : qui apparaît dans l'annuaire |
| `oralign-backend/src/appointments/appointments.controller.ts` | Créneaux et demande de rendez-vous publics |
| `oralign-backend/src/community/controllers/*.ts` | Témoignages : envoi public, modération admin |
| `oralign-backend/src/common/decorators/public-read-throttle.decorator.ts` | Limite des lectures publiques (150 / 10 s, 600 / min, 6 000 / h) |

**Frontend** (`oralign-frontend/…`)

| Fichier/dossier | Rôle |
|---|---|
| `src/app/layout.tsx` | `<html lang="fr" dir="ltr">`, modèle de titre, monte `MarketingTagsLoader` |
| `src/app/(showcase)/layout.tsx` et `(showcase)/<dossier>/page.tsx` | Arbre français, une page par dossier |
| `src/app/[lang]/layout.tsx`, `[lang]/page.tsx`, `[lang]/[slug]/page.tsx` (+ `[practitioner]`, `ville/[city]`) | Arbres `/en` et `/ar` |
| `src/app/(showcase)/_lib/seo/routes.ts` | **Registre SEO** : clés, slugs, langues, titres, descriptions |
| `src/app/(showcase)/_lib/seo/meta.ts` | `SITE_URL`, `BRAND`, `SOCIAL_PROFILES`, `OG_IMAGE`, `marketingMetadata()` |
| `src/app/(showcase)/_lib/seo/page-bodies.tsx` | Ce que chaque page affiche (`MarketingPageBody`) |
| `src/app/(showcase)/_lib/seo/jsonld.tsx` | Données structurées (Organization, FAQ, fil d'Ariane…) |
| `src/app/sitemap.ts`, `src/app/robots.ts`, `src/app/llms.txt/route.ts`, `src/app/og.png/route.tsx` | Fichiers pour les robots et carte de partage |
| `src/app/(showcase)/_lib/i18n/` (`dict.ts`, `lang-context.tsx`, `use-lang.ts`) | Traductions FR/EN/AR **propres au site vitrine** |
| `src/app/(showcase)/_components/showcase-chrome.tsx` | Coquille commune : polices, en-tête, pied de page, `lang`/`dir`, JSON-LD de l'entreprise |
| `src/app/(showcase)/_lib/nav.ts`, `_components/header.tsx`, `mobile-nav.tsx`, `lang-menu.tsx`, `footer.tsx` | Menu (4 entrées : Découvrir, Résultats, Prix, Guide), langues dans l'en-tête, pied de page. Les deux vont d'un bord à l'autre de l'écran. Une nouvelle page se range sous une des 4 entrées |
| `src/app/(showcase)/_components/shared/sc-button.tsx` | **Le seul bouton de la vitrine** : 48 px de haut, texte 16 px, deux styles (`sun` = action principale, `line` = seconde action). On ne change jamais sa taille là où on l'utilise |
| `src/app/(showcase)/_lib/page-faq.ts`, `_components/shared/page-questions.tsx` | Questions visibles de `/prix`, du comparatif et de la page ados (le même texte sert au JSON-LD `FAQPage`), et « À lire aussi » (3 pages + 3 derniers articles patients) |
| `src/app/(showcase)/_components/patient/**` | Sections des pages (nom historique : c'est un dossier de composants, pas une URL) |
| `src/app/(showcase)/showcase.css` | Couleurs `--sc-*`, animations, taille du texte arabe |
| `src/app/(showcase)/_components/shared/reveal.tsx` (+ `reveal-observer.ts`, `split-words.tsx`) | Animations au défilement |
| `src/app/(showcase)/_components/practitioner-finder.tsx`, `_components/finder/*`, `_lib/practitioners.ts`, `_lib/practitioner-url.ts` | Annuaire, carte, fiche, adresses des cabinets et des villes |
| `src/app/(showcase)/blog/**` | Blog public (liste, article, rendu des blocs) |
| `src/app/dashboard/blog/blog-content.tsx`, `src/components/blog/*` | Gestion du blog (liste, éditeur, constructeur de blocs) |
| `src/lib/api/blog.service.ts`, `src/lib/hooks/use-blog.ts`, `src/lib/i18n/dict.blog-domain.ts` | Appels API, hooks et textes de l'admin blog |
| `src/lib/marketing/` (`providers.ts`, `consent.ts`, `load-tags.ts`, `events.ts`) | Fournisseurs, consentement, scripts des balises, événements (clics d'intention) |
| `src/app/(showcase)/_components/shared/sticky-cta.tsx` | Barre d'action en bas du téléphone et de la tablette. Elle se cache quand un bloc `data-cta-rest` ou le pied de page est à l'écran |
| `src/components/marketing/` | Chargeur, bannière cookies, formulaire admin |
| `src/app/account/marketing/page.tsx`, `src/components/account/account-nav-tabs.tsx`, `src/lib/i18n/dict.settings-desk-domain.ts` | Onglets Configuration / Marketing |
| `src/lib/legal/legal-content.ts`, `src/app/(showcase)/_lib/legal-info.ts`, `_components/legal/legal-doc-view.tsx` | Textes légaux + données de la société |
| `src/app/(qr)/**`, `src/app/(showcase)/_components/qr/*`, `_lib/contact-card.ts` | Page `/qr`, fichier vCard |
| `src/app/(showcase)/_components/patient/decouvrir/` (`hero-film*.ts(x)`, `wear-guide*.ts(x)`) | Films de l'accueil et leurs manifestes |
| `scripts/hero-film/`, `scripts/wear-guide/` | Chaînes d'encodage des films (ffmpeg) |
| `src/components/error-pages/error-screen.tsx`, `src/lib/error-pages/copy.ts` | Écran d'erreur partagé (FR/EN/AR) |
| `src/fonts/` | Polices hébergées dans le dépôt |
| `next.config.ts`, `src/proxy.ts` | Redirections, cache de `public/`, réécriture `/uploads`, `/QR` |

**Hors application** : `deploy/nginx/oralign.com.tn.conf` et `deploy/nginx/errors/{50x,4xx}.html` (pages d'erreur de nginx), `scripts/apply-nginx.sh` (les installe), `docs/seo-keyword-map.md` (quel mot-clé vise quelle page), `deploy/dns/oralign.com.tn.md` (DNS et Search Console).

## Les données

Voir aussi [Base de données](../03-base-de-donnees.md).

**`Blog`** (un article)

| Champ | Sens |
|---|---|
| `title`, `excerpt`, `coverImageAlt`, `seoTitle`, `seoDescription` | JSON `{ en, fr }` : un texte par langue. **Pas d'arabe** dans le blog. |
| `seoKeywords` | JSON `{ en: string[], fr: string[] }` |
| `content` | JSON `{ en: BlogBlock[], fr: BlogBlock[] }` : la liste des blocs, jamais du HTML |
| `slug` | Adresse `/blog/<slug>`, unique. Calculé depuis le titre français si vide ; doublon → `-2`, `-3`… |
| `audience` | Enum `BlogAudience` : `patient` ou `practitioner` (défaut `practitioner`). Sert aux onglets du blog public. |
| `status` | Enum `BlogStatus` : `draft`, `published`, `archived` |
| `publishedAt` | Fixé à la première publication, jamais changé ensuite (ordre stable) |
| `deletedAt` | Rempli = article dans la corbeille |
| `coverImageId` | Image de couverture (`BlogImage`), `SetNull` si l'image disparaît |
| `category`, `authorId`, `authorName`, `views`, `readingTime` | Catégorie libre, auteur (nom figé à la création), vues, temps de lecture par langue |

**`BlogImage`** (bibliothèque d'images du blog) : `url` toujours relative (`/uploads/blog/<uuid>.<ext>`), `alt`, `width`/`height`, `processingStatus` (enum `MediaProcessingStatus` : `pending` → `processing` → `completed` ou `failed`), `variants` (JSON des tailles `thumb`, `md`, `lg`, `avif`), `deletedAt`. La couverture, les images et les galeries d'un article sont toutes des lignes `BlogImage`.

Exemple de `content` (forme seulement) :

```json
{
  "fr": [
    { "id": "b1", "type": "heading", "level": 2, "content": "Bien entretenir ses aligneurs" },
    { "id": "b2", "type": "paragraph", "content": "Texte simple. Les retours à la ligne sont gardés." },
    { "id": "b3", "type": "image", "imageId": "<id BlogImage>", "url": "/uploads/blog/<uuid>.jpg", "alt": "…" },
    { "id": "b4", "type": "cta", "label": "Trouver un praticien", "url": "/trouver-un-praticien" }
  ],
  "en": []
}
```

Les 8 types : `heading` (niveau 2 ou 3), `paragraph`, `image`, `gallery`, `video` (YouTube ou Vimeo seulement), `quote`, `cta` (bouton, lien `/…` ou `https://…`), `divider`.

**`MarketingSettings`** (une seule ligne, migration `20261215000000_marketing_settings`)

| Champ | Sens |
|---|---|
| `integrations` | JSON `{ <fournisseur>: { id, enabled } }`, par exemple `{ "googleAnalytics": { "id": "G-…", "enabled": true } }` |
| `consentRequired` | `true` par défaut : rien ne se charge avant « Accepter » sur la bannière |
| `updatedById` | Dernier admin qui a enregistré |

Pas de ligne en base = rien de configuré, consentement demandé.

**Lus par le site, gérés ailleurs** :
- `CompanyBillingSettings` (ligne unique) : `companyName`, `tradeName`, `legalForm`, `registreDeCommerce`, `taxRegistrationNumber`, adresse, `phone`, `email`, `hostingProvider`, `hostingProviderUrl`, `websiteDomain`… exposés par `/legal-info`.
- `DentistProfile.isListedPublicly` (**`true` par défaut**) : un cabinet apparaît dans l'annuaire si ce champ est vrai, le profil non supprimé, et le compte approuvé, actif, non supprimé et non marqué inactif (`PUBLIC_PRACTITIONER_USER_WHERE`). L'admin le coupe dans la fiche de l'utilisateur (`src/components/users/public-listing-switch.tsx`).
- `CommunitySubmission` (+ `CommunitySubmissionMedia`) : témoignages envoyés depuis `/communaute`, statut `pending` / `approved` / `rejected` ; seuls les `approved` sont affichés.

**Pas en base** : le registre SEO et tous les textes des pages sont dans le code. Côté navigateur : la langue choisie (`localStorage` clé `oralign.showcase.lang`) et le choix cookies (`oralign.cookie-consent`, gardé 6 mois).

## Comment ça marche

### 1. Une page, trois langues

```mermaid
flowchart TD
  A["URL demandée"] --> B{"Préfixe ?"}
  B -- "aucun : /, /guide, /prix…" --> C["(showcase)/dossier/page.tsx, langue fr"]
  B -- "/en ou /ar" --> D["[lang]/page.tsx ou [lang]/[slug]/page.tsx, slug → clé"]
  C --> E["marketingMetadata(clé, langue) : titre, canonical, hreflang, OG"]
  D --> E
  C --> F["MarketingPageBody(clé, langue) : JSON-LD + sections"]
  D --> F
  F --> G["Sections client : texte = xxxCopy[langue]"]
```

1. Chaque page est identifiée par une **clé** (`home`, `finder`, `guide`, `community`, `practitioners`, `pricing`, `comparison`, `teens`, `about`, `contact`) dans `routes.ts`.
2. La version française vit dans un dossier de `(showcase)/` (le nom entre parenthèses est un « groupe de routes » de Next : il n'apparaît pas dans l'URL). Elle appelle `marketingMetadata(clé, "fr")` et `<MarketingPageBody page=clé lang="fr" />`.
3. Les versions `/en/<slug>` et `/ar/<slug>` ne demandent **aucun fichier** : `[lang]/[slug]/page.tsx` retrouve la clé par `SLUG_TO_KEY` et monte le même corps. Elles sont fabriquées au build (`dynamicParams = false`) : un slug inconnu donne 404. L'accueil est servi à `/en` et `/ar` eux-mêmes.
4. `PAGE_LANGS` dit dans quelles langues une page existe vraiment. `about` et `contact` n'ont pas d'arabe : leur texte vient de la prose légale, non traduite (l'arabe retomberait sur le français).
5. Les sections sont des composants client (`"use client"`) qui lisent la langue avec `useShowcaseLang()` et leur texte dans un objet `xxxCopy: Record<Lang, …>` en haut du fichier.

**La langue** (`_lib/i18n/lang-context.tsx`) :
- Sur `/en` et `/ar`, la langue est **forcée par l'URL** (`forcedLang`). L'enveloppe `<div data-theme="showcase">` porte `lang="ar" dir="rtl"` dès le HTML du serveur.
- Sur l'arbre français, le serveur rend en français ; après le chargement, la langue enregistrée par le visiteur s'applique sur place.
- Le sélecteur de langue **navigue** vers la page sœur (`localizedPathFor`) quand elle existe ; sinon (blog, pages légales) il traduit sur place.
- `<html lang="fr" dir="ltr">` est figé dans `src/app/layout.tsx` ; un effet client le corrige après chargement. Pour l'arabe, `showcase.css` grossit le texte (`html:has([data-theme="showcase"][dir="rtl"])`, 17,2 px) dès le premier affichage.
- Ce dictionnaire vitrine (`(showcase)/_lib/i18n/dict.ts`, FR/EN/AR) est **séparé** de celui de l'application (`src/lib/i18n/dict*.ts`, FR/EN seulement, lu par `useT`).

### 2. Le SEO

- **Titre et description** : `marketingMetadata()` met `title: { absolute: … }`. Les titres du registre contiennent déjà la marque (« … | ORALIGN® »).
- **Canonical** : chaque page pointe vers sa propre adresse. **hreflang** : le même groupe `fr-TN`, `fr`, `en`, `ar-TN`, `ar`, `x-default` (= la page française) est déclaré sur chaque version, et aussi dans le sitemap. Le domaine vient toujours de `SITE_URL` (variable `NEXT_PUBLIC_APP_URL`) ; en local il vaut `http://localhost:3001`, c'est normal.
- **`Content-Language`** : `next.config.ts` l'envoie sur `/en/…` et `/ar/…`, car `<html lang>` est fixé à `fr` dans le HTML du serveur (une seule racine pour l'application et la vitrine). Google lit le texte et `hreflang`, pas cet en-tête ; Bing le lit.
- **`sitemap.ts`** : pages du registre dans leurs langues (priorité `PAGE_RANK`), pages légales, blog (avec `publishedAt` et l'image de couverture), fiches de cabinets, pages de villes indexables. Pas de date de modification inventée.
- **`robots.ts`** : tout est permis sauf `/api/`, `/dashboard/`, `/account/`, `/onboarding/`, `/payment/`, `/created_for_you/`. Les robots d'IA sont autorisés exprès. `/_next/` n'est **pas** bloqué (sinon Google voit les pages sans CSS ni images).
- **`/llms.txt`** : résumé texte pour les moteurs de réponse IA, construit depuis les mêmes registres (rafraîchi toutes les heures).
- **JSON-LD** (données structurées lues par Google, dans une balise `<script type="application/ld+json">` rendue par le serveur) : `MedicalOrganization` + `WebSite` sur toutes les pages (via `ShowcaseChrome`), fil d'Ariane partout, `MedicalProcedure` sur l'accueil, `FAQPage` sur l'accueil et sur le guide (elle recopie les questions visibles, `patient-home-copy.ts` et `guide-copy.ts`), `Service` sur `/praticiens`, `ItemList` + `Dentist` pour l'annuaire, `BlogPosting` sur les articles.
- **Carte de partage** : toutes les pages citent `/og.png` (`app/og.png/route.tsx`, rendue une fois au build, cache d'un jour). Les pages hors vitrine (connexion…) utilisent `app/opengraph-image.tsx`.
- **Search Console** : la variable `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` ajoute la balise de vérification ; il y a aussi des fichiers `public/google*.html`.
- **Modèle de titre** : la racine déclare `template: "%s | ORALIGN®"`, mais les layouts `(showcase)` et `[lang]` posent un titre texte simple, ce qui coupe ce modèle pour leurs pages (vérifié : `/mentions-legales` sert exactement « Mentions légales | ORALIGN® »). Conclusion : **un titre est affiché tel qu'il est écrit**, marque comprise.

### 3. L'annuaire des praticiens

- Le serveur lit l'annuaire (`_lib/practitioners.ts` → `GET /dentist-profile/public?limit=100`, cache 1 h) pour que les cabinets soient dans le HTML. Le navigateur relit ensuite (`_lib/finder.ts`) pour la recherche et la position.
- Sur téléphone : **une seule vue à la fois**, liste ou carte (Leaflet). Toucher une épingle montre une carte en bas ; son bouton ouvre la fiche en feuille du bas, avec « Appeler », « Itinéraire » et la demande de rendez-vous. Le bouton Retour du téléphone ferme la feuille.
- Fiche d'un cabinet : `/trouver-un-praticien/<mots>-<uuid>` ; l'UUID final suffit (`idFromSlug`), un ancien slug redirige en 308.
- Pages de ville : une ville avec moins de 2 cabinets (`CITY_INDEX_MIN_PRACTITIONERS = 2`) est servie mais `noindex` et absente du sitemap. Ces pages lisent l'annuaire en mode strict : si l'API est en panne, erreur plutôt qu'une fausse 404 mise en cache.
- Photos : `/uploads/*` est réécrit vers l'API par `next.config.ts`, pour que `next/image` puisse réduire les photos.

<img src="../images/p-praticiens-phone.jpg" alt="L'annuaire « Trouver un praticien » sur téléphone." width="300">

*L'annuaire « Trouver un praticien » sur téléphone.*

### 4. Le blog

```mermaid
stateDiagram-v2
  [*] --> draft : Créer
  draft --> published : Publier
  published --> draft : Dépublier
  draft --> archived : Archiver
  published --> archived : Archiver
  archived --> published : Publier
```

1. L'admin ouvre `/dashboard/blog`, clique « Nouvel article ». L'éditeur (`components/blog/blog-editor-dialog.tsx`) demande le public (Patients / Praticiens), la catégorie, le slug, le statut, la couverture, puis par langue (onglets EN / FR) le titre, le résumé, le texte alternatif, les blocs et les champs SEO.
2. Une image envoyée (`POST /admin/blog/images`) crée tout de suite une ligne `BlogImage` en `pending`. Le travail `blog-image` du pipeline média fabrique les variantes après la réponse. En attendant, l'original est servi.
3. Le backend nettoie chaque bloc (`sanitizeBlock`) : type inconnu ou champ vide = bloc retiré.
4. Seul `published` sans `deletedAt` est visible en public. `publishedAt` est fixé une seule fois.
5. Corbeille : « Supprimer » remplit `deletedAt` (quel que soit le statut). « Restaurer » le vide. « Supprimer définitivement » n'est possible que depuis la corbeille et garde les images (elles peuvent servir ailleurs).
6. Côté public : `/blog` et `/blog/<slug>` sont des composants serveur rafraîchis toutes les **60 s**. La liste charge tous les articles, puis les onglets Tous / Patients / Praticiens filtrent dans le navigateur. Les métadonnées et le JSON-LD sont en français (l'anglais sert si le français est vide). Un visiteur arabe lit la version française.
7. Références : dans un paragraphe, `[1]` est un renvoi et un paragraphe fait seulement de lignes `[1] Auteurs. Titre. Revue. https://…` est la liste des sources (`blog/_lib/references.ts`). Le renvoi devient un lien vers la source, le DOI un lien cliquable.
8. Articles de départ : `prisma/seeds/blog-articles.ts` (texte et sources) et `prisma/seeds/blog.seed.ts` (création). Six articles patients, FR + EN, créés en **brouillon** : Dr Amine relit, puis l'admin publie. Le seed ne modifie jamais un article qui existe déjà. Sur un serveur, lancer seulement `node dist/prisma/seeds/blog.seed.js` (`run-seeds` touche aussi les packs).

<img src="../images/p-blog-desktop.jpg" alt="La liste des articles du blog." width="820">

*La liste des articles du blog.*

### 5. Balises marketing et cookies

```mermaid
sequenceDiagram
  participant V as Visiteur
  participant L as MarketingTagsLoader
  participant API as Backend
  V->>L: ouvre une page
  alt page hors vitrine (app, /qr, erreurs)
    L-->>V: rien, ni bannière ni balise
  else page vitrine
    L->>API: GET /marketing-settings/public
    API-->>L: tags actifs + consentRequired
    opt consentement requis et pas encore de choix
      L-->>V: bannière cookies
      V->>L: Accepter
    end
    L->>V: injectTags : scripts des fournisseurs dans le head
  end
```

- Le chargeur est monté une fois dans `src/app/layout.tsx`, mais il ne fait rien hors du site vitrine : `isTrackedPath()` compare le premier segment de l'URL à la liste blanche `SHOWCASE_SEGMENTS` (`src/lib/marketing/providers.ts`). Raison : un pixel envoie l'URL complète au fournisseur, et les URLs de l'application peuvent contenir un jeton, un e-mail ou le plan d'un patient.
- 14 fournisseurs, configurés **par ID seulement** : Google Tag Manager, Google Analytics 4, Google Ads, Meta Pixel, TikTok, Snapchat, Pinterest, X, LinkedIn, OpenAI (ChatGPT), Microsoft Ads, Microsoft Clarity, Hotjar, Cloudflare. Le site construit lui-même le script officiel autour de l'ID (`load-tags.ts`).
- En plus des pages vues, cinq événements partent, par leur nom seulement (aucune donnée personnelle) : `find_practitioner`, `signup_click`, `whatsapp_click`, `call_click` (clics sur un lien, reconnus par son adresse dans `events.ts`) et `booking_sent` (demande de rendez-vous acceptée). Dans Google Tag Manager ils s'appellent `oralign.<nom>`. Envoi : `trackEvent()` dans `load-tags.ts`.
- L'ID est vérifié par motif (expression régulière) trois fois : dans le formulaire, par le backend à l'écriture et à la lecture, puis par `safeTags()` juste avant d'entrer dans un `<script>`.
- Le choix « Accepter » / « Tout refuser » est gardé 6 mois. Le lien « Cookies » du pied de page rouvre la bannière. Refuser après avoir accepté recharge la page. Aller d'une page vitrine vers l'application quand des balises sont chargées se fait par un chargement complet de page.
- La bannière prend sa langue dans l'URL (`/en`, `/ar`, sinon français).

### 6. Pages légales et contact

- Les textes sont dans `src/lib/legal/legal-content.ts` (FR et EN ; l'arabe retombe sur le français). Les données de la société (nom, forme juridique, RC, adresse, téléphone, e-mail, hébergeur…) n'y sont **jamais** écrites : elles viennent de `GET /company-billing-settings/legal-info` (via `getLegalCompany()`, cache 5 min, échec doux = champs « à compléter »).
- Le même texte sert aussi l'aide du tableau de bord (`/dashboard/help`).
- Pages légales et blog ont une seule adresse (pas de `/en`, pas de hreflang).

### 7. La page `/qr`

- Les QR codes imprimés sur les kits pointent vers `/qr` (et `/qr2` pour un second tirage). `/qr2` redirige vers `/qr` dans `next.config.ts` ; `/QR` et `/Qr` sont ramenés vers `/qr` dans `src/proxy.ts`. Toutes ces redirections sont **307** (temporaires), car un code imprimé vit plus longtemps qu'une page.
- Groupe `src/app/(qr)/` avec `<ShowcaseChrome bare>` : polices, langue, pied de page, mais pas d'en-tête.
- Quatre actions : le film guide (`#guide`, plein écran), le contact (`#contact`, feuille du bas avec le fichier `/qr/contact.vcf`), l'annuaire, l'espace praticien. Les panneaux vivent dans le `#` de l'URL : le bouton Retour les ferme.
- La page est rendue à chaque visite (`await connection()`), jamais au build : le build sur le VPS n'atteint pas l'API et figerait une carte sans téléphone. Elle est `noindex` mais **pas** bloquée dans `robots.txt` (Google doit pouvoir lire le `noindex`). Aucune balise marketing.

<img src="../images/p-qr-phone.jpg" alt="La page /qr ouverte depuis le QR code imprimé." width="300">

*La page /qr ouverte depuis le QR code imprimé.*

### 8. Les films et les fichiers de `public/`

- **Film d'accueil** (`hero-film.tsx` + `hero-film-manifest.ts`) : 4 découpes (`tall` 608×1080 pour téléphone, `portrait`, `square`, `wide` 1920×1080), chacune en AV1 et H.264, plus une affiche WebP. Le lecteur choisit la découpe selon la forme de l'écran et le codec que l'appareil décode en matériel.
- **« Comment porter vos aligneurs »** (`wear-aligners-video-section.tsx`, `wear-guide.tsx`, `wear-guide-copy.ts`, `wear-guide-manifest.ts`) : film 16:9 sur ordinateur, 9:16 sur téléphone, sans son, sous-titres français incrustés, et la liste des 10 étapes synchronisée (temps dans `TIMELINE` de `wear-guide.tsx`). Les étapes reprennent le film mot pour mot. La page `/qr` réutilise ce lecteur.
- **Cache d'un an** : `next.config.ts` sert les images, polices et `.mp4` de `public/` avec `Cache-Control: public, max-age=31536000, immutable`. Un fichier dont le contenu change **doit changer de nom** : les scripts ajoutent les 8 premiers caractères du `sha256` au nom (`oralign-film-wide.av1.3d4ddd75.mp4`).

> **B tounsi :** Ay fichier fi `public/` (taswira wala video), el navigateur ykhabih 3am kamel. Ken tbadel el contenu w t5alli nafs el ism, el nes elli jew 9bal ychoufou el 9dim 3am. Dima a3ti ism jdid (b hash) w badel el lien fil code.

### 9. Pages d'erreur, polices, animations

- **Erreurs** : un seul écran (`components/error-pages/error-screen.tsx`, textes dans `lib/error-pages/copy.ts`, styles tous écrits en ligne car `global-error.tsx` remplace le layout racine). Le prop `langSource` vaut `"app"` dans le tableau de bord et sur `/401` `/403` (l'application n'a pas d'arabe), `"showcase"` sur le site. `/401` et `/403` sont de vraies pages (statut 200, `noindex`). nginx a ses propres pages pour 502/503/504 et quelques 4xx (`deploy/nginx/errors/`), textes recopiés à la main.
- **Polices** : Jost, DM Sans, Playfair Display, fichiers dans `src/fonts/` chargés par `next/font/local`. Jamais `next/font/google` : un build de production a cassé à cause de lui. Elles couvrent le latin seulement ; l'arabe utilise la police du système.
- **Animations** : pas de bibliothèque. `<Reveal>` (`shared/reveal.tsx`) pose `data-reveal="pending"` puis `"visible"` quand le bloc entre à l'écran ; le CSS de `showcase.css` (blocs MOTION, DRIFT, LIFT) fait le mouvement. Classes utiles à l'intérieur d'un `<Reveal>` : `sc-rise`, `sc-fade`, `sc-stagger`, `sc-word`, `sc-media`, `sc-line`, `sc-drift`, `sc-lift`. Rien ne bouge si le visiteur a demandé « réduire les animations ».
- **Animations liées au défilement** (accueil et page praticiens), idée « tout s'aligne » : les blocs arrivent décalés et le défilement les met en ligne. Tout est en CSS (`animation-timeline: view()`, bloc ALIGN de `showcase.css`) ; un navigateur sans cette fonction affiche la page finie, sans mouvement.
  - `sc-row` + `sc-align` : les photos d'une rangée viennent du côté (`data-from="start"` ou `"end"`) ; `sc-side` : une photo seule ; `sc-pan` : la photo glisse un peu dans son cadre.
  - `sc-open` : une section sombre s'ouvre jusqu'aux bords ; `sc-under` : le contenu part moins vite que la page ; `sc-seam` : un fil jaune se trace entre deux sections claires ; `sc-progress` : le fil sous l'en-tête.
  - `sc-wipe` : le trait avant/après suit le défilement jusqu'à ce que le visiteur le prenne en main.
  - `shared/product-scene.tsx` : l'étui s'ouvre avec le défilement (48 images du film, dossiers `public/showcase/scene/`, chargées seulement à l'approche).
  - `patient/decouvrir/detailed-cases-section.tsx` (« Avant / après ») : la photo reste fixe et le défilement passe les 5 cas et leurs 21 vues. Trois mouvements, un sens chacun : la photo arrive de côté = autre vue du même patient ; le trait passe = d'avant à après ; la photo monte par-dessus = patient suivant.
    - Le défilement **choisit** la photo, le temps la **bouge** : `use-case-scroll.ts` ne fait que changer l'étape (`data-state`, `data-pace`), les transitions sont dans le bloc CASES de `showcase.css`. Un défilement rapide joue les photos l'une après l'autre (640 ms au moins chacune) ; au-delà de 3 de retard, celles du milieu sont sautées.
    - Pour ajouter un cas ou une vue : seulement `_lib/patient-cases.ts`. L'ordre est calculé par `_lib/case-timeline.ts` et la hauteur de la section suit toute seule (`--units`, `33svh` par vue).
    - Sans mouvement (réglage « réduire les animations », téléphone tenu à l'horizontale, JavaScript coupé), la même section redevient une liste où l'on choisit le cas et la vue. La condition est écrite dans `showcase.css` (blocs CASES et RAILS) et dans `_lib/scene-condition.ts` : les garder identiques.
    - « Passer les cas » mène à la section suivante (`NEXT_SECTION`) ; en remontant, il ramène au titre de la section.
  - `shared/photo-carousel.tsx` (« Ce qui change avec ORALIGN », gencives, bagues) et `patient/decouvrir/steps-journey.tsx` (les 5 étapes) : une rangée de photos portée par le défilement, une photo au milieu, les autres en demi-lumière de chaque côté.
    - `moves="right"` ou `"left"` : le sens où partent les photos ; deux rangées qui se suivent vont en sens contraire. En arabe, tout est en miroir.
    - Le moteur est `shared/use-rail-scroll.ts` : il écrit `--p` (distance au milieu) sur chaque photo et `--x` sur la rangée, et le bloc RAILS de `showcase.css` fait le reste. Un défilement amène une photo ; à l'arrêt, une photo est toujours au milieu. Hauteur : `46svh` par photo, écrite dans le CSS et dans `STEP` : changer les deux ensemble.
    - Les étapes suivent une courbe (`data-path="smile"`) ; la ligne jaune se dessine d'une étape à l'autre et forme un sourire à la dernière.
    - Un doigt qui glisse de côté, ou un toucher sur une photo de côté, l'amène au milieu. Sans mouvement, c'est la rangée simple d'avant.
  - Piège : sur ces pages, un parent doit utiliser `overflow-clip`, jamais `overflow-hidden`, sinon l'animation reste figée.
- **Tailles de texte** : rien sous 12 px sur la vitrine ; 14 px pour une aide, 16 px pour un bouton ou une légende, 17 à 18 px pour lire.

## API

Toutes les routes ont le préfixe `/api`.

| Méthode | Route | Rôle autorisé | Ce que ça fait |
|---|---|---|---|
| GET | `/blog/published` | Public | Articles publiés, du plus récent (`page`, `limit` ≤ 100, `audience`, `category`, `search`) |
| GET | `/blog/categories` | Public | Catégories des articles publiés |
| GET | `/blog/:slug` | Public | Article complet, images réécrites vers la variante `lg`, 3 articles liés |
| POST | `/blog/:slug/view` | Public (6 / min / IP) | +1 au compteur de vues |
| GET | `/admin/blog` | ADMIN | Liste filtrée (statut, corbeille, public, recherche) |
| POST | `/admin/blog/images` | ADMIN | Envoi d'une image (champ `file`, PNG/JPG/WebP/GIF/AVIF, 25 Mo) |
| POST | `/admin/blog` | ADMIN | Créer un article |
| GET / PATCH | `/admin/blog/:id` | ADMIN | Lire / modifier |
| PATCH | `/admin/blog/:id/publish`, `/unpublish`, `/archive` | ADMIN | Changer le statut |
| DELETE | `/admin/blog/:id` | ADMIN | Mettre à la corbeille |
| PATCH | `/admin/blog/:id/restore` | ADMIN | Sortir de la corbeille |
| DELETE | `/admin/blog/:id/permanent` | ADMIN | Effacer pour de bon (corbeille d'abord, sinon 400 `NOT_ARCHIVED`) |
| GET | `/admin/marketing-settings` | ADMIN | Tous les fournisseurs + consentement |
| PUT | `/admin/marketing-settings` | ADMIN | Tout remplacer ; 400 `MARKETING_INVALID_TAGS` si un ID est faux |
| GET | `/marketing-settings/public` | Public (cache 300 s) | IDs actifs et valides seulement |
| GET | `/company-billing-settings/legal-info` | Public | Identité légale de la société |
| GET | `/dentist-profile/public`, `/dentist-profile/public/:id` | Public | Annuaire, fiche + horaires |
| GET | `/appointments/availability/:dentistProfileId` | Public | Créneaux libres |
| POST | `/appointments` | Public (10 / h) | Demande de rendez-vous depuis la fiche |
| GET | `/community-submissions/approved` | Public | Témoignages acceptés |
| POST | `/community-submissions` | Public | Envoyer un témoignage |
| GET / PATCH | `/admin/community-submissions…` (`/:id/approve`, `/:id/reject`…) | ADMIN | Modérer les témoignages |

Les routes publiques sont dans des contrôleurs **séparés**, avec `@Public()` et `@PublicReadThrottle()` : une garde de rôles posée sur la classe donnerait un 403 aux visiteurs anonymes.

## Règles à ne pas casser

| Règle | Pourquoi | Où |
|---|---|---|
| Toute page publique indexable a son entrée dans le registre (3 langues ou celles de `PAGE_LANGS`) | Titre, canonical, hreflang, sitemap, `llms.txt` et fil d'Ariane en dépendent | `(showcase)/_lib/seo/routes.ts` |
| Pas de `alternates` (canonical, hreflang) dans un layout | Un canonical de layout s'applique à toutes les pages filles ; c'est déjà arrivé (tout pointait vers une seule page) | `(showcase)/layout.tsx` (commentaire) |
| `PAGE_LANGS` ne liste que les langues réellement traduites | Sinon une page arabe sert un texte français | `routes.ts` |
| Le domaine n'est jamais écrit en dur | Une seule source : `SITE_URL` | `_lib/seo/meta.ts` |
| Les liens internes passent par `useLocalizedHref()` / `localizedPathFor()` | Sinon les pages `/en` et `/ar` renvoient vers le français | `_lib/i18n/lang-context.tsx` |
| JSON-LD par `<JsonLd>` rendu serveur ; `FAQPage` = la FAQ visible | Google ignore un FAQ qui n'est pas affiché | `_lib/seo/jsonld.tsx` |
| Le sitemap ne liste que des URLs indexables et pas de fausse date | Google ignore les `lastmod` peu fiables | `src/app/sitemap.ts` |
| Ne pas bloquer `/_next/` ni une page `noindex` dans `robots.txt` | Google doit charger le CSS et lire le `noindex` | `src/app/robots.ts` |
| Données de la société jamais en dur | Une seule source, modifiable par l'admin | `getLegalCompany()`, `/legal-info` |
| Balises : un ID, jamais du HTML ou du script libre ; motifs identiques des deux côtés | L'ID finit dans un `<script>` (risque XSS) | `marketing-providers.ts` (back) et `providers.ts` (front) |
| Balises sur le site vitrine seulement (liste blanche) | Un pixel envoie l'URL au fournisseur | `SHOWCASE_SEGMENTS`, `isTrackedPath()` |
| Contenu du blog = blocs JSON, jamais de HTML ; rendu sans `dangerouslySetInnerHTML` ; vidéo YouTube/Vimeo seulement ; bouton vers `/…` ou `https://…` | Pas d'injection de code par un article | `blog.service.ts` (`sanitizeBlock`), `blog/_components/block-renderer.tsx` |
| Images du blog = lignes `BlogImage`, URL relative, jamais un chemin disque | Réutilisation et sécurité | `blog.service.ts` |
| Un fichier de `public/` qui change de contenu change de nom | Cache `immutable` d'un an | `next.config.ts` `headers()` |
| Pas de `next/font/google` | A cassé le build sur le VPS | `src/fonts/README.md` |
| `BRAND.full` (meta.ts) = `dict.brand.fullName` (dict vitrine) | La même formule distingue la marque d'un homonyme sans lien (`oralign.co`) | `meta.ts`, `(showcase)/_lib/i18n/dict.ts` |
| Mots : « aligneurs transparents », « transparent / clear aligners », en arabe « تقويم الأسنان الشفاف » ; jamais « invisible braces » | Règle du propriétaire | Tous les textes et `routes.ts` |
| Ne jamais promettre une 1re place dans Google ; pas de prix publiés ; pas de contenu médical publié sans validation par un praticien | Règles du propriétaire (programme SEO 2026-11) | Textes, blog |
| `/qr` reste dynamique, `noindex`, sans balise ; ses redirections restent 307 | Codes imprimés, données à jour | `(qr)/qr/page.tsx`, `next.config.ts`, `src/proxy.ts` |

## Modifier ce module : recettes pas à pas

Règles générales : garder les fins de ligne de chaque fichier, pas de Prettier dans le frontend, vérifier d'abord à 375 px de large (téléphone), puis sur ordinateur. Commandes de vérification : voir [Installation et outils](../02-installation-et-outils.md). Un push sur `main` ne déploie pas : voir [Déploiement](../06-deploiement.md).

### Recette 1 : je veux ajouter une page publique (FR, EN, AR) avec son SEO

Exemple : une page « Comment ça marche », clé `howItWorks`, adresse française `/comment-ca-marche`, slug `how-it-works`.

1. `oralign-frontend/src/app/(showcase)/_lib/seo/routes.ts` :
   - ajouter `| "howItWorks"` au type `MarketingPageKey` ;
   - `PAGE_SLUGS` : `howItWorks: "how-it-works"` ;
   - `PAGE_LANGS` : `howItWorks: ["fr", "en", "ar"]` (seulement les langues dont le texte existe) ;
   - `MARKETING_PAGES` : une entrée `{ path, title, description, keywords, breadcrumb }` par langue, avec `path` = `/comment-ca-marche`, `/en/how-it-works`, `/ar/how-it-works`. Le titre finit par `| ORALIGN®`, fait environ 60 caractères, mot-clé en premier.
   TypeScript signale ensuite chaque `Record<MarketingPageKey, …>` oublié : c'est votre liste de contrôle.
2. `oralign-frontend/src/app/sitemap.ts` : ajouter la clé dans `PAGE_RANK` (priorité, fréquence).
3. Créer le contenu, par exemple `oralign-frontend/src/app/(showcase)/_components/patient/how-it-works-sections.tsx` : `"use client"`, un objet `const howCopy: Record<Lang, …>` avec les trois langues, `const { lang } = useShowcaseLang();`, les blocs dans des `<Reveal>`, **un seul `<h1>`**. Modèle à copier : `_components/patient/ados-sections.tsx` (`AdosPage`). Liens internes avec `useLocalizedHref()`.
4. `oralign-frontend/src/app/(showcase)/_lib/seo/page-bodies.tsx` : ajouter `case "howItWorks": return <HowItWorksPage />;` dans `pageSections`. Attention : TypeScript ne signale **pas** un `case` oublié ici (la page serait vide).
5. Créer `oralign-frontend/src/app/(showcase)/comment-ca-marche/page.tsx` en copiant `aligneurs-adolescents/page.tsx` : `metadata = marketingMetadata("howItWorks", "fr")` et `<MarketingPageBody page="howItWorks" lang="fr" />`. Les versions `/en` et `/ar` n'ont besoin d'aucun fichier.
6. `oralign-frontend/src/lib/marketing/providers.ts` : ajouter `'comment-ca-marche'` à `SHOWCASE_SEGMENTS` (sinon le test `consent.test.mjs` échoue et la page n'a pas de balises).
7. Si la page doit être dans le menu : `_lib/nav.ts` (une entrée avec `labelKey`) et le libellé dans `(showcase)/_lib/i18n/dict.ts` → `nav`, en FR/EN/AR.
8. Mettre à jour `docs/seo-keyword-map.md` (une intention = une page, pas deux pages sur les mêmes mots-clés).
9. Vérifier : `npx tsc --noEmit`, `node --test src/lib/marketing/consent.test.mjs`, puis sur la stack locale (après rebuild, car les pages `/en` et `/ar` sont fabriquées au build) :
   ```sh
   curl -s http://127.0.0.1:3001/comment-ca-marche | grep -o '<title>[^<]*</title>'
   curl -s http://127.0.0.1:3001/ar/how-it-works | grep -o '<link rel="\(canonical\|alternate\)"[^>]*>'
   curl -s http://127.0.0.1:3001/sitemap.xml | grep how-it-works
   ```
   Regarder la page à 375 px en arabe (droite à gauche).

### Recette 2 : je veux modifier un texte sur une page existante

1. Chercher la phrase exacte (guillemets obligatoires autour du chemin à cause des parenthèses) : `grep -rn "début de la phrase" "oralign-frontend/src/app/(showcase)" oralign-frontend/src/lib/legal`.
2. Selon l'endroit trouvé :
   - texte d'une section : l'objet `xxxCopy: Record<Lang, …>` en haut du composant (ex. `copy` dans `detailed-cases-section.tsx`) ;
   - fichiers de texte dédiés : `guide/_components/guide-copy.ts` (dont la FAQ, reprise automatiquement par le JSON-LD), `_components/brochure-copy.ts`, `_components/qr/qr-copy.ts`, `_components/practitioner-landing/pro-copy.ts` (toute la page praticiens), `patient/decouvrir/patient-home-copy.ts` (l'accueil, dont les quatre questions reprises par le JSON-LD), `_lib/patient-cases.ts` (les cinq cas en détail), `patient/decouvrir/wear-guide-copy.ts` ;
   - menu, pied de page, blog, annuaire, FAQ commune : `(showcase)/_lib/i18n/dict.ts` ;
   - titre et description Google : `MARKETING_PAGES` dans `_lib/seo/routes.ts` ;
   - texte légal : `src/lib/legal/legal-content.ts` (FR + EN) ; nom, adresse, téléphone : **pas dans le code**, dans Paramètres → Configuration.
3. Modifier **les trois langues** ensemble (FR, EN, AR). En arabe, isoler les mots latins comme « ORALIGN® » avec `<span dir="ltr">` ou le caractère invisible U+200E après le ®, sinon le ® s'affiche du mauvais côté.
4. Ne pas toucher aux étapes de `wear-guide-copy.ts` sans le film : elles reprennent ses sous-titres mot pour mot.
5. Contenu médical (durées, résultats, indications) : faire valider par un praticien avant de publier.
6. Vérifier la page en FR, `/en`, `/ar`, à 375 px puis sur ordinateur.

### Recette 3 : je veux publier un article de blog (sans code)

1. Se connecter en admin, menu « Blog » → `/dashboard/blog` → « Nouvel article ».
2. Choisir le **public** (Patients ou Praticiens) et une catégorie. Laisser le slug vide (il sera calculé depuis le titre français) ou en saisir un court, sans accents.
3. Couverture : envoyer une image PNG, JPG, WebP, GIF ou AVIF (pas de HEIC), 25 Mo maximum, et remplir le texte alternatif.
4. Onglet **FR** puis **EN** : titre, résumé, blocs (Titre, Paragraphe, Image, Galerie, Vidéo YouTube/Vimeo, Citation, Appel à l'action, Séparateur), puis la partie SEO (titre, description, mots-clés). Le titre SEO est affiché tel quel : ajouter « | ORALIGN® » à la fin si on veut la marque. Seul le français sert aux métadonnées ; l'anglais sert si le français est vide.
5. « Enregistrer » en brouillon, contrôler avec « Aperçu ».
6. Faire relire le contenu médical par un praticien. Respecter le vocabulaire (« aligneurs transparents »).
7. « Publier » (action de la ligne, ou statut « Publié » dans l'éditeur).
8. Vérifier : après au plus 60 s, l'article est sur `/blog` et `/blog/<slug>` ; il apparaît dans `/sitemap.xml`.

<img src="../images/a-blog-desktop.jpg" alt="La gestion du blog côté admin." width="820">

*La gestion du blog côté admin.*

### Recette 4 : je veux ajouter un ID de balise marketing

**A. Un fournisseur déjà prévu (sans code)**

1. Se connecter en admin → Paramètres → onglet « Marketing » (`/account/marketing`).
2. Trouver le fournisseur (groupes Google, Réseaux sociaux, Publicité ChatGPT et Bing, Comportement des visiteurs), coller l'ID, activer « Actif ». Le format est contrôlé pendant la saisie (un exemple s'affiche en cas d'erreur).
3. Laisser coché « Demander l'accord des visiteurs avant de charger les balises » (recommandé).
4. « Enregistrer ».
5. Citer l'outil dans la politique de confidentialité (texte dans `src/lib/legal/legal-content.ts`, recette 2).
6. Vérifier dans une fenêtre privée : ouvrir `/`, accepter la bannière, l'onglet Réseau des outils du navigateur doit montrer le script du fournisseur. Sur `/dashboard` ou `/qr` : aucun script. Compter jusqu'à 5 minutes de cache.

**B. Un nouveau fournisseur (code)**

1. Backend `oralign-backend/src/marketing/marketing-providers.ts` : ajouter la clé dans `MARKETING_PROVIDERS` avec un motif **strict** (lettres, chiffres, tirets ; jamais de guillemets ni de `<`) et `upper`. Pas de migration : `integrations` est un JSON.
2. Test backend `src/marketing/marketing-providers.spec.ts` : un ID valide, un ID dangereux refusé.
3. Frontend `oralign-frontend/src/lib/marketing/providers.ts` : même clé, **même motif**, `upper`, `example`, et l'ajouter dans un groupe de `MARKETING_GROUPS`.
4. `src/lib/marketing/load-tags.ts` : le script officiel dans `tagSnippets()` (l'ID passé par `q(id)`, donc `JSON.stringify`) ; dans `trackPageView()` si le fournisseur ne suit pas tout seul les changements de page.
5. `src/lib/i18n/dict.settings-desk-domain.ts` : `settingsDesk.marketing.providers.<clé>.name` et `.help` en FR et EN.
6. `src/lib/marketing/consent.test.mjs` : ajouter un ID d'exemple dans l'objet `ids` du test « builds a valid script for every provider ».
7. Vérifier : `node --test src/lib/marketing/consent.test.mjs`, `npx jest src/marketing` (backend), `npx tsc --noEmit`, puis la partie A.

<img src="../images/a-marketing-desktop.jpg" alt="L'onglet Marketing (balises de suivi du site vitrine)." width="820">

*L'onglet Marketing (balises de suivi du site vitrine).*

### Recette 5 : je veux remplacer le film d'accueil (hero)

Prérequis : Docker avec l'image `linuxserver/ffmpeg` (elle contient SVT-AV1, x264 et libvmaf), Python avec `numpy` et `Pillow`. Tout se passe dans un dossier de travail **hors du dépôt**. `$APP` = le dossier `oralign-frontend`.

1. Lire `oralign-frontend/scripts/hero-film/README.md`. Attention : `reframe.sh` (coupe à 11,583 s, positions du cadrage, retour entre 15,75 et 17,55 s), `endcard.sh` (`FIRST=430`) et l'appel à `endcard.py` contiennent des temps **propres au film actuel**. Pour un autre film, ces valeurs sont à mesurer de nouveau (À vérifier au cas par cas).
2. Copier le nouveau film en `src/source.mp4` dans le dossier de travail.
3. Lancer les commandes du README :
   ```sh
   cp "$APP"/scripts/hero-film/*.sh .
   docker run --rm --entrypoint sh -v "$PWD:/w" -w /w linuxserver/ffmpeg:latest -c '
     sh master.sh &&
     sh endcard.sh extract
   '
   python "$APP"/scripts/hero-film/endcard.py work/tail.yuv work/tail-pulled.yuv 430
   docker run --rm --entrypoint sh -v "$PWD:/w" -w /w linuxserver/ffmpeg:latest -c '
     sh endcard.sh splice &&
     sh master.sh src/source-tall.mkv work/master-tall.mkv &&
     sh reframe.sh &&
     sh final.sh tall:35:25 portrait:35:26 square:36:26 wide:36:27
   '
   ```
   Chaque argument de `final.sh` = `<découpe>:<CRF AV1>:<CRF H.264>` (CRF plus bas = meilleure qualité, fichier plus lourd).
4. Lire les scores VMAF affichés : pour chaque fichier, moyenne ≥ 95 **et** 1er centile ≥ 91. Sinon baisser le CRF de cette découpe et relancer `final.sh`.
5. Installer : `python "$APP"/scripts/hero-film/install.py . "$APP"`. Le script supprime les anciens `public/showcase/hero/oralign-film-*`, copie les nouveaux (noms avec hash) et réécrit `hero-film-manifest.ts`. Corriger à la main la ligne « Source: … » du commentaire si le film source a changé.
6. Vérifier sur téléphone (découpe `tall`) et ordinateur (`wide`), dans Chrome et Safari : l'affiche, puis le film qui boucle sans saut.
7. Valider dans git les suppressions **et** les ajouts de `public/showcase/hero/` plus le manifeste.

Pour toute autre image ou vidéo de `public/` : calculer `sha256sum fichier | cut -c1-8`, mettre ce hash dans le nouveau nom, remplacer l'ancien nom partout (`grep -rn ancien-nom oralign-frontend/src`), supprimer l'ancien fichier.

### Recette 6 : je veux remplacer le film « Comment porter vos aligneurs »

1. Dans un dossier de travail : `src/desktop.mp4` (16:9) et/ou `src/phone.mp4` (9:16).
2. Dans `linuxserver/ffmpeg` : `sh "$APP"/scripts/wear-guide/encode.sh desktop:30:25 phone:none:copy` (forme `<film>:<CRF AV1 ou none>:<CRF H.264 ou copy>` ; `copy` garde un H.264 déjà prêt pour le web, `none` = pas d'AV1). On peut ne refaire qu'un des deux films.
3. `python "$APP"/scripts/wear-guide/install.py . "$APP"` : remplace les fichiers de `public/showcase/wear-guide/` et réécrit `wear-guide-manifest.ts`.
4. Si le montage change : remesurer les 10 temps de `TIMELINE` dans `wear-guide.tsx` et mettre à jour les étapes de `wear-guide-copy.ts` (mot pour mot, FR/EN/AR).
5. Vérifier sur l'accueil et dans `/qr#guide`, sur téléphone et ordinateur : cliquer une étape doit sauter au bon moment.

## Demander à une IA

```text
Contexte : je maintiens Oralign (Next.js 16 App Router + NestJS/Prisma). Je te colle
le chapitre 16 du manuel (site vitrine, blog, SEO, marketing) et ces fichiers :
- oralign-frontend/src/app/(showcase)/_lib/seo/routes.ts
- oralign-frontend/src/app/(showcase)/_lib/seo/page-bodies.tsx
- oralign-frontend/src/app/sitemap.ts
- oralign-frontend/src/lib/marketing/providers.ts
- <le composant de section à modifier>

Demande : <ex. ajouter une page publique « … » en français, anglais et arabe>.

Règles à respecter :
- une page = une clé dans routes.ts (PAGE_SLUGS, PAGE_LANGS, MARKETING_PAGES), PAGE_RANK
  dans sitemap.ts, un case dans page-bodies.tsx, un dossier FR sous (showcase), le
  dossier ajouté à SHOWCASE_SEGMENTS ; les versions /en et /ar n'ont pas de fichier ;
- titres complets avec « | ORALIGN® » (ils sont affichés tels quels) ; jamais le domaine
  en dur (SITE_URL) ; pas de canonical/hreflang dans un layout ;
- textes dans un objet Record<Lang, …> avec fr, en, ar ; liens via useLocalizedHref() ;
- vocabulaire : « aligneurs transparents », en arabe « تقويم الأسنان الشفاف »,
  jamais « invisible braces » ; aucun prix ; aucune promesse médicale non validée ;
- conçu d'abord pour 375 px de large ; un seul h1 ; garder les fins de ligne ;
  pas de Prettier ; ne pas modifier src/components/ui/*.
Donne-moi les modifications fichier par fichier, puis les commandes pour vérifier
(tsc, node --test src/lib/marketing/consent.test.mjs, curl du <title> et du hreflang).
```

```text
Contexte : chapitre 16 du manuel Oralign collé ci-dessous, plus
oralign-backend/src/marketing/marketing-providers.ts,
oralign-frontend/src/lib/marketing/{providers.ts,load-tags.ts,consent.test.mjs} et
oralign-frontend/src/lib/i18n/dict.settings-desk-domain.ts.

Demande : ajouter le fournisseur de balises « <nom> » (doc officielle : <lien>).
Contraintes : configuration par ID seulement, motif strict identique backend et
frontend, script officiel construit dans tagSnippets() avec l'ID passé par
JSON.stringify, libellés FR/EN, test mis à jour, chargement sur le site vitrine
seulement (isTrackedPath) et après consentement. Explique-moi comment vérifier
dans le navigateur que la balise ne se charge pas sur /dashboard ni sur /qr.
```

Plus de conseils : [Travailler avec une IA](../08-travailler-avec-une-ia.md).

## Pièges connus

- **`<html lang="fr">` est figé** pour tout le site. Les arbres `/en` et `/ar` déclarent leur langue sur l'enveloppe `data-theme="showcase"`, et un effet client corrige `<html>` après chargement. La vraie correction (un layout racine par langue) n'est pas faite.
- **Visiteur anglais sur une URL française** : si sa langue enregistrée est `en`, la page `/prix` passe en anglais sur place après chargement (le contenu saute). Pas corrigé.
- **Pages `/en` et `/ar` fabriquées au build** (`dynamicParams = false`) : une nouvelle page n'existe en anglais et en arabe qu'après un nouveau build.
- **Titres** : un titre texte est affiché tel quel dans `(showcase)` et `[lang]` (le modèle `%s | ORALIGN®` de la racine ne s'y applique pas). Le commentaire de `marketingMetadata()` parle encore d'un modèle « %s · Oralign » : il est périmé.
- **Build sans API** : le build sur le VPS n'atteint pas l'API. Les pages qui lisent l'API au build (annuaire, mentions légales…) partent avec des données vides ou « à compléter », puis se rafraîchissent (annuaire : jusqu'à 1 h). C'est pour cela que `/qr` est rendu à chaque visite.
- **Comptes de test dans l'annuaire** : `isListedPublicly` vaut `true` par défaut, donc tout dentiste approuvé et actif apparaît, avec une fiche indexable. Des comptes de test étaient visibles en production (constat du 2026-11-17, À vérifier aujourd'hui). Les retirer depuis la fiche utilisateur de l'admin, jamais en les excluant dans le code.
- **Ville** : le champ ville est du texte libre ; les recherches utilisent `Object.hasOwn` (une ville nommée « Constructor » a déjà fait planter un objet simple).
- **Blog sans arabe** : un article n'a que `en` et `fr` ; un visiteur arabe lit le français.
- **Changer le slug d'un article publié** casse l'ancienne adresse : aucune redirection n'est créée.
- **Compteur de vues** : chaque vue fait un `update` Prisma, donc change `updatedAt`. Ne pas utiliser `updatedAt` comme « date de modification » d'un article.
- **Délai de 60 s** pour voir un article publié ou modifié (ISR) ; **5 min** pour une balise marketing (cache de la route publique).
- **Nouveau dossier dans `(showcase)/`** sans entrée dans `SHOWCASE_SEGMENTS` : `consent.test.mjs` échoue, et la page n'aurait ni balise ni bannière.
- **Redirections de Next insensibles à la casse** : une règle pour `/QR` dans `next.config.ts` attraperait aussi `/qr` et bouclerait. C'est pour cela que `/QR` est traité dans `src/proxy.ts`.
- **Valeurs de secours légales** : si un champ de Configuration est vide, le backend le remplit avec `DEFAULT_LEGAL_COMPANY` (valeurs écrites en dur). L'adresse e-mail de secours visait un domaine qui n'existait pas dans le DNS (constat 2026-11-06, À vérifier). Garder Configuration complète.
- **Photo « Aligneurs ou bagues ? »** : deux images du même cadre (`smileBraces`, `smileAligner` dans `patient-home-copy.ts`), posées l'une sur l'autre. Si l'une change, changer les deux : même cadrage au pixel près et même teinte de peau, sinon une marche se voit sous le trait.
- **Fichiers de `public/` sans hash** : beaucoup d'images de `public/showcase/` n'ont pas de hash dans leur nom (ex. `oralign-smile-freedom.webp`). Les remplacer sur place = ancienne version gardée un an chez les visiteurs. Toujours un nouveau nom.
- **Animations** : un parent en `overflow-hidden` bloque l'effet `sc-drift` (il faut `overflow-clip`). `showcase.css` n'est pas dans une couche Tailwind : ses règles gagnent sur les utilitaires Tailwind (utiliser un style en ligne ou le modificateur `!`). Dans un titre arabe, un mot latin découpé par `RevealWords` doit être isolé dans un `<span dir>`.
- **Polices et carte OG sans arabe** : l'arabe s'affiche avec la police du système ; `/og.png` ne peut pas contenir d'arabe.
- **Téléphone** : les champs de saisie de l'annuaire font 16 px (en dessous, iOS zoome) ; la carte Leaflet est dans un bloc `isolate` pour rester sous l'en-tête collant.
- **nginx** : `nginx -t` ne vérifie pas que les pages de `error_page` existent ; déployer la configuration **et** les pages ensemble avec `scripts/apply-nginx.sh`. `proxy_intercept_errors` reste désactivé, sinon nginx remplace les pages 404/500 de Next.
- **Chiffres des études sur `/praticiens`** : chaque chiffre est affiché avec ses limites et sa référence (`pro-copy.ts`). Les relire dans la publication avant de les changer ; ne jamais retirer la limite en gardant le chiffre.
- **Témoignages en dur** : `communaute-sections.tsx` contient sept témoignages nommés écrits dans le code, en plus de ceux validés en base. Consentement des personnes : À vérifier avec le propriétaire. L'accueil ne les montre pas : il ne lit que les témoignages acceptés (`_lib/stories.ts`, trois au plus) et affiche une invitation quand il n'y en a aucun.
- **`SOCIAL_PROFILES` est vide** (`meta.ts`) : y mettre les URLs des comptes officiels le jour où ils existent ; elles apparaîtront dans le JSON-LD (`sameAs`).
- **Code mort** : `submitContact` dans `(showcase)/actions.ts` valide un formulaire puis ne fait rien, et rien ne l'appelle.
- **Doc périmée** : `docs/seo-keyword-map.md` dit que `/qr` est bloqué dans `robots.txt` ; le code ne le bloque pas, exprès (le `noindex` doit être lu).

Voir aussi [Pièges connus (général)](../09-pieges-connus.md).

## Tests

| Test | Couvre | Commande |
|---|---|---|
| `oralign-frontend/src/lib/marketing/consent.test.mjs` | Durée du consentement, liste blanche des pages (lit les dossiers de `(showcase)`), rejet des IDs dangereux, un script valide par fournisseur | `node --test src/lib/marketing/consent.test.mjs` (dans `oralign-frontend`, Node ≥ 22.18) |
| `oralign-backend/src/marketing/marketing-providers.spec.ts` | Motifs d'ID, clés inconnues, « actif sans ID », IDs servis au public | `npx jest src/marketing` (dans `oralign-backend`) |
| `oralign-backend/src/media/*.spec.ts` | Constantes du pipeline, relance au démarrage, sécurité des fichiers | `npx jest src/media` |
| `oralign-backend/src/dentist-profile/**/*.spec.ts` | Annuaire et recherche | `npx jest src/dentist-profile` |
| `oralign-backend/src/quotations/services/company-billing-settings.service.*.spec.ts` | Réglages de la société | `npx jest src/quotations/services/company-billing-settings` |

Il n'y a **pas** de test automatique pour le blog, le registre SEO, le sitemap ni le rendu des pages. Vérifications à la main sur la stack locale (frontend `127.0.0.1:3001`) :

```sh
curl -s http://127.0.0.1:3001/ | grep -o '<title>[^<]*</title>'
curl -s http://127.0.0.1:3001/en/aligner-cost | grep -o '<link rel="\(canonical\|alternate\)"[^>]*>'
curl -s http://127.0.0.1:3001/ar | grep -o 'data-theme="showcase"[^>]*'
curl -s http://127.0.0.1:3001/robots.txt
curl -s http://127.0.0.1:3001/sitemap.xml | head -40
curl -s http://127.0.0.1:3001/llms.txt | head -20
```

Le JSON-LD se contrôle avec le test des résultats enrichis de Google, sur l'adresse de production. Toujours lancer aussi `npx tsc --noEmit` et `npx eslint <fichiers modifiés>` dans `oralign-frontend`. En CI, tous les `src/**/*.test.mjs` tournent avec `node --test`. Commandes Docker exactes : [Installation et outils](../02-installation-et-outils.md).
