# AGENTS.md

Guide pour les agents IA travaillant sur ce dépôt.

## Contexte du projet

Package de nœuds communautaires n8n, écrit en TypeScript, publié sous le nom
`n8n-nodes-frappe-learning`. Il expose **un nœud**, `Frappe Learning`, qui pilote
[Frappe Learning](https://github.com/frappe/lms) (l'app `lms`, anciennement « Frappe LMS »)
via l'API REST générique de Frappe, complétée par quelques méthodes whitelistées de
`lms.lms.api`.

Ce package fait partie d'une famille de sept : le nœud générique `n8n-nodes-frappe` et les
six nœuds applicatifs `n8n-nodes-frappe-crm`, `-helpdesk`, `-hrms`, `-insights`, `-learning`
et `-lending`. Tous partagent le
**même credential** `frappeApi` et la **même couche transport**, chacun dans sa propre copie —
un import ne franchit pas la frontière d'un package npm. Voir
[docs/CREDENTIALS.md](docs/CREDENTIALS.md) — c'est le document à lire avant de toucher au
credential ou à `GenericFunctions.ts`.

Le dépôt est sous git, `origin` pointant sur
`github.com/tsnaketech/n8n-nodes-frappe-learning`. La CI et la publication npm se déclenchent
depuis GitHub — voir `.github/workflows/`.

## Structure

```
nodes/FrappeLearning/FrappeLearning.node.ts   Nœud : description + boucle execute()
nodes/FrappeLearning/GenericFunctions.ts      Transport Frappe (requête, pagination, erreurs)
nodes/FrappeLearning/types.ts                 Mapping resource n8n → doctype Frappe
nodes/FrappeLearning/descriptions/            Une description par resource + CommonDescription
credentials/FrappeApi.credentials.ts          Credential partagé (siteUrl + apiKey + apiSecret)
icons/frappe-learning.svg                     Icône du nœud
icons/frappe.svg, frappe.dark.svg             Icônes du credential (light/dark)
docs/CREDENTIALS.md                           Architecture du credential partagé
.github/workflows/ci.yml                      lint + build sur PR et push sur main
.github/workflows/publish.yml                 Publication npm avec provenance sur tag *.*.*
```

`tsconfig.json` compile `credentials/**` et `nodes/**` vers `dist/`. Les chemins déclarés
dans `package.json` → `n8n.nodes` / `n8n.credentials` pointent vers `dist/`, pas vers les
sources : **toute création ou renommage de nœud doit être répercuté dans ces deux tableaux**,
sinon n8n ne charge rien et il n'y a aucune erreur explicite.

## Commandes

```bash
npm install
npm run build        # n8n-node build → dist/ (JS compilé + icônes copiées)
npm run build:watch  # tsc --watch
npm run dev          # n8n-node dev (boucle de dev avec n8n)
npm run lint         # n8n-node lint — même commande que la CI
npm run lint:fix
npm run release      # release interactive : lint, build, bump, tag, push → déclenche publish.yml
```

La CI n'exécute que `npm ci`, `npm run lint`, `npm run build`. Il n'y a **aucun test**
dans le dépôt et aucun runner de test configuré ; ne pas inventer `npm test`. Si un
changement mérite d'être vérifié, le faire via `npm run build` puis un chargement réel
dans n8n (voir README, section « Development »).

`npm run lint` sort en succès **sans warning**. Le seul qui apparaissait,
`icon-prefer-themed-variants`, est désactivé ligne à ligne dans le nœud, avec sa
justification en commentaire : l'icône est un fichier unique, et c'est délibéré — le badge
Frappe Learning porte son propre fond vert (`#0e7159`) et tient le contraste sur les deux
thèmes. La règle vérifie seulement qu'`icon` n'est pas une chaîne littérale, sans jamais
comparer les deux fichiers : la forme `{ light, dark }` pointant deux fois le même chemin la
satisferait sans rien changer à l'écran. Ne pas réactiver la règle sans en discuter.

## Conventions de code

- Prettier (`prettier.config.js`) : **tabulations**, largeur 100, guillemets simples,
  points-virgules, virgules finales partout, fins de ligne LF.
- ESLint : config `@n8n/node-cli/eslint`, non personnalisée. Elle impose les règles n8n sur
  le nommage des paramètres, `displayName`, l'ordre **alphabétique** des options et des
  champs de collection, la ponctuation finale des `description` — ces erreurs de lint sont
  des vraies contraintes de la plateforme, ne pas les désactiver avec un commentaire sans
  raison. `npm run lint:fix` en corrige la majorité — lire la mise en garde plus bas
  avant de le lancer.
- TypeScript en `strict`, avec `noUnusedLocals` et `noImplicitReturns` : du code mort ou une
  branche sans `return` casse le build.
- Importer les types depuis `n8n-workflow` en `import type`, et les valeurs
  (`NodeConnectionTypes`, `NodeOperationError`) en import normal.
- Les commentaires expliquent **pourquoi**, pas quoi — en particulier les particularités du
  LMS (tables de référence, champs `fetch_from`, champs pilotés par le serveur) qui ne se
  devinent pas à la lecture.

## Patterns n8n à respecter

- Requêtes HTTP : passer par `frappeApiRequest` / `frappeMethodRequest` de
  `GenericFunctions.ts`, jamais par `fetch`/`axios` directement.
- Boucle sur les items : itérer `this.getInputData()`, renseigner `pairedItem: { item: i }` sur
  chaque sortie, et honorer `this.continueOnFail()` avant de relancer l'erreur.
- Erreurs : `NodeApiError` pour les échecs HTTP (déjà fait par `frappeApiRequest`, qui parse
  `_server_messages`), `NodeOperationError` pour les erreurs de configuration. Ne pas laisser
  remonter une `Error` brute.
- Le nœud expose `usableAsTool: true` (utilisable par les agents IA n8n) — garder les
  `description` et `action` des opérations lisibles, elles servent de doc à l'agent.
- **Le test du credential doit retirer le chemin de SPA, pas seulement le slash final.** Son
  `baseURL` rejoue `normalizeSiteUrl` sous forme d'expression ; la duplication est voulue, un
  credential est chargé sans le nœud et ne peut pas importer le transport. Sans ce retrait, un
  `siteUrl` en `https://site/lms` envoie le test sur `/lms/api/method/...`, que le routeur du
  LMS sert avec sa page HTML en **200** : le test passe au vert avec des clés fausses. Toute
  entrée ajoutée à `SPA_MOUNT_PATHS` doit l'être aussi dans l'expression, et réciproquement.
  À répercuter dans les six packages frères.

## Spécificités Frappe Learning à connaître

- **Préfixes de doctypes non uniformes** : le plan de cours utilise `Course Chapter` et
  `Course Lesson`, **sans** le préfixe `LMS `, alors que tout le reste l'a (`LMS Course`,
  `LMS Batch`…). Les noms exacts sont dans `types.ts`, vérifiés contre
  `github.com/frappe/lms`, répertoire `lms/lms/doctype/`. Se tromper donne un 404 sur
  `/api/resource/...` qui ressemble à un problème de permissions.

