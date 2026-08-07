# n8n-nodes-frappe-learning

Ein n8n-Community-Node-Paket für [Frappe Learning](https://frappe.io/learning) (die App `lms`, früher als Frappe LMS bekannt). Es ermöglicht das Lesen und Schreiben von Kursen, Kapiteln, Lektionen, Kursgruppen, Einschreibungen, Quiz, Aufgaben und Zertifikaten aus deinen n8n-Workflows.

[n8n](https://n8n.io/) ist eine Workflow-Automatisierungsplattform unter [fair-code-Lizenz](https://docs.n8n.io/reference/license/).

Weitere Sprachen: [English](README.md) · [Français](README.fr.md) · [Español](README.es.md)

[Installation](#installation)
[Credentials](#credentials)
[Operationen](#operationen)
[Verwendung](#verwendung)
[Kompatibilität](#kompatibilität)
[Ressourcen](#ressourcen)
[Versionsverlauf](#versionsverlauf)
[Entwicklung](#entwicklung)

## Installation

Folge der [Installationsanleitung](https://docs.n8n.io/integrations/community-nodes/installation/) in der n8n-Dokumentation zu Community-Nodes und verwende `n8n-nodes-frappe-learning` als Paketnamen.

**Self-hosted, über die n8n-Oberfläche** — gehe zu **Settings > Community nodes > Install**, gib `n8n-nodes-frappe-learning` ein und bestätige.

**Self-hosted, manuell:**

```bash
cd ~/.n8n/custom
npm install n8n-nodes-frappe-learning
```

Starte n8n neu und suche im Node-Panel nach „Frappe Learning".

## Credentials

Dieses Paket verwendet einen einzigen Credential-Typ, **Frappe API** (`frappeApi`) — denselben wie die Nodes Frappe CRM, Frappe Helpdesk, Frappe HR, Frappe Insights und Frappe Lending. Ist er bereits konfiguriert, kann der Frappe-Learning-Node ihn direkt auswählen.

### API-Schlüssel in Frappe erzeugen

1. Öffne auf deiner Frappe-Site den Benutzer, in dessen Namen n8n handeln soll (`/app/user`).
2. Scrolle zu **Settings > API Access** und klicke auf **Generate Keys**.
3. Kopiere das **API Secret** — es wird nur einmal angezeigt — sowie den **API Key** auf dem Benutzerdokument.

Der Node handelt **als dieser Benutzer** und erbt dessen Rollen und Berechtigungen. Schlägt ein Aufruf mit einem Berechtigungsfehler fehl, prüfe die Rollen auf dem Doctype und nicht das Credential.

### Credential ausfüllen

| Feld       | Beispiel                        | Hinweise                                                              |
| ---------- | ------------------------------- | --------------------------------------------------------------------- |
| Site URL   | `https://meine-site.frappe.cloud` | Site-Wurzel. Ein abschließendes `/lms` oder `/` wird automatisch entfernt |
| API Key    | `a1b2c3d4e5f6g7h`               |                                                                       |
| API Secret | `s1e2c3r4e5t6`                  | Von n8n verschlüsselt gespeichert                                     |

Anfragen werden über den Header `Authorization: token {apiKey}:{apiSecret}` authentifiziert. Nutze **Test**, um die Verbindung zu prüfen: Der Aufruf geht an `/api/method/frappe.auth.get_logged_user` auf der Site-Wurzel und schlägt bei `401`, bei `403` oder bei einer `Guest`-Antwort fehl.

Die URL einzufügen, die dein Browser anzeigt — `https://meine-site.frappe.cloud/lms` —, ist in Ordnung: Die SPA-Pfade (`/lms`, `/crm`, `/helpdesk`, `/hr`, `/insights`, `/app` …) werden entfernt, vom Node **und** vom Credential-Test. Letzteres ist wichtig: Der LMS-Router liefert für alles unterhalb von `/lms` seine eigene HTML-Seite mit `200` aus, ein Test auf `/lms/api/method/...` käme also grün zurück, egal was die Schlüssel taugen.

### Benötigte Rollen

Der Node erbt die Rollen des Benutzers, dessen Schlüssel du erzeugt hast:

| Was du tun möchtest                                  | Frappe-Rolle                                |
| ----------------------------------------------------- | ------------------------------------------- |
| Veröffentlichte Kurse und den eigenen Fortschritt lesen | `LMS Student`                            |
| Kurse, Kapitel, Lektionen, Quiz anlegen oder ändern  | `Course Creator` oder `Moderator`           |
| **Jemand anderen** in eine Kursgruppe einschreiben   | `Moderator` oder `Batch Evaluator`          |
| Kurs, Kapitel oder Lektion löschen                   | Kursautor, Dozent oder `Moderator`          |
| Ein Zertifikat ausstellen                            | `Batch Evaluator`, `Moderator`, `Course Creator` oder `System Manager` |

### Ein Credential für alle Frappe-Nodes

`frappeApi` ist bewusst **nicht** LMS-spezifisch. Frappe authentifiziert einen *Benutzer auf einer Site*, keine Anwendung: Derselbe API-Schlüssel funktioniert für Frappe Learning, Frappe CRM, Frappe Helpdesk, Frappe HR, Frappe Insights und Frappe Lending, die auf derselben Site liegen und denselben `/api`-Endpunkt teilen.

Lege ein Credential pro *Site* an („Frappe – prod", „Frappe – Test"), nicht pro Anwendung. Siehe [docs/CREDENTIALS.md](docs/CREDENTIALS.md) für die vollständige Architektur, die Liste der konsumierenden Nodes und die Frappe-Rollen, die jede Operation benötigt.

## Operationen

| Ressource             | Frappe-Doctype              | Operationen                                         |
| --------------------- | --------------------------- | --------------------------------------------------- |
| Course                | `LMS Course`                | Create, Get, Get Many, Update, Delete               |
| Chapter               | `Course Chapter`            | Create, Get, Get Many, Update, Delete               |
| Lesson                | `Course Lesson`             | Create, Get, Get Many, Update, Delete               |
| Batch                 | `LMS Batch`                 | Create, Get, Get Many, Update, Delete               |
| Course Enrollment     | `LMS Enrollment`            | Create, Get, Get Many, Update, Delete               |
| Batch Enrollment      | `LMS Batch Enrollment`      | Create, Get, Get Many, Update, Delete               |
| Quiz                  | `LMS Quiz`                  | Create, Get, Get Many, Update, Delete               |
| Quiz Submission       | `LMS Quiz Submission`       | Get, Get Many — nur lesend                          |
| Assignment            | `LMS Assignment`            | Create, Get, Get Many, Update, Delete               |
| Assignment Submission | `LMS Assignment Submission` | Create, Get, Get Many, Update, Delete, **Evaluate** |
| Certificate           | `LMS Certificate`           | Create, Get, Get Many, Update, Delete               |
| Course Progress       | `LMS Course Progress`       | Get, Get Many — nur lesend                          |

Die meisten Operationen laufen über die Standard-REST-API von Frappe, `/api/resource/{doctype}`, mit `GET`, `POST`, `PUT` und `DELETE`. Sechs davon nicht — siehe [Die Kursgliederung ist nicht, was du denkst](#die-kursgliederung-ist-nicht-was-du-denkst) weiter unten.

Die Doctype-Namen wurden gegen [github.com/frappe/lms](https://github.com/frappe/lms) (`lms/lms/doctype/`) geprüft.

> **Achte auf die Präfixe.** Sie sind nicht einheitlich. Die Kursgliederung verwendet `Course Chapter` und `Course Lesson` — **ohne** das Präfix `LMS ` —, während alles andere es trägt (`LMS Course`, `LMS Batch`, …). Ein Fehler hier liefert einen 404, der wie ein Berechtigungsproblem aussieht.

> **Dieser Node setzt Frappe Learning v2.0 oder neuer voraus.** Beide Einschreibungs-Doctypes haben sich in dieser Version verschoben, eine ältere Site antwortet dort mit 404. `LMS Enrollment` hieß in älteren Versionen `LMS Batch Membership`. `LMS Batch Enrollment` gab es überhaupt nicht: Die Teilnehmenden einer Kursgruppe waren Zeilen einer `Batch Student`-Kindtabelle an `LMS Batch` — darum geht es in [Issue frappe/lms#724](https://github.com/frappe/lms/issues/724), das einen eigenständigen Doctype „wie Course Enrolment" forderte; `lms.patches.v2_0.migrate_batch_student_data` überträgt die alten Zeilen, bevor `Batch Student` entfernt wird. Beide Formen lassen sich nicht über einen Pfad bedienen — der Node unterstützt nur die aktuelle.

### Die Kursgliederung ist nicht, was du denkst

Das ist der eine Punkt, den man vor dem Automatisieren von Frappe Learning lesen sollte.

Die Struktur eines Kurses liegt in **untergeordneten Referenztabellen**, nicht in den Rückverweisen, die man erwarten würde:

- `LMS Course.chapters` ist eine Tabelle aus `Chapter Reference`-Zeilen. Sie trägt sowohl, *welche* Kapitel zum Kurs gehören, als auch *in welcher Reihenfolge*.
- `Course Chapter.lessons` ist eine Tabelle aus `Lesson Reference`-Zeilen, dasselbe für Lektionen.
- Die Felder `Course Chapter.course` und `Course Lesson.chapter` sind nur Rückverweise, genutzt für Zähler und `fetch_from`.

Ein einfaches `POST /api/resource/Course Chapter` legt das Dokument also **sehr wohl** an — und das Kapitel taucht trotzdem nicht im Kurs auf. Löscht man es per `DELETE /api/resource/...`, zeigt die Gliederung auf ein Dokument, das es nicht mehr gibt, oder der Aufruf scheitert direkt mit `LinkExistsError`.

Der Node leitet deshalb sechs Operationen an gewhitelistete Methoden aus `lms.lms.api` weiter:

| Operation      | Ruft auf                    | Warum                                                                     |
| -------------- | --------------------------- | ------------------------------------------------------------------------- |
| Chapter create | `upsert_chapter`            | Legt das Kapitel **und** seine `Chapter Reference`-Zeile an               |
| Lesson create  | `create_lesson`, dann `PUT` | Legt die Lektion **und** ihre `Lesson Reference` an, füllt sie dann       |
| Chapter delete | `delete_chapter`            | Entfernt Lektionen, Referenzen, Fortschritt, Diskussionen; indiziert neu  |
| Lesson delete  | `delete_lesson`             | Nummeriert die verbleibenden Lektionen des Kapitels neu                  |
| Course delete  | `delete_course`             | Löst Einschreibungen, Zertifikate, Quiz, Kursgruppen …                    |
| Batch delete   | `delete_batch`              | Löst Einschreibungen, Kurse, Bewertungen, Stundenpläne                    |

Diese Methoden rufen `can_modify_course()` / `can_modify_batch()` auf: Ein 403 kommt hier von der Rolle — `Course Creator`, `Moderator` oder Dozent des Kurses — nicht vom Credential. `delete_lesson` braucht das Kapitel als Parameter; der Node liest es von der Lektion, damit du es nicht zweimal angeben musst.

Eine Grenze, die klar benannt gehört: **Das Ändern des Felds `course` eines Kapitels verschiebt es nicht zwischen Kursen.** Die `Chapter Reference`-Zeile bleibt, wo sie ist, und es gibt keine LMS-Methode, sie zu verschieben (`update_chapter_index` sortiert nur innerhalb eines Kurses um). Lösche das Kapitel und lege es neu an.

SCORM-Kapitel sind ebenfalls nicht freigegeben: `upsert_chapter` akzeptiert ein SCORM-Paket, verlangt aber ein bereits hochgeladenes `File`-Dokument, das es serverseitig entpackt. Lege diese über die LMS-Oberfläche an.

### Absichtlich nur lesende Ressourcen

**Quiz Submission** wird vom LMS vollständig berechnet, wenn ein Lernender seine Antworten abschickt: Es leitet `score`, `percentage` und die `result`-Tabelle ab und holt `score_out_of` sowie `passing_percentage` vom Quiz. Alle beschreibbaren Felder sind entweder abgeleitet oder Ergebnis der Korrektur — eine von Hand angelegte Abgabe würde ein Ergebnis erfassen, das niemand erzielt hat.

**Course Progress** ist eher eine Falle als ein Feature: Sein `on_update` berechnet den `progress`-Prozentsatz der zugehörigen `LMS Enrollment` neu, und das LMS setzt `current_lesson` in derselben Transaktion weiter. Zeilen direkt zu schreiben bringt den Fortschritt des Lernenden aus dem Takt. Der unterstützte Weg, eine Lektion als erledigt zu markieren, ist die Aktion des Lernenden selbst oder `lms.lms.api.mark_lesson_progress`. Das Lesen ist dagegen wirklich nützlich: Ein **Get Many**, gefiltert auf `course` und `member`, liefert die Details hinter dem Prozentsatz auf der Einschreibung.

Aus demselben Grund sind manche Felder auf beschreibbaren Ressourcen nicht freigegeben. `LMS Enrollment.progress` und `purchased_certificate` werden von `enforce_server_managed_fields()` für jeden Aufrufer ohne privilegierte Rolle auf ihren gespeicherten Wert zurückgesetzt — sie zu senden bewirkt nichts. `LMS Quiz.total_marks` ist `reqd` **und** `read_only`: Es ist die Summe der `questions`-Tabelle.

### Einschreibungen haben Seiteneffekte

Eine **Batch Enrollment** anzulegen ist kein einfaches Insert. In einer einzigen Anfrage tut Frappe Learning Folgendes:

1. es prüft, ob du das überhaupt darfst — `validate_owner()` verlangt `Moderator` oder `Batch Evaluator`, um jemand anderen als dich selbst einzuschreiben, unabhängig von den Doctype-Berechtigungen;
2. es lehnt Duplikate ab, volle Kursgruppen (`seat_count`), eingeschränkte Gruppen (`allow_self_enrollment` aus) und kostenpflichtige Gruppen ohne eingegangene Zahlung;
3. es legt für **jeden Kurs** der Gruppe eine `LMS Enrollment` an;
4. es versendet die Bestätigungs-E-Mail und fügt das Mitglied den Live-Kursen der Gruppe hinzu.

Setze `Confirmation Email Sent` beim Anlegen auf wahr, wenn du die E-Mail aus Schritt 4 unterdrücken willst.

Es gibt eine gewhitelistete Methode `lms.lms.utils.enroll_in_batch`, die der Node bewusst nicht verwendet: Sie setzt `member = frappe.session.user` fest und würde damit den Inhaber der API-Schlüssel einschreiben statt die genannte Person. Das Dokument über REST anzulegen ist zudem genau das, was die Admin-Oberfläche des LMS tut.

Eine einfache **Enrollment** hat eigene Schutzmechanismen: keine Duplikate für dasselbe Mitglied und denselben Kurs, keine unveröffentlichten Kurse, keine kostenpflichtigen Kurse ohne eingegangene Zahlung — und gar nichts, wenn der Kurs `disable_self_learning` gesetzt hat, es sei denn, du hast eine privilegierte Rolle.

### Optionen von „Get Many"

| Option             | Entspricht                     | Hinweise                                                        |
| ------------------ | ------------------------------ | --------------------------------------------------------------- |
| Return All         | paginiert `limit_start` selbst | Holt 100 Datensätze pro Anfrage bis zur letzten Seite           |
| Limit              | `limit_page_length`            | Wird verwendet, wenn Return All aus ist                         |
| Offset             | `limit_start`                  | Wird ignoriert, wenn Return All an ist                          |
| Fields             | `fields`                       | Kommagetrennt oder JSON-Array. Standard `["*"]`                 |
| Filters (JSON)     | `filters`                      | Frappe-Filtersyntax                                             |
| Or Filters (JSON)  | `or_filters`                   | Gleiche Syntax, mit ODER verknüpft                              |
| Sort Field / Order | `order_by`                     | z. B. `modified desc`                                           |

Frappe liefert nur die Spalte `name`, wenn `fields` nicht angegeben ist — der Node setzt daher standardmäßig `["*"]`, um dir das vollständige Dokument zu geben.

Filter akzeptieren beide Frappe-Formen — ein Objekt für einfache Gleichheit oder ein Array aus Tripeln für Operatoren:

```json
{ "published": 1 }
```

```json
[["start_date", ">=", "2026-01-01"], ["published", "=", 1]]
```

### Dokument-IDs

Das Feld `name` von Frappe ist das, was jede Operation auf einem einzelnen Dokument entgegennimmt — und Frappe Learning benennt seine Dokumente auf vier verschiedene Arten:

| Ressource                         | Sieht aus wie                | Namensregel                        |
| --------------------------------- | ---------------------------- | ---------------------------------- |
| Course, Batch, Quiz               | `python-fuer-einsteiger`     | Slug, aus dem Titel erzeugt        |
| Chapter, Lesson                   | `0001 Einführung`            | Zähler, gefolgt vom Titel          |
| Assignment, Assignment Submission | `ASG-00001`, `ASG-SUB-00001` | Nummernkreis                       |
| Enrollment, Certificate, …        | `a1b2c3d4e5`                 | Zufälliger Hash                    |

Du musst sie kaum je eintippen: Das Feld **Document** durchsucht die Site und zeigt die Kennung neben einer lesbaren Bezeichnung — eine Einschreibung erscheint als `a1b2c3d4e5 — Jane Smith`. Ein gefiltertes **Get Many** wie `[["member","=","lernende@example.com"],["course","=","python-fuer-einsteiger"]]` bleibt der Weg, eine aus einem Ausdruck heraus zu finden.

### Datums- und Zeitangaben

Frappe speichert **naive** Werte, ohne Zeitzone. Der Node wandelt Werte mit Zeitzone — das, was die Datumsauswahl von n8n erzeugt, etwa `2026-01-12T09:00:00+01:00` oder `...Z` — in die **Zeitzone des n8n-Workflows** um und reicht Werte ohne Zeitzone unverändert durch.

`Date`-Felder werden als `YYYY-MM-DD` gesendet. `Time`-Felder (`Start Time`, `End Time` einer Kursgruppe) als `HH:mm:ss`; ein bloßes `9:00` wird zu `09:00:00` ergänzt. Die Zeiten einer Kursgruppe werden in deren eigenem Feld `Timezone` interpretiert — deshalb ist dieses Feld Pflicht.

In der Praxis: Halte die Zeitzone deines n8n-Workflows und die deiner Frappe-Site gleich.

### Fehlerbehandlung

Frappe meldet Fehler in einem Feld `_server_messages`, das JSON *innerhalb* von JSON enthält, oft mit HTML-Markup. Der Node packt das aus und zeigt die eigentliche Meldung: Du bekommst `Student is already enrolled in this course.` statt `Request failed with status code 417`. Ersatzweise greift er auf das Feld `exception` und dann auf den HTTP-Status zurück.

`401`- und `403`-Antworten tragen einen zusätzlichen Hinweis, der auf die Frappe-Rolle statt auf das Credential zeigt, weil das fast immer die Ursache ist.

## Verwendung

Jedes Beispiel unten ist ein Node, den du in einen n8n-Workflow einfügen kannst. Ersetze den `credentials`-Block durch deinen eigenen.

### Link-Felder

Felder, die auf einen anderen Frappe-Datensatz zeigen, sind Auswahlfelder statt Freitext. Zwei
Formen, je nachdem was das Ziel-Doctype enthält:

- **Eine durchsuchbare Liste** für alles, was im Tagesgeschäft wächst — Kurse, Lehrgänge, Lektionen,
  Mitglieder. Gefiltert wird auf Frappe-Seite, 50 Zeilen pro Seite, und die Liste zeigt eine lesbare
  Bezeichnung neben der Kennung: `python-for-beginners — Python für Einsteiger`. Jedes behält einen
  Tab **By Name** für einen wörtlichen Wert oder einen Ausdruck.
- **Eine Auswahlliste** für die Konfigurations-Doctypes, die eine Administration pflegt —
  Kategorien, Quellen, Währungen. n8n beschriftet sie mit `… Name or ID`.

Ein Auswahlfeld blockiert nie: Lässt sich die Liste nicht lesen, nimmt der manuelle Modus weiterhin
die Kennung an. Ein durchsuchbares Feld wird als `{ "__rl": true, "mode": …, "value": … }`
gespeichert — daher die ausgeschriebene Form in den Beispielen.


### Course — create

```json
{
	"parameters": {
		"resource": "course",
		"operation": "create",
		"title": "Python für Einsteiger",
		"short_introduction": "Lerne Python von Grund auf, ohne Vorkenntnisse.",
		"description": "<p>Variablen, Kontrollstrukturen, Funktionen und ein Abschlussprojekt.</p>",
		"instructors": "dozent@acme.io,assistenz@acme.io",
		"additionalFields": {
			"category": "Programmierung",
			"tags": "python,einsteiger",
			"published": true,
			"enable_certification": true,
			"card_gradient": "Blue"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Kurs anlegen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

`title`, `short_introduction`, `description` und `instructors` sind die vier Felder, die der Doctype als `reqd` deklariert. **Instructors** ist eine kommagetrennte Liste von Frappe-Benutzer-E-Mails; der Node erweitert sie selbst zur Kindtabelle `Course Instructor`.

Der `name` des neuen Kurses ist ein aus dem Titel abgeleiteter Slug (`python-fuer-einsteiger`) — lies ihn aus der Ausgabe des Nodes, rate ihn nicht.

`published` wiegt schwerer, als es aussieht: Das LMS verweigert die Einschreibung in einen unveröffentlichten Kurs, sofern der Aufrufer keine privilegierte Rolle hat.

### Chapter — create

```json
{
	"parameters": {
		"resource": "chapter",
		"operation": "create",
		"course": {
			"__rl": true,
			"mode": "name",
			"value": "python-fuer-einsteiger"
		},
		"title": "Erste Schritte"
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Kapitel hinzufügen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Diese Operation läuft über `lms.lms.api.upsert_chapter`, nicht über `POST /api/resource` — das Kapitel landet also in der Kursgliederung und nicht bloß in der Datenbank. Es wird ans Ende der Gliederung angehängt.

### Lesson — create

```json
{
	"parameters": {
		"resource": "lesson",
		"operation": "create",
		"chapter": {
			"__rl": true,
			"mode": "name",
			"value": "0001 Erste Schritte"
		},
		"title": "Variablen und Typen",
		"additionalFields": {
			"body": "## Variablen\n\nEine Variable ist ein Name, der an einen Wert gebunden ist.",
			"include_in_preview": true,
			"youtube": "dQw4w9WgXcQ"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Lektion hinzufügen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Zwei Roundtrips unter der Haube: `create_lesson` hängt eine Entwurfslektion und ihre `Lesson Reference`-Zeile atomar an, danach schickt der Node deine Felder per `PUT` hinterher. `course` ist nicht freigegeben — der Doctype holt es vom Kapitel.

> **Die zurückgegebene Lektions-ID ist nicht dauerhaft.** `Course Lesson` wird per `format:{####} {title}` benannt, und `create_lesson` legt sie unter dem Platzhaltertitel an: Die Lektion kommt daher als `0003 Untitled lesson` zurück, obwohl das direkt folgende `PUT` den echten Titel setzt — ein Dokument umzubenennen ist keine Feldänderung. Ein **täglicher** geplanter Job, `rename_settled_untitled_lessons`, schreibt den Docnamen anschließend auf `0003 Dein Titel` um, sobald die Lektion 24 Stunden unberührt geblieben ist. Ein Workflow, der den zurückgegebenen `name` speichert und ihn am nächsten Tag wiederverwendet, erhält einen 404. Speichere stattdessen den `title` (oder Kapitel und Index) und löse die Lektion bei Bedarf über **Get Many** auf.

Beachte die zwei Inhaltsfelder. **Body (Markdown)** ist das historische Feld, das gerendert wird, wenn das andere leer ist. **Content (EditorJS JSON)** ist das, was der aktuelle LMS-Editor schreibt, in der Form `{"blocks": [...]}`; es wird serverseitig bereinigt, ungültiges JSON wird also stillschweigend verworfen statt abgelehnt. Nimm Markdown, außer du reproduzierst die Ausgabe des Editors.

### Batch — create

```json
{
	"parameters": {
		"resource": "batch",
		"operation": "create",
		"title": "Python — Januar 2026",
		"description": "Sechs Abendtermine, live.",
		"batch_details": "<p>Dienstags und donnerstags, 18:00–20:00 MEZ.</p>",
		"instructors": "dozent@acme.io",
		"start_date": "2026-01-12",
		"end_date": "2026-02-13",
		"start_time": "18:00:00",
		"end_time": "20:00:00",
		"timezone": "Europe/Berlin",
		"additionalFields": {
			"courses": "python-fuer-einsteiger",
			"medium": "Online",
			"seat_count": 20,
			"allow_self_enrollment": true,
			"published": true,
			"certification": true
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Kursgruppe anlegen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Neun Pflichtfelder, was ungewöhnlich ist — der `LMS Batch`-Controller ruft `_validate_mandatory()` ganz zu Beginn von `validate()` auf, das übliche „leer anlegen, später füllen" ist hier also nicht möglich.

**Courses** ist wie Instructors kommagetrennt und wird zur Tabelle `Batch Course` erweitert. Genau das macht die Gruppeneinschreibung nützlich: Wer in die Gruppe eingeschrieben wird, wird in jeden dieser Kurse eingeschrieben.

Das LMS prüft, dass `end_date` nicht vor `start_date` liegt und `start_time` strikt vor `end_time`.

### Batch Enrollment — create

```json
{
	"parameters": {
		"resource": "batchEnrollment",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "lernende@example.com"
		},
		"batch": {
			"__rl": true,
			"mode": "name",
			"value": "python-januar-2026"
		},
		"additionalFields": {
			"source": "Webseite"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Lernende einschreiben",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Das ist die wirkungsvollste Operation des Nodes — und die mit den meisten Seiteneffekten, siehe [Einschreibungen haben Seiteneffekte](#einschreibungen-haben-seiteneffekte). Sie verlangt `Moderator` oder `Batch Evaluator`, um jemand anderen als dich selbst einzuschreiben.

### Course Enrollment — create

Einschreibung in einen einzelnen Kurs, ohne Kursgruppe:

```json
{
	"parameters": {
		"resource": "courseEnrollment",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "lernende@example.com"
		},
		"course": {
			"__rl": true,
			"mode": "name",
			"value": "python-fuer-einsteiger"
		},
		"additionalFields": {
			"member_type": "Student",
			"role": "Member"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "In Kurs einschreiben",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

`progress` ist nicht freigegeben: Das gehört dem Server. Lies es mit einem **Get Many** zurück, sobald Lektionen abgeschlossen sind.

### Quiz — create

```json
{
	"parameters": {
		"resource": "quiz",
		"operation": "create",
		"title": "Quiz zu Variablen",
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
	"name": "Quiz anlegen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Jede Zeile von **Questions** verweist auf einen bestehenden `LMS Question`-Datensatz — der Node legt die Fragen selbst nicht an. `total_marks` ist nicht freigegeben: Das LMS summiert die Spalte `marks`.

Bei **Update** wird eine leere Questions-Sammlung *verworfen* statt als `[]` gesendet — du kannst also nicht versehentlich ein Quiz leeren, das du nur umbenennen wolltest. Um die Fragenliste wirklich zu ändern, gib die vollständige neue Liste an.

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
			"comments": "<p>Saubere Lösung. Achte auf den Grenzfall leerer Eingabe.</p>",
			"evaluator": {
				"__rl": true,
				"mode": "name",
				"value": "dozent@acme.io"
			}
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Aufgabe bewerten",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Eine Abgabe ist ein gewöhnliches Dokument, kein „submittable" — Bewerten ist also eine reine Feldaktualisierung: kein `docstatus`-Übergang, und du kannst beliebig neu bewerten. Der Status ist `Pass`, `Fail`, `Not Graded` oder `Not Applicable`; Aufgaben mit deaktiviertem `grade_assignment` bleiben auf `Not Applicable`.

### Certificate — create

```json
{
	"parameters": {
		"resource": "certificate",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "lernende@example.com"
		},
		"issue_date": "2026-02-14",
		"template": "Certificate",
		"additionalFields": {
			"course": {
				"__rl": true,
				"mode": "name",
				"value": "python-fuer-einsteiger"
			},
			"batch_name": {
				"__rl": true,
				"mode": "name",
				"value": "python-januar-2026"
			},
			"expiry_date": "2029-02-14",
			"published": true
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Zertifikat ausstellen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

**Create heißt hier Upsert.** Vor dem Einfügen sucht der Node ein Zertifikat mit demselben Paar `(member, course)` und schreibt dieses um, falls es existiert — ein zweiter Lauf des Workflows stellt demselben Mitglied also kein zweites Zertifikat aus. Das ist das Verhalten von `lms.lms.api.save_certificate_details`, der Methode des LMS-Frontends, nachgebildet über `/api/resource`.

> **Warum nicht `save_certificate_details` selbst aufrufen?** Weil sie von einem Automatisierungskonto aus auf den meisten Sites unbrauchbar ist. Ihre letzte Handlung vor dem Speichern ist `evaluator = get_evaluator(course, batch_name) or frappe.session.user`, und einen Prüfer aus ihren Argumenten liest sie nie. Sobald dem Kurs kein Prüfer zugewiesen ist, schreibt sie also *deinen API-Benutzer* in ein Feld, das auf `Course Evaluator` verlinkt — und Frappe antwortet mit `417 Could not find Evaluator: <Benutzer>`, denn ein API-Konto ist kein Kursprüfer. Der Weg über `/api/resource` kostet keine Berechtigungen: `Moderator` und `Batch Evaluator`, die beiden von der Methode zugelassenen Rollen, haben beide `create` auf `LMS Certificate`, ebenso `System Manager` und `Course Creator`.

Da es ein gewöhnlicher Schreibvorgang ist, wird `evaluator` beim Anlegen wie beim Aktualisieren angeboten. Bleibt es leer, hat das Zertifikat schlicht keinen Prüfer; trage den `name` eines `Course Evaluator`-Datensatzes ein — die E-Mail-Adresse des Prüfers —, um das Zertifikat zu unterzeichnen.

`template` ist ein Link auf ein **Print Format**, also das Dokument, das über das Layout des Zertifikats entscheidet. Frappe Learning liefert genau eines mit, namens `Certificate`, das hier der Standardwert ist. Beachte, dass das Feld der Kursgruppe `batch_name` heißt, nicht `batch`.

**Das Mitglied muss bereits eingeschrieben sein.** `validate_criteria()` prüft die Einschreibung vor der Ausstellung: mit `batch_name` braucht es eine `LMS Batch Enrollment` für diese Kursgruppe, mit `course` eine `LMS Enrollment` für diesen Kurs — die Kursgruppe hat Vorrang, wenn beides angegeben ist. Andernfalls schlägt die Ausstellung mit « Certification cannot be issued as the member is not enrolled in this course. » fehl. Setze daher ein **Course Enrollment — create** davor in den Workflow. Beachte außerdem: `course` und `batch_name` stehen in den *Additional Fields*, sind aber nicht wirklich optional — nur ein `Moderator`, `Course Creator` oder `Batch Evaluator` darf ein Zertifikat ohne beides ausstellen.

### Course Progress — get many

Alle Lektionen, die eine lernende Person in einem Kurs abgeschlossen hat:

```json
{
	"parameters": {
		"resource": "courseProgress",
		"operation": "getAll",
		"returnAll": true,
		"options": {
			"fields": "name,member,course,chapter,lesson,status,creation",
			"filters": "[[\"course\",\"=\",\"python-fuer-einsteiger\"],[\"member\",\"=\",\"lernende@example.com\"],[\"status\",\"=\",\"Complete\"]]",
			"sortField": "creation",
			"sortOrder": "asc"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Lernfortschritt",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Aufsteigend nach `creation` sortiert ergibt die Reihenfolge, in der die Person den Kurs tatsächlich durchlaufen hat — was die Reihenfolge der Gliederung nicht verrät.

### Delete

Jede beschreibbare Ressource, anhand ihrer Dokument-ID:

```json
{
	"parameters": {
		"resource": "course",
		"operation": "delete",
		"documentId": {
			"__rl": true,
			"mode": "name",
			"value": "python-fuer-einsteiger"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Kurs löschen",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Frappe-Konto" } }
}
```

Der Node gibt `{ "success": true, "doctype": "LMS Course", "name": "python-fuer-einsteiger" }` aus.

Das Löschen eines Kurses, einer Kursgruppe, eines Kapitels oder einer Lektion erfolgt **kaskadierend**, weil es in Frappe Learning nur so funktioniert: `delete_course` entfernt die zugehörigen Einschreibungen, Fortschrittszeilen, Zertifikate, Bewertungen und Kapitel und löst seine Quiz und Aufgaben, statt die bewerteten Arbeiten zu löschen. Das fügt nicht der Node hinzu — genau das tut das LMS selbst, wenn du über seine Oberfläche löschst. Es gibt kein Rückgängig.

## Kompatibilität

Getestet mit n8n 2.x und Frappe Framework v15 und v16, mit Frappe Learning (`lms`). **Frappe Learning v2.0 oder neuer ist erforderlich**, wegen der oben beschriebenen Einschreibungs-Doctypes.

Frappe v16 ändert nichts, worauf sich der Node stützt: `/api/resource` (die REST-API v1) antwortet weiterhin, neben `/api/v2/document` (das es auch auf 15 gibt); `limit_start` / `limit_page_length` / `filters` / `or_filters` / `order_by` verhalten sich wie bisher; und Fehler tragen nach wie vor `exception`, `exc_type` und `_server_messages`. Ein Unterschied ist beim Fehlschlagen eines Credentials gut zu wissen: Ein unauthentifizierter Aufruf von `frappe.auth.get_logged_user` lieferte unter v15 `200 {"message":"Guest"}`, während v16 einen `PermissionError` wirft und **403** antwortet — falsche Schlüssel ergeben in beiden Fällen **401**.

Über die Standard-REST-Endpunkte `/api/resource` hinaus ruft der Node sechs gewhitelistete Methoden aus `lms.lms.api` auf: `upsert_chapter`, `create_lesson`, `delete_chapter`, `delete_lesson`, `delete_course` und `delete_batch`. Sie gehören zur Frontend-API des LMS selbst, folgen also dessen Version und nicht der des Frameworks — einer deutlich älteren `lms`-Release fehlt womöglich `upsert_chapter`, und dort würde das Anlegen von Kapiteln zuerst scheitern.

Die App `payments` wird nur für kostenpflichtige Kurse und Kursgruppen benötigt; das LMS wirft einen expliziten Fehler mit Verweis auf seine Dokumentation, wenn du `paid_course` oder `paid_batch` ohne sie setzt.

## Ressourcen

- [n8n-Dokumentation zu Community-Nodes](https://docs.n8n.io/integrations/#community-nodes)
- [Dokumentation der Frappe-REST-API](https://docs.frappe.io/framework/user/en/api/rest)
- [Frappe-Learning-Dokumentation](https://docs.frappe.io/learning)
- [Frappe-Learning-Quellcode](https://github.com/frappe/lms)
- [Architektur des gemeinsamen Credentials](docs/CREDENTIALS.md)

## Versionsverlauf

### 0.1.0

Erstveröffentlichung. Frappe-Learning-Node mit den Ressourcen Course, Chapter, Lesson, Batch, Course Enrollment, Batch Enrollment, Quiz, Quiz Submission, Assignment, Assignment Submission, Certificate und Course Progress, gliederungstreuer Behandlung von Kapiteln und Lektionen sowie duplikatfreier Zertifikatsausstellung über `lms.lms.api`, der Bewertungsoperation Evaluate und dem gemeinsamen Credential `frappeApi`.

## Entwicklung

```bash
npm install
npm run build     # kompiliert nach dist/ und kopiert die Icons
npm run dev       # Entwicklungsschleife gegen ein lokales n8n
npm run lint      # derselbe Befehl, den die CI ausführt
npm run lint:fix
```

Es gibt keinen Test-Runner in diesem Repository. Prüfe Änderungen mit `npm run build` und anschließend einem echten Laden in n8n.

Siehe [AGENTS.md](AGENTS.md) für den vollständigen Beitragsleitfaden.
