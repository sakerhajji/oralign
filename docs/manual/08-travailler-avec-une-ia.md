# 8. Travailler avec une IA

> **B tounsi :** El IA (ChatGPT, Claude, Gemini, Copilot…) ma ta3rafch el projet. Lazem ta3tiha el contexte : el règles mta3 el projet, el chapitre mta3 el module, w el fichiers elli bech titbaddel. W dima a9ra chnowa 3malet w lanci les vérifications 9bal ma tpushi.

## En bref

Une IA peut beaucoup aider : expliquer un fichier, proposer un plan, écrire du code, trouver une erreur. Mais elle ne voit pas le projet. Elle invente quand il lui manque une information. Ce chapitre donne une méthode simple et des messages prêts à copier.

La règle d'or : **contexte d'abord, plan ensuite, code à la fin, vérification toujours.**

## La méthode en 8 étapes

1. **Écrire le besoin en une phrase**, avec l'écran et le rôle concernés. Exemple : « Sur la page Patients (rôle dentist), je veux un filtre par ville. »
2. **Trouver les fichiers concernés.** Lire le chapitre du module (section « Où est le code »). Chercher dans le code :
   ```bash
   git grep -n "texte ou nom de fonction"
   ```
   Si l'outil Graphify est installé (voir plus bas) : `graphify query "où est le filtre des patients ?"`.
3. **Donner le contexte à l'IA** : le bloc « Contexte du projet » ci-dessous, le chapitre du module, puis le contenu des fichiers (ou seulement les fonctions utiles si le fichier est très long).
4. **Demander une analyse et un plan, sans code.** Lire le plan. Corriger l'IA si elle se trompe sur une règle métier.
5. **Demander le code, fichier par fichier**, en complet (pas de « … reste inchangé » ambigu).
6. **Appliquer les changements** et garder les fins de ligne du fichier (beaucoup de fichiers sont en CRLF, voir [9. Pièges connus](09-pieges-connus.md)).
7. **Lancer les vérifications** ([2. Installation et outils](02-installation-et-outils.md)) : `tsc`, eslint, les tests. S'il y a une erreur, la coller telle quelle à l'IA.
8. **Tester à l'écran**, d'abord sur téléphone (375 px de large), puis sur PC. Ensuite seulement : commit et push.

## Le bloc « Contexte du projet » (à coller au début de chaque conversation)

```text
Tu m'aides sur Oralign, une plateforme web tunisienne de commande d'aligneurs transparents
(un dentiste envoie un cas, le labo fait un plan de traitement, un devis, encaisse, fabrique et livre).

Technique :
- Backend : NestJS 11 + Prisma 7 + PostgreSQL, Redis pour le cache. Code dans oralign-backend/src/<module>/.
  Schéma de la base : oralign-backend/prisma/schema.prisma. Migrations Prisma dans prisma/migrations (jamais modifier une migration déjà appliquée).
- Frontend : Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui, TanStack Query 5. Code dans oralign-frontend/src/.
  Pages dans src/app, composants dans src/components, hooks API dans src/lib/hooks, types dans src/lib/types.
- Rôles : dentist, admin, super_admin, designer, technician. Les droits sont vérifiés dans le backend.

Règles du projet (à respecter) :
- Écrans pensés d'abord pour téléphone (375 px de large), puis PC.
- Textes de l'interface : français et anglais, dans oralign-frontend/src/lib/i18n/dict.<domaine>-domain.ts.
  Ne pas ajouter de clés dans dict.ts. Ne pas modifier oralign-frontend/src/components/ui/* (base shadcn).
- Garder les fins de ligne de chaque fichier (CRLF ou LF).
- Dire « aligneurs transparents », jamais « invisible braces », jamais la marque Invisalign.
- Montants : respecter les règles HT / TTC / TVA 19 % / timbre / retenue déjà dans le code ; ne jamais refaire un calcul à la main dans un autre fichier.
- Ne pas inventer : si une information manque, demande-la ou dis-le.

Réponds en français simple. Avant d'écrire du code, donne une analyse et un plan court.
```

## Messages prêts à copier

### Comprendre un module ou un fichier

```text
[coller le bloc Contexte du projet]
[coller le chapitre du manuel du module, ex. docs/manual/modules/12-devis-packs-fidelite.md]

Voici le fichier <chemin> :
[coller le fichier]

Explique-moi en français simple :
1. à quoi sert ce fichier,
2. les fonctions principales et qui les appelle,
3. les règles métier qu'il applique,
4. ce qui pourrait casser si je le modifie.
```

### Ajouter une fonctionnalité

```text
[coller le bloc Contexte du projet]
[coller le chapitre du module]

Besoin : <une phrase : écran, rôle, ce qui doit changer>.
Fichiers que je pense concernés : <liste>.
[coller le contenu de ces fichiers]

Étape 1 seulement : donne-moi une analyse et un plan (fichiers à modifier dans l'ordre :
schéma → migration → DTO → service → contrôleur → type frontend → hook → composant → traductions → tests).
Pas de code pour l'instant. Dis-moi s'il te manque un fichier.
```

Après validation du plan :

```text
OK pour le plan. Donne-moi maintenant le code complet du fichier <chemin>, puis on passe au suivant.
Garde le style du fichier. Pas de nouvelle dépendance sans me demander.
```

