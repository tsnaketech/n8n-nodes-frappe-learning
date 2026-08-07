import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeListSearchResult,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	ASSIGNMENT_REQUIRED_ON_CREATE,
	ASSIGNMENT_SUBMISSION_REQUIRED_ON_CREATE,
	assignmentDescription,
	assignmentSubmissionDescription,
	BATCH_ENROLLMENT_REQUIRED_ON_CREATE,
	BATCH_REQUIRED_ON_CREATE,
	batchDescription,
	batchEnrollmentDescription,
	CERTIFICATE_REQUIRED_ON_CREATE,
	certificateDescription,
	CHAPTER_REQUIRED_ON_CREATE,
	chapterDescription,
	COURSE_ENROLLMENT_REQUIRED_ON_CREATE,
	COURSE_REQUIRED_ON_CREATE,
	courseDescription,
	courseEnrollmentDescription,
	courseProgressDescription,
	LESSON_REQUIRED_ON_CREATE,
	lessonDescription,
	QUIZ_REQUIRED_ON_CREATE,
	quizDescription,
	quizSubmissionDescription,
} from './descriptions';
import {
	frappeApiRequest,
	frappeApiRequestAllItems,
	frappeMethodRequest,
} from './GenericFunctions';
import { getDoctype } from './types';
import type { FrappeLearningResource } from './types';

/** Date fields (day only) among those exposed by the node. */
const DATE_FIELDS = new Set([
	'end_date',
	'evaluation_end_date',
	'expiry_date',
	'issue_date',
	'published_on',
	'start_date',
]);

/**
 * Frappe `Time` fields among those exposed by the node. They hold a wall-clock time with no
 * date attached, in the timezone named by the batch's own `timezone` field — not the site's.
 *
 * No exposed field is a Frappe `Datetime`, hence no third set here: the LMS puts its
 * timestamps on doctypes this node does not write (`LMS Live Class`, `LMS Payment`).
 */
const TIME_FIELDS = new Set(['end_time', 'start_time']);

/** Date or datetime carrying no timezone: `2026-08-15`, `2026-08-15T17:00:00`. */
const NAIVE_DATE_PATTERN = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2}))?)?$/;

/** Bare wall-clock time: `9:00`, `09:00`, `17:30:00`. */
const NAIVE_TIME_PATTERN = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Fields each resource exposes at the top level on create, outside the collection.
 *
 * Composed from the lists the descriptions declare rather than restated here: the two
 * used to be written twice and had already drifted apart in order.
 */
const REQUIRED_ON_CREATE: Record<string, string[]> = {
	course: COURSE_REQUIRED_ON_CREATE,
	chapter: CHAPTER_REQUIRED_ON_CREATE,
	lesson: LESSON_REQUIRED_ON_CREATE,
	batch: BATCH_REQUIRED_ON_CREATE,
	courseEnrollment: COURSE_ENROLLMENT_REQUIRED_ON_CREATE,
	batchEnrollment: BATCH_ENROLLMENT_REQUIRED_ON_CREATE,
	quiz: QUIZ_REQUIRED_ON_CREATE,
	assignment: ASSIGNMENT_REQUIRED_ON_CREATE,
	assignmentSubmission: ASSIGNMENT_SUBMISSION_REQUIRED_ON_CREATE,
	certificate: CERTIFICATE_REQUIRED_ON_CREATE,
};

/**
 * Comma-separated parameters the node expands into a Frappe child table, mapped to the link
 * field of the child doctype.
 *
 * `instructors` is a Table MultiSelect of `Course Instructor`, `courses` a Table of
 * `Batch Course`. Both are `reqd` on their parent, so a plain string had to be offered
 * rather than a fixedCollection — one field to fill instead of a repeated sub-form.
 */
const LIST_TO_TABLE: Record<string, Record<string, string>> = {
	course: { instructors: 'instructor' },
	batch: { courses: 'course', instructors: 'instructor' },
};