- **Le plan de cours vit dans des tables de référence, pas dans les liens retour.**
  C'est le piège central de cette app. `LMS Course.chapters` (table `Chapter Reference`) et
  `Course Chapter.lessons` (table `Lesson Reference`) portent l'appartenance **et** l'ordre.
  Les champs `Course Chapter.course` et `Course Lesson.chapter` ne sont que des liens retour,
  utilisés pour les compteurs et les `fetch_from`. Conséquence : un `POST /api/resource/Course
  Chapter` crée bien le document, mais le chapitre **n'apparaît pas dans le cours**. Le nœud
  route donc ces opérations vers `lms.lms.api` :

  | Opération          | Appel                            | Pourquoi                                                        |
  | ------------------ | -------------------------------- | --------------------------------------------------------------- |
  | Chapter create     | `upsert_chapter`                 | Insère le chapitre **et** sa ligne `Chapter Reference`           |
  | Lesson create      | `create_lesson` puis `PUT`       | Insère la leçon **et** sa `Lesson Reference`, puis remplit       |
  | Chapter delete     | `delete_chapter`                 | Supprime leçons, références, progression, discussions ; réindexe |
  | Lesson delete      | `delete_lesson`                  | Renumérote les leçons restantes du chapitre                     |
  | Course delete      | `delete_course`                  | Délie inscriptions, certificats, quiz, formations…              |
  | Batch delete       | `delete_batch`                   | Délie inscriptions, cours, évaluations, emplois du temps        |

  Ces méthodes appellent `can_modify_course()` / `can_modify_batch()` : un 403 ici vient du
  rôle (`Course Creator`, `Moderator`), pas du credential. `delete_lesson` exige le chapitre
  en paramètre — le nœud le relit sur la leçon plutôt que de le demander à l'utilisateur.