### Corriger un bug

```text
[coller le bloc Contexte du projet]

Bug : <ce que je fais, ce que j'attends, ce que je vois>.
Rôle et écran : <...>. Ça arrive toujours / parfois.
Message d'erreur (console du navigateur, logs du backend) :
[coller l'erreur complète]

Fichiers concernés :
[coller les fichiers]

Trouve la cause la plus probable avant de proposer une correction. Explique pourquoi.
Puis propose la plus petite correction possible, et un test qui l'aurait détecté.
```

Pour obtenir les logs du backend : `docker logs --tail 200 oralign-backend` (voir [6. Déploiement](06-deploiement.md) pour le serveur).

### Erreur de compilation ou de lint

```text
[coller le bloc Contexte du projet]

La commande <tsc / eslint / jest / node --test> donne cette erreur :
[coller la sortie complète]

Voici le fichier concerné :
[coller le fichier]

Explique l'erreur en une phrase, puis donne la correction minimale.
```

### Changer la base de données

```text
[coller le bloc Contexte du projet]
[coller docs/manual/03-base-de-donnees.md, au moins la fiche des tables concernées et la section migrations]

Je veux : <ajouter un champ / une table / une valeur d'enum>.
Voici le modèle Prisma actuel :
[coller le bloc model ... { } concerné]

Donne-moi : le changement du schema.prisma, la migration SQL attendue, comment remplir les lignes existantes,
et la liste des fichiers backend et frontend à adapter ensuite.
```

### Faire relire mon changement

```text
[coller le bloc Contexte du projet]

Voici mon changement (sortie de `git diff`) :
[coller le diff]

Relis-le comme un développeur senior : bugs, cas oubliés (rôle, téléphone, données vides, erreurs réseau),
sécurité (un dentiste peut-il voir les données d'un autre ?), textes non traduits.
Classe les remarques : à corriger / à discuter / détail.
```

Pour obtenir le diff : `git diff` (changements non commités) ou `git show <commit>` (un commit).

### Écrire un test

```text
[coller le bloc Contexte du projet]

Voici la fonction à tester :
[coller la fonction]
Voici un test existant du même dossier, pour le style :
[coller un fichier *.spec.ts (backend) ou *.test.mjs / *.test.ts (frontend)]

Écris les tests des cas normaux, des cas limites et des erreurs. Même style que l'exemple.
```

## Avec un agent qui lit le dépôt (Claude Code, Codex, Cursor, Copilot…)

Ces outils lisent les fichiers eux-mêmes. Il faut quand même les guider :

```text
Avant de modifier quoi que ce soit :
1. Lis docs/manual/README.md puis le chapitre du module concerné dans docs/manual/modules/.
2. Lis docs/manual/09-pieges-connus.md.
3. Donne-moi ton plan et la liste des fichiers. Attends mon accord.
Ensuite : petits changements, garde les fins de ligne, lance tsc + eslint + tests, et montre-moi le résultat.
```

### Graphify (carte du code)

Pendant le développement, une carte du code a été construite avec l'outil Graphify (dossier `graphify-out/`, non versionné). Si l'outil est installé sur le PC :

| Commande (à la racine du dépôt) | Ce qu'elle fait |
|---|---|
| `graphify update .` | Met la carte à jour après des changements (gratuit, local). |
| `graphify query "question"` | Trouve les fichiers et fonctions liés à une question. |
| `graphify explain "NomOuFichier"` | Explique un élément et ses voisins (qui l'appelle, ce qu'il appelle). |
| `graphify path "A" "B"` | Montre le chemin entre deux éléments. |

Le fichier `schema.prisma`, les `.sql` et les `.md` ne sont pas dans la carte : les lire directement.

## Vérifier ce que dit l'IA

- **Demander la preuve** : « Dans quel fichier et à quelle ligne ? » Puis aller voir.
- **Les montants** : toute modification de calcul (TVA, timbre, retenue, remise, fidélité, tranches) doit être couverte par un test avec des chiffres réels. Voir [13. Factures et paiements](modules/13-factures-paiements.md).
- **Les droits** : chaque nouvelle route doit dire quels rôles y ont accès. Vérifier qu'un dentiste ne voit que ses propres cas.
- **Les textes** : chaque texte visible doit exister en français et en anglais dans un fichier `dict.*-domain.ts`.
- **Le téléphone** : tester à 375 px de large. Pas de défilement horizontal, boutons assez grands.
- **Une IA dit « c'est corrigé »** : seul le résultat des vérifications et le test à l'écran comptent.

## Ce qu'il ne faut jamais coller dans une IA

- Les valeurs des fichiers `.env` (mots de passe, clés ClicToPay, mot de passe SMTP, secrets JWT).
- Des données de vrais patients ou de vrais dentistes (noms, téléphones, e-mails, photos, scans).
- Une copie (dump) de la base de production.
- Des clés SSH ou l'adresse et les accès du serveur.

Si l'IA a besoin d'un exemple de données, inventer des valeurs de test (« Patient Test », « cabinet.exemple@mail.test »).

> **B tounsi :** Ki el IA t9ollek « sala7tha », ma tsadda9hach toul : lanci tsc, eslint w les tests, w jarrab b yeddek 3al téléphone. W 3omrek ma ta3tiha mot de passe wala données mta3 patients.