/**
 * Formats an instant as wall-clock time in a given timezone.
 *
 * `toISOString()` would yield UTC, which is wrong here: Frappe stores *naive* dates and
 * times, interpreted in the site's timezone. A session starting at 09:00 in Paris must
 * therefore be sent as `09:00:00`, not `07:00:00`.
 */
function formatInTimeZone(date: Date, timeZone: string, part: 'date' | 'time'): string {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone,
		...(part === 'date'
			? ({ year: 'numeric', month: '2-digit', day: '2-digit' } as const)
			: ({ hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' } as const)),
	}).formatToParts(date);

	const value = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';

	return part === 'date'
		? `${value('year')}-${value('month')}-${value('day')}`
		: `${value('hour')}:${value('minute')}:${value('second')}`;
}

/**
 * n8n returns dateTime fields as ISO 8601; Frappe expects `YYYY-MM-DD` for a Date field and
 * `HH:mm:ss` for a Time field, both expressed as wall-clock values.
 *
 * A value carrying a timezone (`...Z` or `...+02:00`) is converted to `timeZone`, that of
 * the n8n workflow. A value that is already naive is passed through untouched — the user
 * entered wall-clock time, and reinterpreting it would shift it — after padding a bare
 * `9:00` into the `09:00:00` Frappe stores.
 */
function normalizeDates(fields: IDataObject, timeZone: string): IDataObject {
	const normalized: IDataObject = {};

	for (const [key, value] of Object.entries(fields)) {
		const isDate = DATE_FIELDS.has(key);
		const isTime = TIME_FIELDS.has(key);

		if (typeof value === 'string' && value !== '' && (isDate || isTime)) {
			if (isTime) {
				const naiveTime = NAIVE_TIME_PATTERN.exec(value);
				if (naiveTime !== null) {
					const [, hour, minute, seconds] = naiveTime;
					normalized[key] = `${hour.padStart(2, '0')}:${minute}:${seconds ?? '00'}`;
					continue;
				}
			} else {
				const naiveDate = NAIVE_DATE_PATTERN.exec(value);
				if (naiveDate !== null) {
					normalized[key] = naiveDate[1];
					continue;
				}
			}

			const parsed = new Date(value);
			if (!Number.isNaN(parsed.getTime())) {
				normalized[key] = formatInTimeZone(parsed, timeZone, isDate ? 'date' : 'time');
				continue;
			}
		}

		normalized[key] = value;
	}

	return normalized;
}

/**
 * Turns the comma-separated parameters of `LIST_TO_TABLE` into Frappe child rows.
 *
 * An empty value is dropped rather than sent as `[]`: on "Update" that keeps the existing
 * instructors or courses in place instead of wiping a table the user never touched. A value
 * that is already an array — an expression produced it — is left alone.
 */
function expandLinkTables(resource: string, fields: IDataObject): IDataObject {
	const mapping = LIST_TO_TABLE[resource];
	if (mapping === undefined) return fields;

	const expanded: IDataObject = { ...fields };

	for (const [fieldName, childField] of Object.entries(mapping)) {
		const raw = expanded[fieldName];
		if (typeof raw !== 'string') continue;

		const names = raw
			.split(',')
			.map((name) => name.trim())
			.filter((name) => name.length > 0);

		if (names.length === 0) {
			delete expanded[fieldName];
			continue;
		}

		expanded[fieldName] = names.map((name) => ({ [childField]: name }));
	}

	return expanded;
}

/**
 * Turns the "Questions" fixed collection into the `questions` child table of a quiz.
 * Empty means "not touched", so it is dropped rather than sent as `[]` — the same reason
 * as `expandLinkTables`, plus one specific to quizzes: `total_marks` is recomputed from this
 * table, so clearing it silently would zero the quiz.
 */
function buildQuizQuestions(raw: unknown): IDataObject[] | undefined {
	if (raw === null || typeof raw !== 'object') return undefined;

	const rows = (raw as IDataObject).question;
	if (!Array.isArray(rows) || rows.length === 0) return undefined;

	return rows as IDataObject[];
}

/** Parses a JSON parameter entered in the UI, tolerating an expression that already produced an object. */
function parseJsonParameter(
	context: IExecuteFunctions,
	value: unknown,
	parameterName: string,
	itemIndex: number,
): IDataObject | unknown[] | undefined {
	if (value === undefined || value === null || value === '') return undefined;
	if (typeof value === 'object') return value as IDataObject | unknown[];

	if (typeof value !== 'string') return undefined;

	try {
		return JSON.parse(value) as IDataObject | unknown[];
	} catch {
		throw new NodeOperationError(
			context.getNode(),
			`Parameter "${parameterName}" is not valid JSON: ${value}`,
			{
				itemIndex,
				description:
					'Expected an object {"field": "value"} or an array [["field","operator","value"]].',
			},
		);
	}
}

/** Accepts "name,title" as ["name","title"]. */
function parseFieldList(value: string): string[] {
	const trimmed = value.trim();
	if (trimmed.startsWith('[')) {
		return JSON.parse(trimmed) as string[];
	}
	return trimmed
		.split(',')
		.map((field) => field.trim())
		.filter((field) => field.length > 0);
}

/** Documents fetched per page by the "Document" locator. It asks for more through its token. */
const SEARCH_PAGE_SIZE = 50;

/**
 * Field carrying the human-readable label of a resource, when `name` is not already it.
 *
 * Most doctypes here are autonamed with a series or a hash, so a list of bare `name` values
 * would be unusable. Exceptions, left out on purpose: chapter and lesson, autonamed `format:{####} {title}` — their `name` already carries the title, so a label would repeat it.
 *
 * A wrong entry does not break the picker: `searchDocuments` retries on `name` alone when
 * Frappe rejects the field, so the list degrades to identifiers instead of erroring.
 */
const TITLE_FIELD_BY_RESOURCE: Partial<Record<FrappeLearningResource, string>> = {
	assignment: 'title',
	assignmentSubmission: 'assignment_title',
	batch: 'title',
	batchEnrollment: 'member_name',
	certificate: 'member_name',
	course: 'title',
	courseEnrollment: 'member_name',
	courseProgress: 'member_name',
	quiz: 'title',
	quizSubmission: 'member_name',
};

/** Escapes the LIKE wildcards Frappe forwards to SQL, so a literal `%` searches for `%`. */
function escapeLike(value: string): string {
	return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/**
 * Lists the documents of one doctype, filtered server-side.
 *
 * A plain dropdown is not an option: these doctypes grow without bound, so Frappe does the
 * filtering and the node only pages through the answer.
 */
async function searchIn(
	this: ILoadOptionsFunctions,
	doctype: string,
	titleField: string | undefined,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const start = Number(paginationToken ?? 0);

	const query = (title: string | undefined): IDataObject => {
		const qs: IDataObject = {
			fields: title === undefined ? ['name'] : ['name', title],
			order_by: 'modified desc',
			limit_start: start,
			limit_page_length: SEARCH_PAGE_SIZE,
		};

		if (filter) {
			const pattern = `%${escapeLike(filter)}%`;
			// On a titled doctype the search has to match either side: nobody looks a record up
			// by the identifier Frappe gave it.
			qs.or_filters =
				title === undefined
					? [['name', 'like', pattern]]
					: [
							['name', 'like', pattern],
							[title, 'like', pattern],
						];
		}

		return qs;
	};

	const fetch = async (title: string | undefined): Promise<IDataObject[]> =>
		await frappeApiRequest.call<
			ILoadOptionsFunctions,
			[IHttpRequestMethods, string, IDataObject, IDataObject, number],
			Promise<IDataObject[]>
		>(this, 'GET', `/api/resource/${encodeURIComponent(doctype)}`, {}, query(title), 0);

	let effectiveTitle = titleField;
	let documents: IDataObject[];
	if (effectiveTitle === undefined) {
		documents = await fetch(undefined);
	} else {
		try {
			documents = await fetch(effectiveTitle);
		} catch {
			// The title field is a mapping, not a contract: a customised doctype, or a Frappe
			// version that renamed it, makes the query fail. Falling back to `name` keeps the
			// picker usable rather than turning a cosmetic detail into a blocking error. The
			// retry cannot fail for the same reason, so the error it may raise is the real one.
			effectiveTitle = undefined;
			documents = await fetch(undefined);
		}
	}

	return {
		results: documents.map((document) => {
			const name = String(document.name);
			const title = effectiveTitle === undefined ? undefined : document[effectiveTitle];
			return {
				name: typeof title === 'string' && title !== '' ? `${name} — ${title}` : name,
				value: name,
			};
		}),
		// A short page is the last one; returning no token stops the locator from asking again.
		paginationToken:
			documents.length === SEARCH_PAGE_SIZE ? String(start + SEARCH_PAGE_SIZE) : undefined,
	};
}

/**
 * Lists the documents of the resource currently selected — the "Document" locator.
 *
 * The doctype comes from the `resource` parameter rather than from one of its own: that
 * mapping is what this node knows and the generic Frappe node does not.
 */
export async function searchDocuments(
	this: ILoadOptionsFunctions,
	filter?: string,
	paginationToken?: string,
): Promise<INodeListSearchResult> {
	const resource = this.getNodeParameter('resource') as string;
	return await searchIn.call(
		this,
		getDoctype(resource),
		TITLE_FIELD_BY_RESOURCE[resource as FrappeLearningResource],
		filter,
		paginationToken,
	);
}

/**
 * Builds the search method of a Link field, bound to the doctype that field points at.
 *
 * One method per target doctype, and not a single generic one, because n8n names the method
 * in the field (`searchListMethod`) and calls it with nothing but the filter and the
 * pagination token — it never says which field asked. `searchDocuments` gets away with a
 * single method only because it can read the `resource` parameter.
 */
function linkSearch(doctype: string, titleField?: string) {
	return async function (
		this: ILoadOptionsFunctions,
		filter?: string,
		paginationToken?: string,
	): Promise<INodeListSearchResult> {
		return await searchIn.call(this, doctype, titleField, filter, paginationToken);
	};
}

/**
 * Builds the dropdown method of a Link field pointing at a configuration doctype.
 *
 * Everything is fetched in one call — `limit_page_length: 0` — which is why this is reserved
 * for lists an administrator maintains: a few dozen rows at most. Anything fed by daily
 * activity gets `linkSearch` instead, so the filtering stays on Frappe's side.
 *
 * `labelField` is for the doctypes autonamed after a code: `Loan Product` is its
 * `product_code`, so the raw list would read `ZZ-R668593`. Like the search, a rejected label
 * falls back to `name` alone rather than breaking the dropdown.
 */
function linkOptions(
	doctype: string,
	{ filters = {}, labelField }: { filters?: IDataObject; labelField?: string } = {},
) {
	return async function (this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
		const fetch = async (label: string | undefined): Promise<IDataObject[]> => {
			const records = await frappeApiRequest.call<
				ILoadOptionsFunctions,
				[IHttpRequestMethods, string, IDataObject, IDataObject, number],
				Promise<IDataObject[]>
			>(
				this,
				'GET',
				`/api/resource/${encodeURIComponent(doctype)}`,
				{},
				{
					fields: label === undefined ? ['name'] : ['name', label],
					filters,
					limit_page_length: 0,
				},
				0,
			);

			return Array.isArray(records) ? records : [];
		};

		let effectiveLabel = labelField;
		let records: IDataObject[];
		if (effectiveLabel === undefined) {
			records = await fetch(undefined);
		} else {
			try {
				records = await fetch(effectiveLabel);
			} catch {
				effectiveLabel = undefined;
				records = await fetch(undefined);
			}
		}

		return records
			.map((record) => {
				const name = String(record.name);
				const label = effectiveLabel === undefined ? undefined : record[effectiveLabel];
				return {
					name: typeof label === 'string' && label !== '' ? `${name} — ${label}` : name,
					value: name,
				};
			})
			.sort((a, b) => a.name.localeCompare(b.name));
	};
}

/**
 * Replaces the resource-locator objects a collection carries with the identifiers they hold.
 *
 * A locator is stored as `{ __rl: true, mode, value }`. Reading a whole collection with
 * `getNodeParameter('additionalFields', i)` returns those objects untouched: n8n only
 * unwraps a locator when the parameter is addressed by its own path with
 * `extractValue: true`, which would mean one call per field. Spreading the collection into
 * the request body without this would send Frappe an object where it expects a name.
 *
 * Only the stored `value` is taken. That is exact here because the manual mode of these
 * locators is a plain string with no `extractValue` regex of its own — the day one gains
 * one, it has to be read through `getNodeParameter` instead.
 */
function unwrapResourceLocators(collection: IDataObject): IDataObject {
	const unwrapped: IDataObject = {};

	for (const [key, value] of Object.entries(collection)) {
		const isLocator =
			value !== null && typeof value === 'object' && '__rl' in (value as IDataObject);
		unwrapped[key] = isLocator ? ((value as IDataObject).value as IDataObject[string]) : value;
	}

	return unwrapped;
}

export class FrappeLearning implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Frappe Learning',
		name: 'frappeLearning',
		// Frappe Learning logo: opaque green #0e7159 badge with the open book knocked out in
		// white. A single file, hence the same green on both themes, by choice: the badge
		// carries its own background and holds contrast on light as well as dark.
		//
		// `icon-prefer-themed-variants` is silenced rather than worked around: the rule only
		// checks that `icon` is not a string literal, it never compares the two files, so the
		// { light, dark } form with the same path twice would satisfy it without changing a
		// single pixel on screen.
		//
		// Should monochrome variants ever be reintroduced: in n8n the key names the UI
		// theme, not the ink colour. A white icon belongs under `dark`, a black one under
		// `light` — the other way round makes them invisible.
		// eslint-disable-next-line @n8n/community-nodes/icon-prefer-themed-variants
		icon: 'file:../../icons/frappe-learning.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description:
			'Read and write the courses, chapters, lessons, batches, enrollments, quizzes, assignments and certificates of Frappe Learning (LMS)',
		defaults: {
			name: 'Frappe Learning',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [
			{
				name: 'frappeApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Assignment', value: 'assignment' },
					{ name: 'Assignment Submission', value: 'assignmentSubmission' },
					{ name: 'Batch', value: 'batch' },
					{ name: 'Batch Enrollment', value: 'batchEnrollment' },
					{ name: 'Certificate', value: 'certificate' },
					{ name: 'Chapter', value: 'chapter' },
					{ name: 'Course', value: 'course' },
					{ name: 'Course Enrollment', value: 'courseEnrollment' },
					{ name: 'Course Progress', value: 'courseProgress' },
					{ name: 'Lesson', value: 'lesson' },
					{ name: 'Quiz', value: 'quiz' },
					{ name: 'Quiz Submission', value: 'quizSubmission' },
				],
				default: 'course',
			},
			...courseDescription,
			...chapterDescription,
			...lessonDescription,
			...batchDescription,
			...courseEnrollmentDescription,
			...batchEnrollmentDescription,
			...quizDescription,
			...quizSubmissionDescription,
			...assignmentDescription,
			...assignmentSubmissionDescription,
			...certificateDescription,
			...courseProgressDescription,
		],
	};

	methods = {
		listSearch: {
			searchDocuments,
			// Doctypes fed by daily activity, so the filtering stays server-side. A title
			// field is given only where `name` is not readable on its own.
			searchCourseChapter: linkSearch('Course Chapter'),
			searchCourseLesson: linkSearch('Course Lesson'),
			searchLmsAssignment: linkSearch('LMS Assignment', 'title'),
			searchLmsBatch: linkSearch('LMS Batch', 'title'),
			searchLmsCertificate: linkSearch('LMS Certificate', 'member_name'),
			searchLmsCourse: linkSearch('LMS Course', 'title'),
			searchLmsPayment: linkSearch('LMS Payment', 'billing_name'),
			searchUser: linkSearch('User', 'full_name'),
		},
		loadOptions: {
			// Configuration doctypes: an administrator maintains them, so the whole list fits.
			getCourseEvaluators: linkOptions('Course Evaluator', { labelField: 'full_name' }),
			// Frappe seeds the full ISO list — around 150 rows — but a site enables a handful.
			// Filtering on `enabled` is what keeps this a dropdown rather than a search.
			getCurrencies: linkOptions('Currency', { filters: { enabled: 1 } }),
			getEmailTemplates: linkOptions('Email Template'),
			getGoogleMeetAccounts: linkOptions('LMS Google Meet Settings'),
			getLmsCategories: linkOptions('LMS Category'),
			getLmsSources: linkOptions('LMS Source'),
			getPrintFormats: linkOptions('Print Format'),
			getTimetableTemplates: linkOptions('LMS Timetable Template', { labelField: 'title' }),
			getZoomAccounts: linkOptions('LMS Zoom Settings'),
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		const resource = this.getNodeParameter('resource', 0) as string;
		const operation = this.getNodeParameter('operation', 0) as string;
		const doctype = getDoctype(resource);
		const basePath = `/api/resource/${encodeURIComponent(doctype)}`;
		const timeZone = this.getTimezone();

		for (let i = 0; i < items.length; i++) {
			try {
				if (operation === 'create' || operation === 'update') {
					const collectionName = operation === 'create' ? 'additionalFields' : 'updateFields';
					const collected = unwrapResourceLocators(
						this.getNodeParameter(collectionName, i, {}) as IDataObject,
					);

					let body: IDataObject = { ...collected };

					// Required fields are exposed at the top level, outside the collection.
					if (operation === 'create') {
						for (const field of REQUIRED_ON_CREATE[resource] ?? []) {
							// `extractValue` because several of these are Link fields, now resource
							// locators: read without it they arrive as `{ __rl, mode, value }`.
							body[field] = this.getNodeParameter(field, i, undefined, { extractValue: true });
						}
					}

					body = normalizeDates(body, timeZone);
					body = expandLinkTables(resource, body);

					if (resource === 'quiz') {
						// "Questions" lives inside the Additional / Update Fields collection, so it is
						// already in `body` — in the raw fixed-collection shape `{ question: [...] }`,
						// which Frappe cannot store in a Table field. Read it from there: addressing it
						// as a top-level parameter returns the default and sends that shape untouched.
						const questions = buildQuizQuestions(body.questions);
						if (questions === undefined) delete body.questions;
						else body.questions = questions;
					}

					if (operation === 'update') {
						const documentId = this.getNodeParameter('documentId', i, undefined, {
							extractValue: true,
						}) as string;
						const updated = await frappeApiRequest.call(
							this,
							'PUT',
							`${basePath}/${encodeURIComponent(documentId)}`,
							body,
							{},
							i,
						);
						returnData.push({ json: updated as IDataObject, pairedItem: { item: i } });
					} else if (resource === 'chapter') {
						// A plain POST would insert the Course Chapter but leave the course outline
						// untouched: the order — and the very membership — of a chapter lives in the
						// `Chapter Reference` child table of LMS Course, which the `course` field on
						// the chapter does not feed. `upsert_chapter` inserts both.
						const created = await frappeMethodRequest.call(
							this,
							'lms.lms.api.upsert_chapter',
							{
								title: body.title,
								course: body.course,
								is_scorm_package: 0,
							},
							i,
						);
						returnData.push({ json: created as IDataObject, pairedItem: { item: i } });
					} else if (resource === 'lesson') {
						// Same story one level down: `Lesson Reference` on Course Chapter holds the
						// lesson order. `create_lesson` appends a draft "Untitled lesson" and its
						// reference row in one transaction and hands back the docname; the real
						// fields go in right after, the way the LMS editor does it.
						const lessonName = await frappeMethodRequest.call<
							IExecuteFunctions,
							Parameters<typeof frappeMethodRequest>,
							Promise<string>
						>(this, 'lms.lms.api.create_lesson', { chapter: body.chapter }, i);

						// `chapter` is already set by create_lesson, and `course` is fetched from it.
						const lessonFields = { ...body };
						delete lessonFields.chapter;

						const created = await frappeApiRequest.call(
							this,
							'PUT',
							`${basePath}/${encodeURIComponent(lessonName)}`,
							lessonFields,
							{},
							i,
						);
						returnData.push({ json: created as IDataObject, pairedItem: { item: i } });
					} else if (resource === 'certificate') {
						// The one thing a plain POST loses against `lms.lms.api.save_certificate_details`
						// is its upsert: the method keys on (member, course) and rewrites the existing
						// certificate instead of issuing a second one to the same member. That check is
						// four lines, reproduced right below — whereas the method itself is unusable on
						// most sites. It ends on `evaluator = get_evaluator(course, batch_name) or
						// frappe.session.user` and never reads an evaluator from its arguments, so as
						// soon as the course carries no assigned evaluator it stores the API user in a
						// Link field pointing at `Course Evaluator` and Frappe answers 417
						// "Could not find Evaluator: …". An automation account is not an evaluator.
						// Going through /api/resource costs no permission either: Moderator and Batch
						// Evaluator — the two roles the method let through — both hold create on
						// LMS Certificate, alongside System Manager and Course Creator.
						const existing = await frappeApiRequest.call<
							IExecuteFunctions,
							[IHttpRequestMethods, string, IDataObject, IDataObject, number],
							Promise<IDataObject[]>
						>(
							this,
							'GET',
							basePath,
							{},
							{
								filters: [
									['member', '=', body.member],
									body.course ? ['course', '=', body.course] : ['course', 'is', 'not set'],
								],
								fields: ['name'],
								limit_page_length: 1,
							},
							i,
						);

						const certificate =
							Array.isArray(existing) && existing.length > 0
								? await frappeApiRequest.call(
										this,
										'PUT',
										`${basePath}/${encodeURIComponent(existing[0].name as string)}`,
										body,
										{},
										i,
									)
								: await frappeApiRequest.call(this, 'POST', basePath, body, {}, i);

						returnData.push({ json: certificate as IDataObject, pairedItem: { item: i } });
					} else {
						const created = await frappeApiRequest.call(this, 'POST', basePath, body, {}, i);
						returnData.push({ json: created as IDataObject, pairedItem: { item: i } });
					}
				} else if (operation === 'get') {
					const documentId = this.getNodeParameter('documentId', i, undefined, {
						extractValue: true,
					}) as string;
					const document = await frappeApiRequest.call(
						this,
						'GET',
						`${basePath}/${encodeURIComponent(documentId)}`,
						{},
						{},
						i,
					);
					returnData.push({ json: document as IDataObject, pairedItem: { item: i } });
				} else if (operation === 'delete') {
					const documentId = this.getNodeParameter('documentId', i, undefined, {
						extractValue: true,
					}) as string;

					// Four doctypes cannot be deleted through /api/resource. A course is referenced by
					// enrollments, progress rows, certificates and batches; a chapter and a lesson by
					// their reference tables, discussions and progress. `DELETE` would either raise
					// LinkExistsError or leave the outline pointing at a document that no longer
					// exists. The LMS API methods unlink all of that, then reindex what is left.
					if (resource === 'course') {
						await frappeMethodRequest.call(
							this,
							'lms.lms.api.delete_course',
							{ course: documentId },
							i,
						);
					} else if (resource === 'batch') {
						await frappeMethodRequest.call(
							this,
							'lms.lms.api.delete_batch',
							{ batch: documentId },
							i,
						);
					} else if (resource === 'chapter') {
						await frappeMethodRequest.call(
							this,
							'lms.lms.api.delete_chapter',
							{ chapter: documentId },
							i,
						);
					} else if (resource === 'lesson') {
						// `delete_lesson` needs the chapter to renumber the remaining lessons, and it
						// is not a parameter the user should have to repeat: read it off the lesson.
						const lesson = (await frappeApiRequest.call(
							this,
							'GET',
							`${basePath}/${encodeURIComponent(documentId)}`,
							{},
							{},
							i,
						)) as IDataObject;

						await frappeMethodRequest.call(
							this,
							'lms.lms.api.delete_lesson',
							{ lesson: documentId, chapter: lesson.chapter },
							i,
						);
					} else {
						await frappeApiRequest.call(
							this,
							'DELETE',
							`${basePath}/${encodeURIComponent(documentId)}`,
							{},
							{},
							i,
						);
					}

					returnData.push({
						json: { success: true, doctype, name: documentId },
						pairedItem: { item: i },
					});
				} else if (operation === 'evaluate') {
					const documentId = this.getNodeParameter('documentId', i, undefined, {
						extractValue: true,
					}) as string;
					const status = this.getNodeParameter('status', i) as string;
					const evaluationOptions = this.getNodeParameter(
						'evaluationOptions',
						i,
						{},
					) as IDataObject;

					const changes: IDataObject = { status };
					if (typeof evaluationOptions.comments === 'string' && evaluationOptions.comments !== '') {
						changes.comments = evaluationOptions.comments;
					}
					if (
						typeof evaluationOptions.evaluator === 'string' &&
						evaluationOptions.evaluator !== ''
					) {
						changes.evaluator = evaluationOptions.evaluator;
					}

					// A submission is a plain document, not a submittable one: grading is a field
					// update, so there is no docstatus transition to guard against here.
					const result = await frappeApiRequest.call(
						this,
						'PUT',
						`${basePath}/${encodeURIComponent(documentId)}`,
						changes,
						{},
						i,
					);
					returnData.push({ json: result as IDataObject, pairedItem: { item: i } });
				} else if (operation === 'getAll') {
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const options = this.getNodeParameter('options', i, {}) as IDataObject;

					const qs: IDataObject = {};

					// Without `fields`, Frappe returns the `name` column only.
					qs.fields =
						typeof options.fields === 'string' && options.fields.trim() !== ''
							? parseFieldList(options.fields)
							: ['*'];

					const filters = parseJsonParameter(this, options.filters, 'Filters (JSON)', i);
					if (filters !== undefined) qs.filters = filters;

					const orFilters = parseJsonParameter(this, options.orFilters, 'Or Filters (JSON)', i);
					if (orFilters !== undefined) qs.or_filters = orFilters;

					if (typeof options.sortField === 'string' && options.sortField.trim() !== '') {
						const sortOrder = (options.sortOrder as string) ?? 'desc';
						qs.order_by = `${options.sortField.trim()} ${sortOrder}`;
					}

					let records: IDataObject[];
					if (returnAll) {
						records = await frappeApiRequestAllItems.call(this, basePath, qs, i);
					} else {
						qs.limit_page_length = this.getNodeParameter('limit', i) as number;
						qs.limit_start = (options.offset as number) ?? 0;
						records = await frappeApiRequest.call<
							IExecuteFunctions,
							Parameters<typeof frappeApiRequest>,
							Promise<IDataObject[]>
						>(this, 'GET', basePath, {}, qs, i);
					}

					for (const record of records) {
						returnData.push({ json: record, pairedItem: { item: i } });
					}
				} else {
					throw new NodeOperationError(
						this.getNode(),
						`The operation "${operation}" is not supported`,
						{ itemIndex: i },
					);
				}
			} catch (error) {
				// frappeApiRequest already throws a NodeApiError carrying the Frappe message;
				// only unexpected errors get wrapped here.
				const nodeError =
					error instanceof NodeApiError || error instanceof NodeOperationError
						? error
						: new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });

				if (this.continueOnFail()) {
					returnData.push({
						json: { error: nodeError.message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw nodeError;
			}
		}

		return [returnData];
	}
}
