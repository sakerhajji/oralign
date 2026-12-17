# Manuel développeur Oralign

> **B tounsi :** Hedha el manuel mta3 el projet Oralign. Ya9rah ay développeur jdid bech yefhem el projet w yebda yekhdem fih : kol module 3andou chapitre wa7dou, fih chnowa ya3mel, win el code, el tables mta3 el base, kifech tbaddel haja khatwa b khatwa, w prompt jahez ta3tih l'ay IA.

Ce manuel explique Oralign à un développeur qui arrive sur le projet : ce que fait la plateforme, comment le code est organisé, comment la base de données est construite, et **comment changer quelque chose sans rien casser**. Il est écrit en français simple, avec un résumé en tunisien en tête de chaque chapitre et des captures d'écran prises sur des données de test.

État du code décrit : branche `main`, décembre 2026.

## Par où commencer

1. Lire [1. Vue d'ensemble](01-vue-ensemble.md) (15 minutes) : les rôles, le parcours d'un cas, l'architecture, le glossaire.
2. Installer le projet avec [2. Installation et outils](02-installation-et-outils.md).
3. Lire [9. Pièges connus](09-pieges-connus.md) avant le premier changement.
4. Pour une tâche précise : ouvrir le chapitre du module, puis la recette qui correspond.

## Sommaire

### Les bases

| Chapitre | Contenu |
|---|---|
| [1. Vue d'ensemble](01-vue-ensemble.md) | Ce que fait Oralign, les rôles, le parcours d'un cas, l'architecture, le glossaire. |
| [2. Installation et outils](02-installation-et-outils.md) | Installer et lancer le projet sur un PC Windows, lancer les vérifications, Git. |
| [3. Base de données](03-base-de-donnees.md) | Toutes les tables, les statuts, les conventions, les migrations, les sauvegardes, des requêtes SQL utiles. |
| [4. Backend (NestJS)](04-backend.md) | Organisation de l'API, sécurité et rôles, e-mails, fichiers, PDF, tâches planifiées, configuration. |
| [5. Frontend (Next.js)](05-frontend.md) | Organisation des pages, connexion, appels API, traductions, règles de design. |
| [6. Déploiement et production](06-deploiement.md) | Le serveur, la mise en production pas à pas, les sauvegardes, que faire en cas de panne. |
| [7. Recettes transverses](07-recettes.md) | Changer un texte, ajouter un champ de bout en bout, une page, une route API, corriger un bug. |
| [8. Travailler avec une IA](08-travailler-avec-une-ia.md) | La méthode et les messages prêts à copier pour se faire aider par une IA. |
| [9. Pièges connus](09-pieges-connus.md) | Les erreurs déjà rencontrées et comment les éviter. |

### Les modules métier

| Chapitre | Contenu |
|---|---|
| [10. Commandes (cas patients)](modules/10-commandes.md) | Le formulaire de cas, les fichiers (photos, scans 3D, CBCT), les brouillons, les demandes supplémentaires. |
| [11. Plans de traitement](modules/11-plans-de-traitement.md) | Le plan proposé par le labo, IPR, documents d'analyse, validation par le dentiste, lien patient. |
| [12. Devis, packs et fidélité](modules/12-devis-packs-fidelite.md) | L'éditeur de devis, les packs et leurs prix, la remise, l'échéancier, la fidélité, la déduction de l'étude. |
| [13. Factures et paiements](modules/13-factures-paiements.md) | Honoraires, paiement carte (ClicToPay), virements, factures, TVA, timbre, retenue à la source, rapports. |
| [14. Production au labo](modules/14-production-labo.md) | Les techniciens, les actes de fabrication, les livraisons, l'écran « Pilotage », les notifications aux dentistes. |
| [15. Comptes, patients, utilisateurs](modules/15-comptes-patients-utilisateurs.md) | Inscription, connexion, rôles, gestion des utilisateurs, patients, tableau de bord, notifications, support. |
| [16. Site vitrine, blog et marketing](modules/16-site-vitrine-blog-marketing.md) | Le site public FR/EN/AR, le SEO, le blog, les médias, les balises marketing, la page QR. |

### Annexe

| Chapitre | Contenu |
|---|---|
| [17. Problèmes à corriger](17-problemes-a-corriger.md) | Les problèmes trouvés en écrivant ce manuel (sécurité, production, bugs, vieux docs), classés par priorité. |

## Comment est fait chaque chapitre de module

Tous les chapitres de module suivent le même plan, pour retrouver vite l'information :

1. **B tounsi** : le résumé en tunisien.
2. **En bref** : à quoi sert le module, pour qui.
3. **Les écrans** : chaque écran, son adresse, qui le voit, avec des captures.
4. **Où est le code** : les fichiers qui comptent, backend et frontend.
5. **Les données** : les tables et les statuts.
6. **Comment ça marche** : les étapes, souvent avec un schéma.
7. **API** : les routes principales et qui a le droit de les appeler.
8. **Règles à ne pas casser** : les règles métier et l'endroit où elles sont appliquées.
9. **Recettes pas à pas** : « Je veux … » → les fichiers à modifier, dans l'ordre.
10. **Demander à une IA** : un message prêt à copier.
11. **Pièges connus** et **Tests**.

## Utiliser ce manuel avec une IA

Chaque chapitre est un fichier Markdown autonome : on peut le copier tel quel dans ChatGPT, Claude, Gemini ou un autre assistant, avec le bloc « Contexte du projet » de [8. Travailler avec une IA](08-travailler-avec-une-ia.md). Un agent qui lit le dépôt (Claude Code, Codex, Cursor…) doit lire ce README, le chapitre du module et [9. Pièges connus](09-pieges-connus.md) avant de modifier du code.

## Les captures d'écran

Les images sont dans [`images/`](images/). Elles ont été prises sur un environnement de test isolé, avec des données inventées (aucun vrai patient, aucun vrai dentiste). Les noms de fichiers suivent la règle `<rôle>-<écran>-<phone|desktop>.jpg` : `p-` public, `d-` dentiste, `a-` admin, `t-` technicien.

## Garder ce manuel à jour

Un manuel faux est pire qu'un manuel absent. Quand un changement modifie un écran, une table, une règle ou une commande :

1. Mettre à jour le chapitre concerné **dans le même commit** que le code.
2. Si un écran change beaucoup, refaire la capture.
3. Si une note devient fausse et qu'on ne peut pas la corriger tout de suite, écrire « À vérifier » à côté plutôt que de la laisser telle quelle.
4. Refaire le PDF (voir ci-dessous) avant de le donner à quelqu'un.

## Version PDF

Tout le manuel (sommaire cliquable, captures, schémas) tient dans un seul PDF, pratique à donner à un nouveau développeur. Le PDF n'est pas dans Git : il serait vite périmé. Pour le refaire depuis les fichiers actuels :

```bash
bash docs/manual/pdf/build.sh
```

- Résultat : `docs/manual/pdf/out/Oralign-manuel-developpeur.pdf` (environ 350 pages). La couverture indique la date et le commit du code décrit.
- Il faut Docker et l'image backend locale (`docker compose up -d --build` une fois) : elle contient déjà Chromium. Le premier lancement télécharge les bibliothèques (marked, mermaid, polices) dans `docs/manual/pdf/.deps`, donc il faut internet.
- Un nouveau chapitre numéroté (`18-….md` à la racine ou dans `modules/`) est ajouté tout seul, à sa place.
- Le script affiche à la fin les schémas en erreur, les liens internes cassés et les images manquantes : les trois doivent être à 0.