- **Le `name` d'une leçon n'est pas stable — ne jamais le présenter comme un identifiant
  durable.** `Course Lesson` est autonommé `format:{####} {title}` et `create_lesson` insère
  sous le titre générique : la création renvoie `0003 Untitled lesson`, le `PUT` qui suit pose
  le vrai titre mais ne renomme pas le document. Le job planifié quotidien
  `rename_settled_untitled_lessons` (`lms/hooks.py`, `scheduler_events.daily`) réécrit ensuite
  le docname une fois la leçon intouchée depuis 24 h. Vérifié en conditions réelles sur LMS
  2.61.0. Toute évolution qui voudrait « corriger » ce nom au moment du create se battrait
  contre ce job : la bonne réponse est documentaire, pas un `rename_doc` côté nœud.

- **Certificat : REST avec un upsert reproduit côté nœud, et surtout pas
  `save_certificate_details`.** Le create lit d'abord `GET /api/resource/LMS Certificate`
  filtré sur `(member, course)` et fait un `PUT` sur la ligne trouvée, sinon un `POST` : c'est
  la déduplication de la méthode LMS, en quatre lignes. Ne pas la retirer — sans elle, relancer
  un workflow délivre un second certificat au même membre, sans erreur.

  Pourquoi ne pas appeler la méthode, malgré cet upsert intégré : elle finit sur
  `evaluator = get_evaluator(course, batch_name) or frappe.session.user` et ne lit **jamais**
  d'évaluateur dans ses arguments. Dès qu'aucun évaluateur n'est assigné au cours, elle écrit
  donc l'utilisateur d'API dans un champ Link vers `Course Evaluator`, et Frappe répond
  `417 Could not find Evaluator: Administrator`. Constaté en live sur lms 2.61.0 / Frappe
  16.29.0, table `Course Evaluator` vide — la configuration par défaut, pas un cas limite. Le
  passage par `/api/resource` ne coûte aucune permission : `Moderator` et `Batch Evaluator`,
  les deux rôles admis par son `frappe.only_for`, ont tous deux `create` sur `LMS Certificate`,
  au même titre que `System Manager` et `Course Creator`. `evaluator` est donc proposé en
  création comme en mise à jour (plus de `NOT_ACCEPTED_ON_CREATE` dans
  `CertificateDescription.ts`), et `published` suit simplement le défaut du doctype, `0`.

  Deux préconditions vérifiées en live, à ne pas retirer de la doc : `template` doit nommer un
  **Print Format** existant (le LMS n'en livre qu'un, `Certificate` — pas `LMS Certificate`,
  d'où le défaut du champ), et `validate_criteria()` exige que le membre soit déjà inscrit —
  `LMS Batch Enrollment` si `batch_name`, `LMS Enrollment` si `course`. Ce contrôle est dans le
  contrôleur du doctype : il s'applique aussi bien au POST REST qu'à la méthode.

- **Inscriptions : REST direct, et c'est volontaire.** Il existe un
  `lms.lms.utils.enroll_in_batch(batch, payment_name)` whitelisté, mais il code en dur
  `"member": frappe.session.user` : il n'inscrit que l'appelant. Pour un nœud n8n qui inscrit
  un tiers, c'est le mauvais endpoint — il inscrirait le porteur des clés API. L'interface
  d'administration du LMS crée elle aussi les `LMS Batch Enrollment` par l'API resource.

- **Frontière de version : LMS v2.0.** Les deux doctypes d'inscription ont bougé, et un site
  antérieur répond 404 dessus. `LMS Enrollment` s'appelait `LMS Batch Membership`
  (`lms.patches.v2_0.delete_old_enrollment_doctypes`), et `LMS Batch Enrollment` n'existait
  pas du tout : les étudiants d'une formation étaient des lignes d'une table enfant
  `Batch Student` sur `LMS Batch`. C'est l'objet de l'issue frappe/lms#724, fermée le
  2025-02-10 ; `lms.patches.v2_0.migrate_batch_student_data` recopie les lignes puis le
  doctype `Batch Student` est supprimé. Il n'y a donc pas de chemin unique qui couvre les deux
  formes — ce nœud vise v2.0 et au-delà, et c'est à dire dans le README, pas à deviner.

  Côté framework, en revanche, **v15 et v16 sont interchangeables pour ce nœud** : campagne
  rejouée en entier sur Frappe 16.29.0 / lms 2.61.0. `/api/resource` (REST v1) répond toujours,
  à côté de `/api/v2/document` — présent en 15 aussi, mais inutile d'y migrer : la v2 n'y
  fait pas la même chose qu'en 16 (`document_list` y délègue à `frappe.client.get_list`, là
  où la 16 le réécrit sur `frappe.qb.get_query`), `limit_start` /
  `limit_page_length` / `filters` / `or_filters` / `order_by` sont inchangés, et les erreurs
  portent encore `exception`, `exc_type` et `_server_messages` que parse `parseFrappeError`.
  Une seule différence observée : un appel non authentifié à `frappe.auth.get_logged_user`
  renvoyait `200 {"message":"Guest"}` en v15, il lève une `PermissionError` (**403**) en v16.
  La règle `responseSuccessBody` sur `Guest` du credential devient donc inatteignable en v16 :
  la garder quand même, les sites en v15 existent.

  Corollaire moins visible : **un `update` du champ `course` d'un chapitre ne déplace pas la
  ligne `Chapter Reference`.** Il n'y a pas de méthode LMS pour ça (`update_chapter_index` ne
  réordonne qu'au sein d'un même cours). Ne pas prétendre le contraire dans la doc.

