# n8n-nodes-frappe-learning

Paquete de nodos comunitarios de n8n para [Frappe Learning](https://frappe.io/learning) (la app `lms`, antes conocida como Frappe LMS). Permite leer y escribir cursos, capítulos, lecciones, grupos, inscripciones, cuestionarios, tareas y certificados desde tus flujos de trabajo de n8n.

[n8n](https://n8n.io/) es una plataforma de automatización de flujos de trabajo con [licencia fair-code](https://docs.n8n.io/reference/license/).

Otros idiomas: [English](README.md) · [Français](README.fr.md) · [Deutsch](README.de.md)

[Instalación](#instalación)
[Credenciales](#credenciales)
[Operaciones](#operaciones)
[Uso](#uso)
[Compatibilidad](#compatibilidad)
[Recursos](#recursos)
[Historial de versiones](#historial-de-versiones)
[Desarrollo](#desarrollo)

## Instalación

Sigue la [guía de instalación](https://docs.n8n.io/integrations/community-nodes/installation/) de la documentación de nodos comunitarios de n8n, usando `n8n-nodes-frappe-learning` como nombre del paquete.

**Autoalojado, desde la interfaz de n8n** — ve a **Settings > Community nodes > Install**, escribe `n8n-nodes-frappe-learning` y confirma.

**Autoalojado, manualmente:**

```bash
cd ~/.n8n/custom
npm install n8n-nodes-frappe-learning
```

Reinicia n8n y busca «Frappe Learning» en el panel de nodos.

## Credenciales

Este paquete usa un único tipo de credencial, **Frappe API** (`frappeApi`) — el *mismo* que los nodos Frappe CRM, Frappe Helpdesk, Frappe HR, Frappe Insights y Frappe Lending. Si ya la tienes configurada, el nodo Frappe Learning puede seleccionarla directamente.

### Generar las claves API en Frappe

1. En tu sitio Frappe, abre el usuario en cuyo nombre debe actuar n8n (`/app/user`).
2. Baja hasta **Settings > API Access** y pulsa **Generate Keys**.
3. Copia el **API Secret** — solo se muestra una vez — y la **API Key** visible en la ficha del usuario.

El nodo actúa **como ese usuario**: hereda sus roles y permisos. Si una llamada falla con un error de permisos, revisa los roles sobre el doctype antes que la credencial.

### Rellenar la credencial

| Campo      | Ejemplo                        | Notas                                                            |
| ---------- | ------------------------------ | ---------------------------------------------------------------- |
| Site URL   | `https://mi-sitio.frappe.cloud` | Raíz del sitio. Un `/lms` o `/` final se elimina automáticamente |
| API Key    | `a1b2c3d4e5f6g7h`              |                                                                  |
| API Secret | `s1e2c3r4e5t6`                 | n8n lo almacena cifrado                                          |

Las peticiones se autentican con la cabecera `Authorization: token {apiKey}:{apiSecret}`. Usa **Test** para validar la conexión: llama a `/api/method/frappe.auth.get_logged_user` en la raíz del sitio y falla ante un `401`, un `403` o una respuesta `Guest`.

Pegar la URL que muestra el navegador, `https://mi-sitio.frappe.cloud/lms`, funciona: las rutas de SPA (`/lms`, `/crm`, `/helpdesk`, `/hr`, `/insights`, `/app`…) se eliminan, tanto en el nodo **como** en el test de la credencial. Esto último importa — el router del LMS sirve su propia página HTML con un `200` para cualquier cosa bajo `/lms`, así que un test dirigido a `/lms/api/method/...` saldría en verde valieran lo que valieran las claves.

### Roles que necesitarás

El nodo hereda los roles del usuario cuyas claves generaste:

| Lo que quieres hacer                                   | Rol de Frappe                             |
| ------------------------------------------------------ | ----------------------------------------- |
| Leer los cursos publicados y tu propio progreso        | `LMS Student`                             |
| Crear o editar cursos, capítulos, lecciones, cuestionarios | `Course Creator` o `Moderator`        |
| Inscribir a **otra persona** en un grupo               | `Moderator` o `Batch Evaluator`           |
| Eliminar un curso, capítulo o lección                  | Autor del curso, instructor o `Moderator` |
| Emitir un certificado                                  | `Batch Evaluator`, `Moderator`, `Course Creator` o `System Manager` |

### Una sola credencial para todos los nodos Frappe

`frappeApi` deliberadamente **no** es específica del LMS. Frappe autentica a un *usuario en un sitio*, no a una aplicación: la misma clave API sirve para Frappe Learning, Frappe CRM, Frappe Helpdesk, Frappe HR, Frappe Insights y Frappe Lending, que viven en el mismo sitio y comparten el mismo endpoint `/api`.

Crea una credencial por *sitio* («Frappe – prod», «Frappe – pruebas»), no por aplicación. Consulta [docs/CREDENTIALS.md](docs/CREDENTIALS.md) para la arquitectura completa, la lista de nodos consumidores y los roles de Frappe que requiere cada operación.

## Operaciones

| Recurso               | Doctype de Frappe           | Operaciones                                         |
| --------------------- | --------------------------- | --------------------------------------------------- |
| Course                | `LMS Course`                | Create, Get, Get Many, Update, Delete               |
| Chapter               | `Course Chapter`            | Create, Get, Get Many, Update, Delete               |
| Lesson                | `Course Lesson`             | Create, Get, Get Many, Update, Delete               |
| Batch                 | `LMS Batch`                 | Create, Get, Get Many, Update, Delete               |
| Course Enrollment     | `LMS Enrollment`            | Create, Get, Get Many, Update, Delete               |
| Batch Enrollment      | `LMS Batch Enrollment`      | Create, Get, Get Many, Update, Delete               |
| Quiz                  | `LMS Quiz`                  | Create, Get, Get Many, Update, Delete               |
| Quiz Submission       | `LMS Quiz Submission`       | Get, Get Many — solo lectura                        |
| Assignment            | `LMS Assignment`            | Create, Get, Get Many, Update, Delete               |
| Assignment Submission | `LMS Assignment Submission` | Create, Get, Get Many, Update, Delete, **Evaluate** |
| Certificate           | `LMS Certificate`           | Create, Get, Get Many, Update, Delete               |
| Course Progress       | `LMS Course Progress`       | Get, Get Many — solo lectura                        |

La mayoría de las operaciones pasan por la API REST estándar de Frappe, `/api/resource/{doctype}`, con `GET`, `POST`, `PUT` y `DELETE`. Seis son la excepción — consulta [El índice del curso no es lo que crees](#el-índice-del-curso-no-es-lo-que-crees) más abajo.

Los nombres de los doctypes se verificaron contra [github.com/frappe/lms](https://github.com/frappe/lms) (`lms/lms/doctype/`).

> **Cuidado con los prefijos.** No son uniformes. El índice del curso usa `Course Chapter` y `Course Lesson` — **sin** el prefijo `LMS ` — mientras que todo lo demás lo lleva (`LMS Course`, `LMS Batch`, …). Equivocarse produce un 404 que parece un problema de permisos.

> **Este nodo se dirige a Frappe Learning v2.0 en adelante.** Ambos doctypes de inscripción cambiaron en esa versión, y un sitio anterior responde 404. `LMS Enrollment` es lo que las versiones antiguas llamaban `LMS Batch Membership`. `LMS Batch Enrollment` no existía en absoluto: los estudiantes de un grupo eran filas de una tabla hija `Batch Student` en `LMS Batch` — es el objeto de la [issue frappe/lms#724](https://github.com/frappe/lms/issues/724), que pedía un doctype propio «como Course Enrolment», y `lms.patches.v2_0.migrate_batch_student_data` copia las filas antiguas antes de que `Batch Student` se elimine. Las dos formas no pueden servirse desde una misma ruta: el nodo solo soporta la actual.

### El índice del curso no es lo que crees

Es lo único que conviene leer antes de automatizar Frappe Learning.

La estructura de un curso vive en **tablas hijas de referencia**, no en los enlaces inversos que cabría esperar:

- `LMS Course.chapters` es una tabla de filas `Chapter Reference`. Contiene tanto *qué* capítulos pertenecen al curso como *en qué orden*.
- `Course Chapter.lessons` es una tabla de filas `Lesson Reference`, lo mismo para las lecciones.
- Los campos `Course Chapter.course` y `Course Lesson.chapter` son solo enlaces inversos, usados para contadores y `fetch_from`.

Así que un simple `POST /api/resource/Course Chapter` **sí** inserta el documento — y el capítulo sigue sin aparecer en el curso. Borrarlo con `DELETE /api/resource/...` deja el índice apuntando a un documento inexistente, o falla directamente con `LinkExistsError`.

Por eso el nodo enruta seis operaciones a métodos whitelisted de `lms.lms.api`:

| Operación      | Llama a                     | Por qué                                                             |
| -------------- | --------------------------- | ------------------------------------------------------------------- |
| Chapter create | `upsert_chapter`            | Inserta el capítulo **y** su fila `Chapter Reference`               |
| Lesson create  | `create_lesson`, luego `PUT` | Inserta la lección **y** su `Lesson Reference`, y después la rellena |
| Chapter delete | `delete_chapter`            | Borra lecciones, referencias, progreso, debates; reindexa           |
| Lesson delete  | `delete_lesson`             | Renumera las lecciones restantes del capítulo                       |
| Course delete  | `delete_course`             | Desvincula inscripciones, certificados, cuestionarios, grupos…      |
| Batch delete   | `delete_batch`              | Desvincula inscripciones, cursos, evaluaciones, horarios            |

Estos métodos llaman a `can_modify_course()` / `can_modify_batch()`, así que un 403 aquí viene del rol — `Course Creator`, `Moderator`, o ser instructor del curso — no de la credencial. `delete_lesson` necesita el capítulo como parámetro; el nodo lo lee de la lección para que no tengas que indicarlo dos veces.

Un límite que conviene decir claramente: **cambiar el campo `course` de un capítulo no lo mueve de un curso a otro.** La fila `Chapter Reference` se queda donde está, y no hay ningún método del LMS para moverla (`update_chapter_index` solo reordena dentro de un mismo curso). Borra el capítulo y vuelve a crearlo.

Los capítulos SCORM tampoco están expuestos: `upsert_chapter` acepta un paquete SCORM, pero exige un documento `File` ya subido que descomprime en el servidor. Créalos desde la interfaz del LMS.

### Recursos de solo lectura, a propósito

**Quiz Submission** lo calcula el LMS de principio a fin cuando un estudiante envía sus respuestas: deriva `score`, `percentage` y la tabla `result`, y obtiene `score_out_of` y `passing_percentage` del cuestionario. Todos los campos escribibles son derivados o resultado de la corrección, así que crear uno a mano registraría un resultado que nadie ha realizado.

**Course Progress** es más una trampa que una funcionalidad: su `on_update` recalcula el porcentaje `progress` de la `LMS Enrollment` correspondiente, y el LMS avanza `current_lesson` en la misma transacción. Escribir filas directamente desincroniza el progreso del alumno. La forma soportada de marcar una lección como hecha es la acción del propio estudiante, o `lms.lms.api.mark_lesson_progress`. Leerlo, en cambio, sí es útil: un **Get Many** filtrado por `course` y `member` da el detalle detrás del porcentaje que muestra la inscripción.

Por la misma razón, algunos campos no se exponen en los recursos escribibles. `LMS Enrollment.progress` y `purchased_certificate` los revierte a su valor almacenado `enforce_server_managed_fields()` para cualquier llamante sin rol privilegiado: enviarlos no hace nada. `LMS Quiz.total_marks` es `reqd` **y** `read_only`: es la suma de la tabla `questions`.

### Las inscripciones tienen efectos secundarios

Crear una **Batch Enrollment** no es una simple inserción. En una sola petición, Frappe Learning:

1. comprueba que puedes hacerlo — `validate_owner()` exige `Moderator` o `Batch Evaluator` para inscribir a alguien que no seas tú, digan lo que digan los permisos del doctype;
2. rechaza duplicados, grupos llenos (`seat_count`), grupos restringidos (`allow_self_enrollment` desactivado) y grupos de pago sin pago recibido;
3. abre una `LMS Enrollment` para **cada curso** del grupo;
4. envía el correo de confirmación y añade al miembro a las clases en directo del grupo.

Pon `Confirmation Email Sent` a verdadero al crear si quieres suprimir el correo del paso 4.

Existe un método whitelisted `lms.lms.utils.enroll_in_batch` que el nodo deliberadamente no usa: fija `member = frappe.session.user`, así que inscribiría a quien posee las claves API en lugar de a la persona indicada. Crear el documento por REST es además lo que hace la interfaz de administración del LMS.

Una **Enrollment** normal tiene sus propias comprobaciones: sin duplicados para el mismo miembro y curso, sin cursos no publicados, sin cursos de pago sin pago recibido, y nada en absoluto si el curso tiene `disable_self_learning` — salvo que tengas un rol privilegiado.

### Opciones de «Get Many»

| Opción             | Se corresponde con             | Notas                                                          |
| ------------------ | ------------------------------ | -------------------------------------------------------------- |
| Return All         | pagina `limit_start` solo      | Recupera 100 registros por petición hasta la última página     |
| Limit              | `limit_page_length`            | Se usa cuando Return All está desactivado                      |
| Offset             | `limit_start`                  | Se ignora cuando Return All está activo                        |
| Fields             | `fields`                       | Separados por comas, o array JSON. Por defecto `["*"]`         |
| Filters (JSON)     | `filters`                      | Sintaxis de filtros de Frappe                                  |
| Or Filters (JSON)  | `or_filters`                   | Misma sintaxis, combinada con OR                               |
| Sort Field / Order | `order_by`                     | p. ej. `modified desc`                                         |

Frappe solo devuelve la columna `name` cuando no se especifica `fields`, así que el nodo usa `["*"]` por defecto para darte el documento completo.

Los filtros aceptan las dos formas de Frappe — un objeto para igualdad simple, o un array de tripletas para operadores:

```json
{ "published": 1 }
```

```json
[["start_date", ">=", "2026-01-01"], ["published", "=", 1]]
```

### Identificadores de documentos

El campo `name` de Frappe es lo que toma cada operación sobre un documento único, y Frappe Learning nombra sus documentos de cuatro formas distintas:

| Recurso                           | Se parece a                  | Regla de nombrado             |
| --------------------------------- | ---------------------------- | ----------------------------- |
| Course, Batch, Quiz               | `python-para-principiantes`  | Slug generado desde el título |
| Chapter, Lesson                   | `0001 Introducción`          | Contador seguido del título   |
| Assignment, Assignment Submission | `ASG-00001`, `ASG-SUB-00001` | Serie                         |
| Enrollment, Certificate, …        | `a1b2c3d4e5`                 | Hash aleatorio                |

Rara vez tendrás que escribirlos: el campo **Document** consulta el sitio y muestra el identificador junto a una etiqueta legible — una inscripción aparece como `a1b2c3d4e5 — Jane Smith`. Un **Get Many** filtrado como `[["member","=","estudiante@example.com"],["course","=","python-para-principiantes"]]` sigue siendo la forma de encontrar una desde una expresión.

### Fechas y horas

Frappe almacena valores **ingenuos**, sin zona horaria. El nodo convierte los valores que llevan una — lo que produce el selector de fechas de n8n, como `2026-01-12T09:00:00+01:00` o `...Z` — a la **zona horaria del flujo de n8n**, y deja pasar sin tocar los que ya no la tienen.

Los campos `Date` se envían como `YYYY-MM-DD`. Los campos `Time` (`Start Time`, `End Time` de un grupo) se envían como `HH:mm:ss`; un `9:00` suelto se completa a `09:00:00`. Las horas de un grupo se interpretan en su propio campo `Timezone`, y por eso ese campo es obligatorio.

En la práctica: mantén la misma zona horaria en tu flujo de n8n y en tu sitio Frappe.

### Gestión de errores

Frappe reporta sus errores en un campo `_server_messages` que contiene JSON codificado *dentro* de JSON, a menudo con marcado HTML. El nodo lo desempaqueta y muestra el mensaje real: obtienes `Student is already enrolled in this course.` en lugar de `Request failed with status code 417`. Si no, recurre al campo `exception` y después al código HTTP.

Las respuestas `401` y `403` llevan una indicación adicional que apunta al rol de Frappe y no a la credencial, porque es casi siempre la causa.

## Uso

Cada ejemplo siguiente es un nodo que puedes pegar en un flujo de n8n. Sustituye el bloque `credentials` por el tuyo.

### Campos Link

Los campos que apuntan a otro registro de Frappe son selectores, ya no texto libre. Dos formas,
según lo que contenga el doctype de destino:

- **Una lista con búsqueda** para todo lo que crece con la actividad diaria — cursos, grupos,
  lecciones, miembros. El filtrado ocurre en Frappe, de 50 en 50, y la lista muestra una etiqueta
  legible junto al identificador: `python-for-beginners — Python para principiantes`. Todos
  conservan una pestaña **By Name** para un valor literal o una expresión.
- **Una lista desplegable** para los doctypes de configuración que mantiene una administración —
  categorías, orígenes, divisas. n8n los etiqueta como `… Name or ID`.

Un selector nunca bloquea: si la lista no puede leerse, el modo manual sigue aceptando el
identificador. Un campo con búsqueda se guarda como `{ "__rl": true, "mode": …, "value": … }`, de
ahí que los ejemplos lo escriban completo.


### Course — create

```json
{
	"parameters": {
		"resource": "course",
		"operation": "create",
		"title": "Python para principiantes",
		"short_introduction": "Aprende Python desde cero, sin experiencia previa.",
		"description": "<p>Variables, estructuras de control, funciones y un proyecto final.</p>",
		"instructors": "formador@acme.io,ayudante@acme.io",
		"additionalFields": {
			"category": "Programación",
			"tags": "python,principiante",
			"published": true,
			"enable_certification": true,
			"card_gradient": "Blue"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Crear curso",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

`title`, `short_introduction`, `description` e `instructors` son los cuatro campos que el doctype declara `reqd`. **Instructors** es una lista de correos de usuarios de Frappe separados por comas; el nodo la expande él mismo a la tabla hija `Course Instructor`.

El `name` del curso nuevo es un slug derivado del título (`python-para-principiantes`) — léelo de la salida del nodo, no lo supongas.

`published` importa más de lo que parece: el LMS se niega a inscribir a nadie en un curso no publicado, salvo que quien llama tenga un rol privilegiado.

### Chapter — create

```json
{
	"parameters": {
		"resource": "chapter",
		"operation": "create",
		"course": {
			"__rl": true,
			"mode": "name",
			"value": "python-para-principiantes"
		},
		"title": "Primeros pasos"
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Añadir capítulo",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Esta pasa por `lms.lms.api.upsert_chapter`, no por `POST /api/resource`, de modo que el capítulo aterriza en el índice del curso y no solo en la base de datos. Se añade al final del índice.

### Lesson — create

```json
{
	"parameters": {
		"resource": "lesson",
		"operation": "create",
		"chapter": {
			"__rl": true,
			"mode": "name",
			"value": "0001 Primeros pasos"
		},
		"title": "Variables y tipos",
		"additionalFields": {
			"body": "## Variables\n\nUna variable es un nombre ligado a un valor.",
			"include_in_preview": true,
			"youtube": "dQw4w9WgXcQ"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Añadir lección",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Dos idas y vueltas por debajo: `create_lesson` añade una lección borrador y su fila `Lesson Reference` de forma atómica, y después el nodo hace `PUT` de tus campos sobre ella. `course` no está expuesto — el doctype lo obtiene del capítulo.

> **El identificador de lección devuelto no es duradero.** `Course Lesson` se autonombra `format:{####} {title}`, y `create_lesson` inserta con el título genérico: la lección vuelve como `0003 Untitled lesson` aunque el `PUT` posterior fije el título real — renombrar un documento no es una actualización de campo. Un trabajo programado **diario**, `rename_settled_untitled_lessons`, reescribe después el docname a `0003 Tu título` en cuanto la lección lleva 24 h sin tocarse. Un flujo que guarde el `name` devuelto y lo reutilice al día siguiente obtendrá un 404. Guarda el `title` (o el capítulo y el índice) y resuelve la lección con **Get Many** cuando la necesites.

Fíjate en los dos campos de contenido. **Body (Markdown)** es el campo histórico, que se renderiza cuando el otro está vacío. **Content (EditorJS JSON)** es lo que escribe el editor actual del LMS, con la forma `{"blocks": [...]}`; se sanea en el servidor, así que un JSON inválido se descarta en silencio en vez de rechazarse. Usa Markdown salvo que estés reproduciendo la salida del editor.

### Batch — create

```json
{
	"parameters": {
		"resource": "batch",
		"operation": "create",
		"title": "Python — enero 2026",
		"description": "Seis sesiones de tarde, en directo.",
		"batch_details": "<p>Martes y jueves, 18:00–20:00 CET.</p>",
		"instructors": "formador@acme.io",
		"start_date": "2026-01-12",
		"end_date": "2026-02-13",
		"start_time": "18:00:00",
		"end_time": "20:00:00",
		"timezone": "Europe/Madrid",
		"additionalFields": {
			"courses": "python-para-principiantes",
			"medium": "Online",
			"seat_count": 20,
			"allow_self_enrollment": true,
			"published": true,
			"certification": true
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Crear grupo",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Nueve campos obligatorios, lo que no es habitual — el controlador `LMS Batch` llama a `_validate_mandatory()` al principio de `validate()`, así que el clásico «crear vacío y rellenar después» no está disponible aquí.

**Courses** va separado por comas como Instructors, y se expande a la tabla `Batch Course`. Es lo que hace útil la inscripción a un grupo: inscribir a un estudiante en el grupo lo inscribe en cada uno de esos cursos.

El LMS valida que `end_date` no sea anterior a `start_date`, y que `start_time` sea estrictamente anterior a `end_time`.

### Batch Enrollment — create

```json
{
	"parameters": {
		"resource": "batchEnrollment",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "estudiante@example.com"
		},
		"batch": {
			"__rl": true,
			"mode": "name",
			"value": "python-enero-2026"
		},
		"additionalFields": {
			"source": "Sitio web"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Inscribir estudiante",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Es la operación más potente del nodo, y la que más efectos secundarios tiene — consulta [Las inscripciones tienen efectos secundarios](#las-inscripciones-tienen-efectos-secundarios). Requiere `Moderator` o `Batch Evaluator` para inscribir a alguien que no seas tú.

### Course Enrollment — create

Inscripción a un solo curso, sin grupo:

```json
{
	"parameters": {
		"resource": "courseEnrollment",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "estudiante@example.com"
		},
		"course": {
			"__rl": true,
			"mode": "name",
			"value": "python-para-principiantes"
		},
		"additionalFields": {
			"member_type": "Student",
			"role": "Member"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Inscribir en curso",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

`progress` no está expuesto: es propiedad del servidor. Vuelve a leerlo con un **Get Many** una vez completadas las lecciones.

### Quiz — create

```json
{
	"parameters": {
		"resource": "quiz",
		"operation": "create",
		"title": "Cuestionario de variables",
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
	"name": "Crear cuestionario",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Cada fila de **Questions** apunta a un registro `LMS Question` existente — el nodo no crea las preguntas. `total_marks` no está expuesto: el LMS suma la columna `marks`.

En **Update**, una colección Questions vacía se *descarta* en lugar de enviarse como `[]`, así que no puedes vaciar por accidente un cuestionario que solo querías renombrar. Para cambiar de verdad la lista de preguntas, envía la lista nueva completa.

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
			"comments": "<p>Solución limpia. Cuidado con el caso límite de entrada vacía.</p>",
			"evaluator": {
				"__rl": true,
				"mode": "name",
				"value": "formador@acme.io"
			}
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Corregir tarea",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Una entrega es un documento normal, no uno «submittable»: corregir es una simple actualización de campos — no hay `docstatus` que gestionar, y puedes recorregir libremente. El estado es `Pass`, `Fail`, `Not Graded` o `Not Applicable`; las tareas con `grade_assignment` desactivado se quedan en `Not Applicable`.

### Certificate — create

```json
{
	"parameters": {
		"resource": "certificate",
		"operation": "create",
		"member": {
			"__rl": true,
			"mode": "name",
			"value": "estudiante@example.com"
		},
		"issue_date": "2026-02-14",
		"template": "Certificate",
		"additionalFields": {
			"course": {
				"__rl": true,
				"mode": "name",
				"value": "python-para-principiantes"
			},
			"batch_name": {
				"__rl": true,
				"mode": "name",
				"value": "python-enero-2026"
			},
			"expiry_date": "2029-02-14",
			"published": true
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Emitir certificado",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

**Aquí crear significa upsert.** Antes de insertar, el nodo busca un certificado con el mismo par `(member, course)` y reescribe ese si existe, así que volver a ejecutar el workflow no emite un segundo certificado a la misma persona. Es el comportamiento de `lms.lms.api.save_certificate_details`, el método que usa el front-end del LMS, reproducido sobre `/api/resource`.

> **¿Por qué no llamar a `save_certificate_details`?** Porque es inservible desde una cuenta de automatización en la mayoría de los sitios. Su último gesto antes de guardar es `evaluator = get_evaluator(course, batch_name) or frappe.session.user`, y nunca lee el evaluador de sus argumentos. En cuanto el curso no tiene evaluador asignado, escribe *tu usuario de API* en un campo que enlaza a `Course Evaluator` — y Frappe responde `417 Could not find Evaluator: <usuario>`, porque una cuenta de API no es un evaluador de curso. Pasar por `/api/resource` no cuesta nada en permisos: `Moderator` y `Batch Evaluator`, los dos roles que el método admite, tienen ambos `create` sobre `LMS Certificate`, junto a `System Manager` y `Course Creator`.

Como la escritura es corriente, `evaluator` se ofrece tanto al crear como al actualizar. Déjalo vacío y el certificado simplemente no tiene evaluador; ponle el `name` de un registro `Course Evaluator` — el correo del evaluador — para firmar el certificado.

`template` es un enlace a un **Print Format**, el documento que decide cómo se maqueta el certificado. Frappe Learning trae exactamente uno, llamado `Certificate`, que es el valor por defecto aquí. Fíjate en que el campo del grupo se llama `batch_name`, no `batch`.

**El miembro ya debe estar inscrito.** `validate_criteria()` comprueba la inscripción antes de emitir: con `batch_name`, hace falta una `LMS Batch Enrollment` en ese grupo; con `course`, una `LMS Enrollment` en ese curso — el grupo tiene prioridad si se indican ambos. Sin ello, la emisión falla con « Certification cannot be issued as the member is not enrolled in this course. » Coloca un **Course Enrollment — create** antes en el flujo. Ten en cuenta además que `course` y `batch_name` aparecen en *Additional Fields* pero no son realmente opcionales: solo un `Moderator`, `Course Creator` o `Batch Evaluator` puede emitir un certificado sin ninguno de los dos.

### Course Progress — get many

Todas las lecciones que un estudiante ha completado en un curso:

```json
{
	"parameters": {
		"resource": "courseProgress",
		"operation": "getAll",
		"returnAll": true,
		"options": {
			"fields": "name,member,course,chapter,lesson,status,creation",
			"filters": "[[\"course\",\"=\",\"python-para-principiantes\"],[\"member\",\"=\",\"estudiante@example.com\"],[\"status\",\"=\",\"Complete\"]]",
			"sortField": "creation",
			"sortOrder": "asc"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Progreso del estudiante",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

Ordenar por `creation` ascendente da el orden en que el estudiante recorrió realmente el curso, algo que el orden del índice no te dirá.

### Delete

Cualquier recurso escribible, a partir de su identificador de documento:

```json
{
	"parameters": {
		"resource": "course",
		"operation": "delete",
		"documentId": {
			"__rl": true,
			"mode": "name",
			"value": "python-para-principiantes"
		}
	},
	"type": "n8n-nodes-frappe-learning.frappeLearning",
	"typeVersion": 1,
	"name": "Eliminar curso",
	"position": [0, 0],
	"credentials": { "frappeApi": { "id": "1", "name": "Cuenta Frappe" } }
}
```

El nodo devuelve `{ "success": true, "doctype": "LMS Course", "name": "python-para-principiantes" }`.

Eliminar un curso, grupo, capítulo o lección es **en cascada**, porque es la única forma en que funciona en Frappe Learning: `delete_course` retira las inscripciones, filas de progreso, certificados, reseñas y capítulos asociados, y desvincula sus cuestionarios y tareas en lugar de borrar el trabajo corregido. No es algo que añada el nodo — es lo que hace el propio LMS cuando borras desde su interfaz. No hay vuelta atrás.

## Compatibilidad

Probado con n8n 2.x y Frappe Framework v15 y v16, con Frappe Learning (`lms`). **Se requiere Frappe Learning v2.0 o posterior**, por los doctypes de inscripción descritos arriba.

Frappe v16 no cambia nada de lo que usa el nodo: `/api/resource` (la API REST v1) sigue respondiendo junto a `/api/v2/document` (presente también en la 15), `limit_start` / `limit_page_length` / `filters` / `or_filters` / `order_by` se comportan igual, y los errores siguen llevando `exception`, `exc_type` y `_server_messages`. Conviene conocer una diferencia cuando falla una credencial: una llamada sin autenticar a `frappe.auth.get_logged_user` devolvía `200 {"message":"Guest"}` en v15, mientras que v16 lanza un `PermissionError` y responde **403** — con claves incorrectas da **401** en ambas.

Más allá de los endpoints REST estándar `/api/resource`, el nodo llama a seis métodos whitelisted de `lms.lms.api`: `upsert_chapter`, `create_lesson`, `delete_chapter`, `delete_lesson`, `delete_course` y `delete_batch`. Forman parte de la propia API de front-end del LMS, así que siguen su versión y no la del framework — una release de `lms` mucho más antigua puede no tener `upsert_chapter`, y ahí es donde fallaría primero la creación de capítulos.

La app `payments` solo hace falta para cursos y grupos de pago; el LMS lanza un error explícito que remite a su documentación si activas `paid_course` o `paid_batch` sin ella.

## Recursos

- [Documentación de n8n sobre nodos comunitarios](https://docs.n8n.io/integrations/#community-nodes)
- [Documentación de la API REST de Frappe](https://docs.frappe.io/framework/user/en/api/rest)
- [Documentación de Frappe Learning](https://docs.frappe.io/learning)
- [Código fuente de Frappe Learning](https://github.com/frappe/lms)
- [Arquitectura de la credencial compartida](docs/CREDENTIALS.md)

## Historial de versiones

### 0.1.0

Versión inicial. Nodo Frappe Learning con los recursos Course, Chapter, Lesson, Batch, Course Enrollment, Batch Enrollment, Quiz, Quiz Submission, Assignment, Assignment Submission, Certificate y Course Progress, gestión de capítulos y lecciones respetuosa con el índice del curso y emisión de certificados sin duplicados vía `lms.lms.api`, la operación de corrección Evaluate y la credencial compartida `frappeApi`.

## Desarrollo

```bash
npm install
npm run build     # compila a dist/ y copia los iconos
npm run dev       # bucle de desarrollo contra un n8n local
npm run lint      # el mismo comando que ejecuta la CI
npm run lint:fix
```

No hay runner de tests en este repositorio. Verifica tus cambios con `npm run build` y después una carga real en n8n.

Consulta [AGENTS.md](AGENTS.md) para la guía completa del contribuidor.
