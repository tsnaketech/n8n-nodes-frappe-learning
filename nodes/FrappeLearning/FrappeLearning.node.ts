import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import {
	assignmentDescription,
	assignmentSubmissionDescription,
	batchDescription,
	batchEnrollmentDescription,
	certificateDescription,
	chapterDescription,
	courseDescription,
	courseEnrollmentDescription,
	courseProgressDescription,
	lessonDescription,
	quizDescription,
	quizSubmissionDescription,
} from './descriptions';
import {
	frappeApiRequest,
	frappeApiRequestAllItems,
	frappeMethodRequest,
} from './GenericFunctions';
import { getDoctype } from './types';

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
 * Fields exposed at the top level, outside the "Additional Fields" collection, because
 * the doctype marks them `reqd`. Kept here rather than in the descriptions so that the
 * execute loop has a single place to read them from.
 *
 * `LMS Batch` is the long one because its controller calls `self._validate_mandatory()`
 * itself, at the top of `validate()` — the usual "create bare, fill in later" is not an
 * option there.
 */
const REQUIRED_ON_CREATE: Record<string, string[]> = {
	course: ['title', 'short_introduction', 'description', 'instructors'],
	chapter: ['course', 'title'],
	lesson: ['chapter', 'title'],
	batch: [
		'title',
		'description',
		'batch_details',
		'instructors',
		'start_date',
		'end_date',
		'start_time',
		'end_time',
		'timezone',
	],
	courseEnrollment: ['member', 'course'],
	batchEnrollment: ['member', 'batch'],
	quiz: ['title', 'passing_percentage'],
	assignment: ['title', 'question', 'type'],
	assignmentSubmission: ['assignment', 'member'],
	certificate: ['member', 'issue_date', 'template'],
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
function buildQuizQuestions(raw: IDataObject): IDataObject[] | undefined {
	const rows = raw.question;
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
					const collected = this.getNodeParameter(collectionName, i, {}) as IDataObject;

					let body: IDataObject = { ...collected };

					// Required fields are exposed at the top level, outside the collection.
					if (operation === 'create') {
						for (const field of REQUIRED_ON_CREATE[resource] ?? []) {
							body[field] = this.getNodeParameter(field, i);
						}
					}

					body = normalizeDates(body, timeZone);
					body = expandLinkTables(resource, body);

					if (resource === 'quiz') {
						const questions = buildQuizQuestions(
							this.getNodeParameter('questions', i, {}) as IDataObject,
						);
						if (questions !== undefined) body.questions = questions;
					}

					if (operation === 'update') {
						const documentId = this.getNodeParameter('documentId', i) as string;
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
									body.course
										? ['course', '=', body.course]
										: ['course', 'is', 'not set'],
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
					const documentId = this.getNodeParameter('documentId', i) as string;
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
					const documentId = this.getNodeParameter('documentId', i) as string;

					// Four doctypes cannot be deleted through /api/resource. A course is referenced by
					// enrollments, progress rows, certificates and batches; a chapter and a lesson by
					// their reference tables, discussions and progress. `DELETE` would either raise
					// LinkExistsError or leave the outline pointing at a document that no longer
					// exists. The LMS API methods unlink all of that, then reindex what is left.
					if (resource === 'course') {
						await frappeMethodRequest.call(this, 'lms.lms.api.delete_course', { course: documentId }, i);
					} else if (resource === 'batch') {
						await frappeMethodRequest.call(this, 'lms.lms.api.delete_batch', { batch: documentId }, i);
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
					const documentId = this.getNodeParameter('documentId', i) as string;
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