- **Champs pilotés par le serveur.** `LMS Enrollment.enforce_server_managed_fields()` remet
  `progress` et `purchased_certificate` à leur valeur stockée pour tout appelant sans rôle
  privilégié : les envoyer est sans effet, ils ne sont donc pas exposés. La progression
  s'obtient en complétant des leçons (`LMS Course Progress`, dont l'`on_update` recalcule le
  pourcentage de l'inscription). Même logique pour `LMS Quiz.total_marks` (somme de la table
  `questions`, `reqd` **et** `read_only`) et pour tout `LMS Quiz Submission`, entièrement
  calculé — d'où les deux resources en lecture seule.

- **Effets de bord des inscriptions.** Créer un `LMS Batch Enrollment` n'est pas un simple
  insert : `validate_course_enrollment()` ouvre une `LMS Enrollment` pour **chaque** cours de
  la formation, `after_insert` envoie l'e-mail de confirmation et ajoute le membre aux classes
  en direct. Et `validate_owner()` exige `Moderator` ou `Batch Evaluator` pour inscrire
  quelqu'un d'autre que soi-même. Un `LMS Enrollment` refuse en plus les doublons, les cours
  non publiés et les cours payants sans paiement encaissé.

- **`fetch_from`** : les champs read-only alimentés depuis un autre doctype (le `course` d'une
  `Course Lesson`, le `member_name` d'une inscription, le `question` d'un rendu d'exercice) ne
  doivent **pas** être exposés — Frappe les écrase de toute façon.

- **Dates et heures.** Frappe stocke des valeurs *naïves*, sans fuseau. La conversion est
  faite par `normalizeDates()` dans le nœud, à partir des sets `DATE_FIELDS` (→ `YYYY-MM-DD`)
  et `TIME_FIELDS` (→ `HH:mm:ss`) : **tout nouveau champ date ou heure doit y être ajouté**,
  sinon il part au format ISO et Frappe le rejette ou le décale. Aucun champ exposé
  aujourd'hui n'est un `Datetime` Frappe — il n'y a donc pas de troisième set, et il faudra en
  créer un si l'on expose `LMS Live Class` ou `LMS Payment`.

- **Tables passées en chaîne.** `instructors` (Table MultiSelect de `Course Instructor`) et
  `courses` (table `Batch Course`) sont `reqd` sur leur parent. Plutôt qu'un `fixedCollection`
  à remplir ligne par ligne, le nœud accepte une liste séparée par des virgules et l'étend via
  `expandLinkTables()` / `LIST_TO_TABLE`. Une valeur vide est **supprimée** et non envoyée en
  `[]`, pour qu'un « Update » n'efface pas une table que l'utilisateur n'a pas touchée. Même
  raisonnement dans `buildQuizQuestions()`.

- **SCORM non exposé, volontairement.** `upsert_chapter` accepte un paquet SCORM, mais exige
  un document `File` déjà téléversé qu'il dézippe côté serveur. Le nœud envoie
  `is_scorm_package: 0` et laisse ces chapitres à l'interface du LMS.

## Attention avec `npm run lint:fix`

L'autofix de `node-param-description-missing-final-period` **casse les descriptions
construites en template literal** : il a déjà remplacé, dans un package frère, une description
`` `... ${hint}` `` par une chaîne littérale tronquée, supprimant l'interpolation au passage —
le build ne le voit pas, seul `noUnusedLocals` a signalé le paramètre devenu inutilisé. Ce
dépôt en compte 13. Après un `lint:fix`, relire le diff des fichiers `descriptions/` plutôt
que de le supposer sûr.

## Sélecteurs (champs Link)

Aucun champ pointant vers un autre enregistrement Frappe n'est en texte libre. Cinq blocs
portent ce mécanisme dans `FrappeLearning.node.ts` :

| Bloc | Rôle |
| --- | --- |
| `searchIn` | recherche paginée dans un doctype, filtrage côté Frappe |
| `searchDocuments` | le champ **Document** ; résout le doctype depuis le paramètre `resource` |
| `linkSearch(doctype, titleField?)` | fabrique une recherche pour un champ Link |
| `linkOptions(doctype, { filters?, labelField? })` | fabrique une liste déroulante |
| `unwrapResourceLocators` | déballe les locators d'une collection avant l'envoi |

**Ces blocs sont identiques au caractère près dans les six packages applicatifs**, au même
titre que le transport (règle n°0) : une correction ici se reporte partout.

### À ne pas casser

- **`documentId` est un `resourceLocator`.** Le lire sans `{ extractValue: true }` renvoie
  `{ __rl, mode, value }` et Frappe reçoit `[object Object]` dans l'URL. Même chose pour tout
  champ Link exposé au premier niveau.
- **Les locators d'une collection ne sont pas déballés par n8n.**
  `getNodeParameter('additionalFields', i)` rend les objets bruts : passer par
  `unwrapResourceLocators` avant de construire le corps. n8n ne déballe que si l'on adresse le
  paramètre par son chemin exact, ce qui imposerait un appel par champ.
- **Une méthode `listSearch` ignore quel champ l'a appelée.** D'où une méthode liée par doctype
  cible, produite par la fabrique — et non une méthode générique.

### Choisir entre recherche et liste déroulante

Le critère est la **nature** du doctype, pas son nombre de lignes actuel : `Address` ou
`Project` peuvent être vides sur un site de test et sans limite en production.

- **Recherche** pour ce que l'activité alimente : personnes, documents transactionnels, et les
  listes ISO volumineuses (`Country`, 250 lignes).
- **Liste déroulante** pour ce qu'un administrateur maintient. `Currency` y entre grâce au
  filtre `enabled = 1`, qui ramène ~150 lignes à une poignée.

### Champ titre : se lire, jamais se deviner

Lire **`title_field` et `autoname`** dans `/api/resource/DocType/<nom>` avant de renseigner
`TITLE_FIELD_BY_RESOURCE` ou l'argument `titleField`. Quand l'`autoname` est `field:x` ou
`format:{####} {title}`, le `name` porte déjà le libellé et en ajouter un le répète
(« 0002 Introduction — Introduction »).

Les deux fabriques retombent sur `name` seul si Frappe refuse le champ, donc **une erreur ici
ne casse rien et ne se voit pas** : elle se contrôle sur des données réelles, pas au jugé.

### Détecter un champ Link

Se fier à ce que le doctype **déclare**, pas au libellé des descriptions du nœud. Un comptage
fondé sur la mention « Link to » avait manqué 16 champs sur le seul package HRMS. Penser aussi
aux **Custom Fields** : ils n'apparaissent pas dans `DocType.fields` et se lisent séparément
via le doctype `Custom Field`.

### `REQUIRED_ON_CREATE` a une source unique

La liste des champs exposés au premier niveau à la création est déclarée **dans le fichier de
description** de la ressource et exportée (`COURSE_REQUIRED_ON_CREATE`, etc.) ; le nœud
l'importe pour composer son `Record`. Ne pas la réécrire dans le nœud : les deux copies
existaient et avaient déjà divergé.

### Contrainte ESLint sur les listes dynamiques

Un champ `type: 'options'` alimenté par `loadOptionsMethod` impose un `displayName` suffixé
« Name or ID » et une `description` strictement égale au texte « Choose from the list, or
specify an ID using an expression ». Aucune précision métier ne peut y rester : sa place est
dans le README.

## Documentation

Quatre READMEs traduits (`README.md`, `.fr.md`, `.es.md`, `.de.md`). Un changement visible par
l'utilisateur (nouvelle opération, nouveau credential, prérequis) doit être répercuté dans
**les quatre**, sinon les traductions divergent silencieusement.

`docs/CREDENTIALS.md` est écrit pour toute la famille de nœuds Frappe : y ajouter un nœud
consommateur quand il arrive, et ne jamais y dupliquer le contenu du README.

## GitHub Actions

Les workflows GitHub Actions doivent toujours utiliser des versions existantes et stables
des actions officielles. **Ne jamais inventer ou supposer une version majeure.**

- Vérifier la dernière version disponible avant de modifier un workflow.
- Préférer un tag de version (`@v4`, `@v5`, etc.) ou, idéalement, un commit SHA lorsque la
  reproductibilité ou la sécurité est importante.
- Si la version n'est pas certaine, consulter le dépôt officiel de l'action plutôt que de
  la deviner.

## Publication

`publish.yml` se déclenche sur un tag `*.*.*` et publie sur npm avec provenance
(exigence n8n depuis mai 2026). Nécessite `@n8n/node-cli` ≥ 0.23.0. Ne pas publier
manuellement (`npm publish`) : cela produit un package sans attestation de provenance,
que n8n refusera.
