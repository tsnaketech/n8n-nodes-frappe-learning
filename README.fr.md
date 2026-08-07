# n8n-nodes-frappe-learning

Package de nœuds communautaires n8n pour [Frappe Learning](https://frappe.io/learning) (l'app `lms`, anciennement « Frappe LMS »). Il permet de lire et d'écrire les cours, chapitres, leçons, formations, inscriptions, quiz, exercices et certificats depuis vos workflows n8n.

[n8n](https://n8n.io/) est une plateforme d'automatisation de workflows sous [licence fair-code](https://docs.n8n.io/reference/license/).

Autres langues : [English](README.md) · [Español](README.es.md) · [Deutsch](README.de.md)

[Installation](#installation)
[Credentials](#credentials)
[Opérations](#opérations)
[Utilisation](#utilisation)
[Compatibilité](#compatibilité)
[Ressources](#ressources)
[Historique des versions](#historique-des-versions)
[Développement](#développement)

## Installation

Suivez le [guide d'installation](https://docs.n8n.io/integrations/community-nodes/installation/) de la documentation n8n sur les nœuds communautaires, en utilisant `n8n-nodes-frappe-learning` comme nom de package.

**Auto-hébergé, via l'interface n8n** — allez dans **Settings > Community nodes > Install**, saisissez `n8n-nodes-frappe-learning` et validez.

**Auto-hébergé, manuellement :**

```bash
cd ~/.n8n/custom
npm install n8n-nodes-frappe-learning
```

Redémarrez n8n, puis cherchez « Frappe Learning » dans le panneau des nœuds.

## Credentials

Ce package utilise un seul type de credential, **Frappe API** (`frappeApi`) — le *même* que celui des nœuds Frappe CRM, Frappe Helpdesk, Frappe HR, Frappe Insights et Frappe Lending. S'il est déjà configuré, le nœud Frappe Learning peut le sélectionner directement.

### Générer les clés API dans Frappe

1. Sur votre site Frappe, ouvrez l'utilisateur au nom duquel n8n doit agir (`/app/user`).
2. Descendez jusqu'à **Settings > API Access** et cliquez sur **Generate Keys**.
3. Copiez l'**API Secret** — il n'est affiché qu'une fois — ainsi que l'**API Key** visible sur la fiche utilisateur.

Le nœud agit **en tant que cet utilisateur** : il hérite de ses rôles et de ses permissions. Si un appel échoue sur une erreur de permission, vérifiez les rôles sur le doctype plutôt que le credential.

### Renseigner le credential

| Champ      | Exemple                        | Notes                                                              |
| ---------- | ------------------------------ | ------------------------------------------------------------------ |
| Site URL   | `https://mon-site.frappe.cloud` | Racine du site. Un `/lms` ou un `/` final est retiré automatiquement |
| API Key    | `a1b2c3d4e5f6g7h`              |                                                                    |
| API Secret | `s1e2c3r4e5t6`                 | Stocké chiffré par n8n                                             |

Les requêtes sont authentifiées par le header `Authorization: token {apiKey}:{apiSecret}`. Utilisez **Test** pour valider la connexion : l'appel vise `/api/method/frappe.auth.get_logged_user` à la racine du site et échoue sur un `401`, un `403`, ou une réponse `Guest`.

Coller l'URL affichée par le navigateur, `https://mon-site.frappe.cloud/lms`, convient : les chemins de SPA (`/lms`, `/crm`, `/helpdesk`, `/hr`, `/insights`, `/app`…) sont retirés, par le nœud **et** par le test du credential. Ce dernier point compte — le routeur du LMS sert sa propre page HTML en `200` pour tout ce qui est sous `/lms`, si bien qu'un test visant `/lms/api/method/...` reviendrait au vert quelle que soit la valeur des clés.

### Les rôles dont vous aurez besoin

Le nœud hérite des rôles de l'utilisateur dont vous avez généré les clés :

| Ce que vous voulez faire                                | Rôle Frappe                                    |
| ------------------------------------------------------- | ---------------------------------------------- |
| Lire les cours publiés et sa propre progression         | `LMS Student`                                  |
| Créer ou modifier cours, chapitres, leçons, quiz        | `Course Creator` ou `Moderator`                |
| Inscrire **quelqu'un d'autre** dans une formation       | `Moderator` ou `Batch Evaluator`               |
| Supprimer un cours, un chapitre ou une leçon            | Auteur du cours, instructeur, ou `Moderator`   |
| Émettre un certificat                                   | `Batch Evaluator`, `Moderator`, `Course Creator` ou `System Manager` |

### Un seul credential pour tous les nœuds Frappe

`frappeApi` n'est volontairement **pas** spécifique au LMS. Frappe authentifie un *utilisateur sur un site*, pas une application : la même clé API fonctionne pour Frappe Learning, Frappe CRM, Frappe Helpdesk, Frappe HR, Frappe Insights et Frappe Lending, qui vivent sur le même site et partagent le même endpoint `/api`.

Créez un credential par *site* (« Frappe – prod », « Frappe – recette »), pas par application. Voir [docs/CREDENTIALS.md](docs/CREDENTIALS.md) pour l'architecture complète, la liste des nœuds consommateurs et les rôles Frappe que chaque opération demande.

## Opérations

| Resource              | Doctype Frappe              | Opérations                                          |
| --------------------- | --------------------------- | --------------------------------------------------- |
| Course                | `LMS Course`                | Create, Get, Get Many, Update, Delete               |
| Chapter               | `Course Chapter`            | Create, Get, Get Many, Update, Delete               |
| Lesson                | `Course Lesson`             | Create, Get, Get Many, Update, Delete               |
| Batch                 | `LMS Batch`                 | Create, Get, Get Many, Update, Delete               |
| Course Enrollment     | `LMS Enrollment`            | Create, Get, Get Many, Update, Delete               |
| Batch Enrollment      | `LMS Batch Enrollment`      | Create, Get, Get Many, Update, Delete               |
| Quiz                  | `LMS Quiz`                  | Create, Get, Get Many, Update, Delete               |
| Quiz Submission       | `LMS Quiz Submission`       | Get, Get Many — lecture seule                       |
| Assignment            | `LMS Assignment`            | Create, Get, Get Many, Update, Delete               |
| Assignment Submission | `LMS Assignment Submission` | Create, Get, Get Many, Update, Delete, **Evaluate** |
| Certificate           | `LMS Certificate`           | Create, Get, Get Many, Update, Delete               |
| Course Progress       | `LMS Course Progress`       | Get, Get Many — lecture seule                       |

La plupart des opérations passent par l'API REST standard de Frappe, `/api/resource/{doctype}`, en `GET`, `POST`, `PUT` et `DELETE`. Six d'entre elles font exception — voir [Le plan de cours n'est pas ce que vous croyez](#le-plan-de-cours-nest-pas-ce-que-vous-croyez) ci-dessous.

Les noms de doctypes ont été vérifiés contre [github.com/frappe/lms](https://github.com/frappe/lms) (`lms/lms/doctype/`).

> **Attention aux préfixes.** Ils ne sont pas uniformes. Le plan de cours utilise `Course Chapter` et `Course Lesson` — **sans** le préfixe `LMS ` — alors que tout le reste l'a (`LMS Course`, `LMS Batch`, …). Se tromper donne un 404 qui ressemble à un problème de permissions.

> **Ce nœud vise Frappe Learning v2.0 et au-delà.** Les deux doctypes d'inscription ont bougé dans cette version, et un site antérieur répond 404 dessus. `LMS Enrollment` s'appelait `LMS Batch Membership`. `LMS Batch Enrollment` n'existait pas du tout : les étudiants d'une formation étaient des lignes d'une table enfant `Batch Student` sur `LMS Batch` — c'est l'objet de l'[issue frappe/lms#724](https://github.com/frappe/lms/issues/724), qui demandait un doctype à part « comme Course Enrolment », et `lms.patches.v2_0.migrate_batch_student_data` recopie les anciennes lignes avant que `Batch Student` soit supprimé. Les deux formes ne peuvent pas être servies par un même chemin : le nœud ne gère que l'actuelle.

### Le plan de cours n'est pas ce que vous croyez

C'est le point à lire avant d'automatiser Frappe Learning.

La structure d'un cours vit dans des **tables de référence enfants**, et non dans les liens retour auxquels on s'attendrait :

- `LMS Course.chapters` est une table de lignes `Chapter Reference`. Elle porte à la fois *quels* chapitres appartiennent au cours et *dans quel ordre*.
- `Course Chapter.lessons` est une table de lignes `Lesson Reference`, même principe pour les leçons.
- Les champs `Course Chapter.course` et `Course Lesson.chapter` ne sont que des liens retour, utilisés pour les compteurs et les `fetch_from`.

Un simple `POST /api/resource/Course Chapter` crée donc bien le document — et le chapitre **n'apparaît toujours pas dans le cours**. Le supprimer par `DELETE /api/resource/...` laisse le plan pointer vers un document qui n'existe plus, ou échoue franchement sur un `LinkExistsError`.

Le nœud route donc six opérations vers des méthodes whitelistées de `lms.lms.api` :

| Opération      | Appelle                       | Pourquoi                                                             |
| -------------- | ----------------------------- | -------------------------------------------------------------------- |
| Chapter create | `upsert_chapter`              | Insère le chapitre **et** sa ligne `Chapter Reference`               |
| Lesson create  | `create_lesson`, puis `PUT`   | Insère la leçon **et** sa `Lesson Reference`, puis la remplit        |
| Chapter delete | `delete_chapter`              | Supprime leçons, références, progression, discussions ; réindexe     |
| Lesson delete  | `delete_lesson`               | Renumérote les leçons restantes du chapitre                          |
| Course delete  | `delete_course`               | Délie inscriptions, certificats, quiz, formations…                   |
| Batch delete   | `delete_batch`                | Délie inscriptions, cours, évaluations, emplois du temps             |

Ces méthodes appellent `can_modify_course()` / `can_modify_batch()` : un 403 ici vient du rôle — `Course Creator`, `Moderator`, ou être instructeur du cours — pas du credential. `delete_lesson` a besoin du chapitre en paramètre ; le nœud le relit sur la leçon pour ne pas vous le faire saisir deux fois.

Une limite à énoncer clairement : **modifier le champ `course` d'un chapitre ne le déplace pas d'un cours à l'autre.** La ligne `Chapter Reference` reste où elle est, et aucune méthode du LMS ne permet de la déplacer (`update_chapter_index` ne réordonne qu'au sein d'un même cours). Supprimez et recréez le chapitre.

Les chapitres SCORM ne sont pas exposés non plus : `upsert_chapter` accepte un paquet SCORM, mais exige un document `File` déjà téléversé qu'il dézippe côté serveur. Créez-les depuis l'interface du LMS.

### Resources en lecture seule, volontairement

**Quiz Submission** est calculé de bout en bout par le LMS quand un étudiant envoie ses réponses : il en déduit `score`, `percentage` et la table `result`, et récupère `score_out_of` et `passing_percentage` sur le quiz. Tous les champs écrivables sont soit dérivés, soit issus de la correction ; en créer un à la main enregistrerait un résultat que personne n'a passé.

**Course Progress** est un piège plutôt qu'une fonctionnalité : son `on_update` recalcule le pourcentage `progress` de l'`LMS Enrollment` correspondante, et le LMS avance `current_lesson` dans la même transaction. Écrire des lignes directement désynchronise la progression de l'apprenant. La manière supportée de marquer une leçon comme faite est l'action de l'étudiant lui-même, ou `lms.lms.api.mark_lesson_progress`. Le lire, en revanche, est réellement utile : un **Get Many** filtré sur `course` et `member` donne le détail derrière le pourcentage affiché sur l'inscription.

Pour la même raison, certains champs ne sont pas exposés sur les resources écrivables. `LMS Enrollment.progress` et `purchased_certificate` sont remis à leur valeur stockée par `enforce_server_managed_fields()` pour tout appelant sans rôle privilégié : les envoyer est sans effet. `LMS Quiz.total_marks` est `reqd` **et** `read_only` : c'est la somme de la table `questions`.

### Les inscriptions ont des effets de bord

Créer une **Batch Enrollment** n'est pas un simple insert. En une seule requête, Frappe Learning :

1. vérifie que vous en avez le droit — `validate_owner()` exige `Moderator` ou `Batch Evaluator` pour inscrire quelqu'un d'autre que soi-même, indépendamment des permissions du doctype ;
2. refuse les doublons, les formations complètes (`seat_count`), les formations restreintes (`allow_self_enrollment` inactif) et les formations payantes sans paiement encaissé ;
3. ouvre une `LMS Enrollment` pour **chaque cours** de la formation ;
4. envoie l'e-mail de confirmation et ajoute le membre aux classes en direct de la formation.

Mettez `Confirmation Email Sent` à vrai dès la création si vous voulez supprimer l'e-mail de l'étape 4.

Il existe une méthode whitelistée `lms.lms.utils.enroll_in_batch`, que le nœud n'utilise volontairement pas : elle code en dur `member = frappe.session.user` et inscrirait donc le porteur des clés API plutôt que la personne visée. Créer le document par REST est d'ailleurs ce que fait l'interface d'administration du LMS.

Une **Enrollment** simple a ses propres garde-fous : pas de doublon pour un même membre et un même cours, pas de cours non publié, pas de cours payant sans paiement encaissé, et rien du tout si le cours a `disable_self_learning` — sauf si vous détenez un rôle privilégié.

### Options de « Get Many »

| Option             | Correspond à                    | Notes                                                            |
| ------------------ | ------------------------------- | ---------------------------------------------------------------- |
| Return All         | pagine `limit_start` tout seul  | Récupère 100 enregistrements par requête jusqu'à la dernière page |
| Limit              | `limit_page_length`             | Utilisé quand Return All est inactif                              |
| Offset             | `limit_start`                   | Ignoré quand Return All est actif                                 |
| Fields             | `fields`                        | Séparés par des virgules, ou tableau JSON. Défaut `["*"]`         |
| Filters (JSON)     | `filters`                       | Syntaxe de filtres Frappe                                         |
| Or Filters (JSON)  | `or_filters`                    | Même syntaxe, combinée en OU                                      |
| Sort Field / Order | `order_by`                      | par ex. `modified desc`                                           |

Frappe ne renvoie que la colonne `name` quand `fields` n'est pas précisé : le nœud met donc `["*"]` par défaut pour vous donner le document complet.

Les filtres acceptent les deux formes Frappe — un objet pour une égalité simple, ou un tableau de triplets pour les opérateurs :

```json
{ "published": 1 }
```

```json
[["start_date", ">=", "2026-01-01"], ["published", "=", 1]]
```

### Identifiants de documents

Le champ `name` de Frappe est ce que prend chaque opération sur un document unique, et Frappe Learning nomme ses documents de quatre façons différentes :

| Resource                          | Ressemble à                  | Règle de nommage                    |
| --------------------------------- | ---------------------------- | ----------------------------------- |
| Course, Batch, Quiz               | `python-pour-debutants`      | Slug généré depuis le titre         |
| Chapter, Lesson                   | `0001 Introduction`          | Compteur suivi du titre             |
| Assignment, Assignment Submission | `ASG-00001`, `ASG-SUB-00001` | Série                               |
| Enrollment, Certificate, …        | `a1b2c3d4e5`                 | Hash aléatoire                      |

Vous n'avez presque jamais à les saisir : le champ **Document** interroge le site et affiche l'identifiant à côté d'un libellé lisible — une inscription apparaît sous la forme `a1b2c3d4e5 — Jane Smith`. Un **Get Many** filtré, par exemple `[["member","=","etudiant@example.com"],["course","=","python-pour-debutants"]]`, reste la façon d'en retrouver un depuis une expression.

### Dates et heures

Frappe stocke des valeurs **naïves**, sans fuseau horaire. Le nœud convertit les valeurs qui en portent un — ce que produit le sélecteur de date n8n, par ex. `2026-01-12T09:00:00+01:00` ou `...Z` — vers le **fuseau du workflow n8n**, et laisse passer inchangées celles qui n'en ont déjà pas.

Les champs `Date` partent en `YYYY-MM-DD`. Les champs `Time` (`Start Time`, `End Time` d'une formation) partent en `HH:mm:ss` ; un `9:00` nu est complété en `09:00:00`. Les heures d'une formation sont interprétées dans son propre champ `Timezone`, ce qui explique que ce champ soit obligatoire.

En pratique : gardez le même fuseau pour votre workflow n8n et pour votre site Frappe.

### Gestion des erreurs

Frappe rapporte ses erreurs dans un champ `_server_messages` qui contient du JSON encodé *dans* du JSON, souvent avec du balisage HTML. Le nœud le déballe et remonte le message réel : vous obtenez `Student is already enrolled in this course.` plutôt que `Request failed with status code 417`. Il se rabat sur le champ `exception`, puis sur le code HTTP.

Les réponses `401` et `403` portent une indication supplémentaire qui pointe vers le rôle Frappe plutôt que vers le credential, parce que c'est presque toujours la cause.

## Utilisation

Chaque exemple ci-dessous est un nœud que vous pouvez coller dans un workflow n8n. Remplacez le bloc `credentials` par le vôtre.

### Champs Link

Les champs qui pointent vers un autre enregistrement Frappe sont des sélecteurs, plus du texte
libre. Deux formes, choisies selon ce que contient le doctype visé :

- **Une liste cherchable** pour tout ce que l'activité alimente — cours, formations, leçons,
  membres. Le filtrage se fait côté Frappe, par pages de 50, et la liste affiche un libellé lisible
  à côté de l'identifiant : `python-for-beginners — Python pour débutants`. Chacun garde un onglet
  **By Name** pour une valeur littérale ou une expression.
- **Une liste déroulante** pour les doctypes de configuration qu'un administrateur maintient —
  catégories, sources, devises. n8n les libelle `… Name or ID`.

Un sélecteur ne bloque jamais : si la liste ne peut pas être lue, le mode manuel accepte toujours
l'identifiant. À noter, un champ cherchable est stocké sous la forme
`{ "__rl": true, "mode": …, "value": … }`, d'où son écriture complète dans les exemples.


### Course — create

```json
{
	"parameters": {
		"resource": "course",
		"operation": "create",
		"title": "Python pour débutants",
		"short_introduction": "Apprenez Python de zéro, aucune expérience requise.",
		"description": "<p>Variables, structures de contrôle, fonctions et un projet final.</p>",
		"instructors": "formateur@acme.io,assistante@acme.io",
		"additionalFields": {
			"category": "Programmation",
			"tags": "python,débutant",
			"published": true,
			"enable_certification": true,
			"card_gradient": "Blue"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Créer un cours",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

`title`, `short_introduction`, `description` et `instructors` sont les quatre champs que le doctype déclare `reqd`. **Instructors** est une liste d'e-mails d'utilisateurs Frappe séparés par des virgules ; le nœud l'étend lui-même en table enfant `Course Instructor`.

Le `name` du nouveau cours est un slug dérivé du titre (`python-pour-debutants`) — lisez-le dans la sortie du nœud, ne le supposez pas.

`published` compte plus qu'il n'y paraît : le LMS refuse d'inscrire quiconque à un cours non publié, sauf si l'appelant détient un rôle privilégié.

### Chapter — create

```json
{
	"parameters": {
		"resource": "chapter",
		"operation": "create",
		"course": {
			"__rl": true,
			"mode": "name",
			"value": "python-pour-debutants"
		},
		"title": "Prise en main"
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Ajouter un chapitre",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Celle-ci passe par `lms.lms.api.upsert_chapter`, pas par `POST /api/resource` : le chapitre atterrit donc dans le plan de cours, et pas seulement en base. Il est ajouté à la fin du plan.

### Lesson — create

```json
{
	"parameters": {
		"resource": "lesson",
		"operation": "create",
		"chapter": {
			"__rl": true,
			"mode": "name",
			"value": "0001 Prise en main"
		},
		"title": "Les variables et les types",
		"additionalFields": {
			"body": "## Les variables\n\nUne variable est un nom lié à une valeur.",
			"include_in_preview": true,
			"youtube": "dQw4w9WgXcQ"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Ajouter une leçon",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Deux allers-retours sous le capot : `create_lesson` ajoute une leçon brouillon et sa ligne `Lesson Reference` de façon atomique, puis le nœud `PUT` vos champs dessus. `course` n'est pas exposé — le doctype le récupère depuis le chapitre.

> **L'identifiant de leçon renvoyé n'est pas durable.** `Course Lesson` est autonommé `format:{####} {title}`, et `create_lesson` insère sous le titre générique : la leçon revient donc en `0003 Untitled lesson` même si le `PUT` qui suit pose le vrai titre — renommer un document n'est pas une mise à jour de champ. Un job planifié **quotidien**, `rename_settled_untitled_lessons`, réécrit ensuite le docname en `0003 Votre titre` dès que la leçon est restée intouchée 24 h. Un workflow qui mémorise le `name` renvoyé et le réutilise le lendemain récoltera un 404. Mémorisez plutôt le `title` (ou le chapitre et l'index) et résolvez la leçon via **Get Many** au moment voulu.

Notez les deux champs de contenu. **Body (Markdown)** est le champ historique, rendu quand l'autre est vide. **Content (EditorJS JSON)** est ce que l'éditeur actuel du LMS écrit, de la forme `{"blocks": [...]}` ; il est nettoyé côté serveur, donc un JSON invalide est silencieusement ignoré et non rejeté. Utilisez le Markdown, sauf si vous reproduisez la sortie de l'éditeur.

### Batch — create

```json
{
	"parameters": {
		"resource": "batch",
		"operation": "create",
		"title": "Python — janvier 2026",
		"description": "Six séances du soir, en direct.",
		"batch_details": "<p>Mardis et jeudis, 18h00–20h00 CET.</p>",
		"instructors": "formateur@acme.io",
		"start_date": "2026-01-12",
		"end_date": "2026-02-13",
		"start_time": "18:00:00",
		"end_time": "20:00:00",
		"timezone": "Europe/Paris",
		"additionalFields": {
			"courses": "python-pour-debutants",
			"medium": "Online",
			"seat_count": 20,
			"allow_self_enrollment": true,
			"published": true,
			"certification": true
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Créer une formation",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Neuf champs obligatoires, ce qui est inhabituel — le contrôleur `LMS Batch` appelle `_validate_mandatory()` en tête de `validate()`, donc le « créer à vide, remplir ensuite » habituel n'est pas disponible ici.

**Courses** est séparé par des virgules comme Instructors, et étendu en table `Batch Course`. C'est ce qui rend l'inscription à une formation utile : inscrire un étudiant à la formation l'inscrit à chacun de ces cours.

Le LMS valide que `end_date` n'est pas antérieure à `start_date`, et que `start_time` est strictement avant `end_time`.

### Batch Enrollment — create

```json
{
	"parameters": {
		"resource": "batchEnrollment",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "etudiant@example.com"
		},
		"batch": {
			"__rl": true,
			"mode": "name",
			"value": "python-janvier-2026"
		},
		"additionalFields": {
			"source": "Site web"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Inscrire un étudiant",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

C'est l'opération la plus utile du nœud, et celle qui a le plus d'effets de bord — voir [Les inscriptions ont des effets de bord](#les-inscriptions-ont-des-effets-de-bord). Elle demande `Moderator` ou `Batch Evaluator` pour inscrire quelqu'un d'autre que soi-même.

### Course Enrollment — create

Inscription à un seul cours, sans formation :

```json
{
	"parameters": {
		"resource": "courseEnrollment",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "etudiant@example.com"
		},
		"course": {
			"__rl": true,
			"mode": "name",
			"value": "python-pour-debutants"
		},
		"additionalFields": {
			"member_type": "Student",
			"role": "Member"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Inscrire à un cours",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

`progress` n'est pas exposé : le serveur en est propriétaire. Relisez-le avec un **Get Many** une fois des leçons complétées.

### Quiz — create

```json
{
	"parameters": {
		"resource": "quiz",
		"operation": "create",
		"title": "Quiz sur les variables",
		"passing_percentage": 60,
		"additionalFields": {
			"questions": {
				"question": [
					{ "question": "LMS-QST-00001", "marks": 2 },
					{ "question": "LMS-QST-00002", "marks": 3 }
				]
			},
			"max_attempts": 2,
			"shuffle_questions": true,
			"show_answers": true,
			"duration": "00:15:00"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Créer un quiz",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Chaque ligne de **Questions** pointe vers un enregistrement `LMS Question` existant — le nœud ne crée pas les questions elles-mêmes. `total_marks` n'est pas exposé : le LMS somme la colonne `marks`.

En **Update**, une collection Questions vide est *supprimée* plutôt qu'envoyée en `[]` : vous ne pouvez donc pas vider par accident un quiz que vous vouliez simplement renommer. Pour changer réellement la liste de questions, fournissez la nouvelle liste complète.

### Assignment Submission — evaluate

```json
{
	"parameters": {
		"resource": "assignmentSubmission",
		"operation": "evaluate",
		"documentId": {
			"__rl": true,
			"mode": "name",
			"value": "ASG-SUB-00001"
		},
		"status": "Pass",
		"evaluationOptions": {
			"comments": "<p>Solution propre. Attention au cas limite de l'entrée vide.</p>",
			"evaluator": {
				"__rl": true,
				"mode": "name",
				"value": "formateur@acme.io"
			}
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Corriger un exercice",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Un rendu est un document ordinaire, pas un document soumissible : la correction est une simple mise à jour de champs — aucun `docstatus` à gérer, et vous pouvez recorriger librement. Le statut vaut `Pass`, `Fail`, `Not Graded` ou `Not Applicable` ; les exercices dont `grade_assignment` est inactif restent à `Not Applicable`.

### Certificate — create

```json
{
	"parameters": {
		"resource": "certificate",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "etudiant@example.com"
		},
		"issue_date": "2026-02-14",
		"template": "Certificate",
		"additionalFields": {
			"course": {
				"__rl": true,
				"mode": "name",
				"value": "python-pour-debutants"
			},
			"batch_name": {
				"__rl": true,
				"mode": "name",
				"value": "python-janvier-2026"
			},
			"expiry_date": "2029-02-14",
			"published": true
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Émettre un certificat",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

**Ici, créer veut dire upsert.** Avant d'insérer, le nœud cherche un certificat sur le même couple `(member, course)` et réécrit celui-là s'il existe : relancer le workflow n'émet donc pas un second certificat au même membre. C'est le comportement de `lms.lms.api.save_certificate_details`, la méthode qu'utilise le front-end du LMS, reproduit sur `/api/resource`.

> **Pourquoi ne pas appeler `save_certificate_details` directement ?** Parce qu'elle est inutilisable depuis un compte d'automatisation sur la plupart des sites. Son dernier geste avant d'enregistrer est `evaluator = get_evaluator(course, batch_name) or frappe.session.user`, et elle ne lit jamais l'évaluateur dans ses arguments. Dès que le cours n'a pas d'évaluateur assigné, elle écrit donc *votre utilisateur d'API* dans un champ qui est un lien vers `Course Evaluator` — et Frappe répond `417 Could not find Evaluator: <utilisateur>`, puisqu'un compte d'API n'est pas un évaluateur de cours. Passer par `/api/resource` ne coûte rien en permissions : `Moderator` et `Batch Evaluator`, les deux rôles que la méthode laisse passer, ont tous deux `create` sur `LMS Certificate`, aux côtés de `System Manager` et `Course Creator`.

L'écriture étant ordinaire, `evaluator` est proposé en création comme en mise à jour. Laissé vide, le certificat n'a simplement pas d'évaluateur ; renseignez-y le `name` d'un enregistrement `Course Evaluator` — l'e-mail de l'évaluateur — pour signer le certificat.

`template` est un lien vers un **Print Format**, le document qui décide de la mise en page du certificat. Frappe Learning en livre exactement un, nommé `Certificate`, qui est la valeur par défaut ici. Notez que le champ de la formation s'appelle `batch_name`, pas `batch`.

**Le membre doit déjà être inscrit.** `validate_criteria()` vérifie l'inscription avant d'émettre : avec `batch_name`, il faut une `LMS Batch Enrollment` sur cette formation ; avec `course`, une `LMS Enrollment` sur ce cours — la formation l'emporte si les deux sont fournis. Sans cela, l'émission échoue sur « Certification cannot be issued as the member is not enrolled in this course. » Placez donc un **Course Enrollment — create** en amont dans le workflow. À noter aussi : `course` et `batch_name` figurent dans les *Additional Fields* sans être réellement facultatifs — seul un `Moderator`, `Course Creator` ou `Batch Evaluator` peut émettre un certificat rattaché à ni l'un ni l'autre.

### Course Progress — get many

Toutes les leçons qu'un étudiant a complétées sur un cours :

```json
{
	"parameters": {
		"resource": "courseProgress",
		"operation": "getAll",
		"returnAll": true,
		"options": {
			"fields": "name,member,course,chapter,lesson,status,creation",
			"filters": "[[\"course\",\"=\",\"python-pour-debutants\"],[\"member\",\"=\",\"etudiant@example.com\"],[\"status\",\"=\",\"Complete\"]]",
			"sortField": "creation",
			"sortOrder": "asc"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Progression de l'étudiant",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Trier par `creation` croissant donne l'ordre dans lequel l'étudiant a réellement parcouru le cours, ce que l'ordre du plan ne dira pas.

### Delete

N'importe quelle resource écrivable, à partir de son identifiant de document :

```json
{
	"parameters": {
		"resource": "course",
		"operation": "delete",
		"documentId": {
			"__rl": true,
			"mode": "name",
			"value": "python-pour-debutants"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Supprimer un cours",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Compte Frappe" } }
}
```

Le nœud sort `{ "success": true, "doctype": "LMS Course", "name": "python-pour-debutants" }`.

Supprimer un cours, une formation, un chapitre ou une leçon est **en cascade**, parce que c'est la seule façon dont ça fonctionne dans Frappe Learning : `delete_course` retire les inscriptions, lignes de progression, certificats, avis et chapitres rattachés, et délie ses quiz et exercices plutôt que de supprimer le travail corrigé. Ce n'est pas un ajout du nœud — c'est ce que fait le LMS lui-même depuis son interface. Il n'y a pas d'annulation.

## Compatibilité

Testé avec n8n 2.x et Frappe Framework v15 et v16, avec Frappe Learning (`lms`). **Frappe Learning v2.0 ou plus récent est requis**, à cause des doctypes d'inscription décrits plus haut.

Frappe v16 ne change rien de ce sur quoi le nœud s'appuie : `/api/resource` (l'API REST v1) répond toujours, à côté de `/api/v2/document` (présent en 15 également) ; `limit_start` / `limit_page_length` / `filters` / `or_filters` / `order_by` se comportent comme avant ; et les erreurs portent toujours `exception`, `exc_type` et `_server_messages`. Une différence mérite d'être connue quand un credential échoue : un appel non authentifié à `frappe.auth.get_logged_user` renvoyait `200 {"message":"Guest"}` en v15, là où v16 lève une `PermissionError` et répond **403** — des clés fausses donnent **401** dans les deux cas.

Au-delà des endpoints REST standard `/api/resource`, le nœud appelle six méthodes whitelistées de `lms.lms.api` : `upsert_chapter`, `create_lesson`, `delete_chapter`, `delete_lesson`, `delete_course` et `delete_batch`. Elles font partie de l'API front-end du LMS lui-même : elles suivent donc sa version, pas celle du framework — une release `lms` beaucoup plus ancienne peut ne pas avoir `upsert_chapter`, et c'est là que la création de chapitre échouerait d'abord.

L'app `payments` n'est nécessaire que pour les cours et formations payants ; le LMS lève une erreur explicite renvoyant vers sa documentation si vous activez `paid_course` ou `paid_batch` sans elle.

## Ressources

- [Documentation n8n sur les nœuds communautaires](https://docs.n8n.io/integrations/#community-nodes)
- [Documentation de l'API REST Frappe](https://docs.frappe.io/framework/user/en/api/rest)
- [Documentation Frappe Learning](https://docs.frappe.io/learning)
- [Sources de Frappe Learning](https://github.com/frappe/lms)
- [Architecture du credential partagé](docs/CREDENTIALS.md)

## Historique des versions

### 0.1.0

Version initiale. Nœud Frappe Learning avec les resources Course, Chapter, Lesson, Batch, Course Enrollment, Batch Enrollment, Quiz, Quiz Submission, Assignment, Assignment Submission, Certificate et Course Progress, la gestion des chapitres et leçons respectueuse du plan de cours et l'émission dédupliquée des certificats via `lms.lms.api`, l'opération de correction Evaluate, et le credential partagé `frappeApi`.

## Développement

```bash
npm install
npm run build     # compile vers dist/ et copie les icônes
npm run dev       # boucle de développement avec un n8n local
npm run lint      # la commande que lance la CI
npm run lint:fix
```

Il n'y a pas de runner de test dans ce dépôt. Vérifiez vos changements avec `npm run build` puis un chargement réel dans n8n.

Voir [AGENTS.md](AGENTS.md) pour le guide complet du contributeur.
