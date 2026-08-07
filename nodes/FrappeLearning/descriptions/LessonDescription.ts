import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `Course Lesson` fields offered on create as well as update.
 *
 * `course` is not exposed: the doctype fetches it from the chapter (`fetch_from:
 * chapter.course`) and overwrites whatever is sent.
 *
 * Two fields hold the lesson body, and they are not interchangeable:
 * - `content` is what the current editor writes — an EditorJS document, i.e. JSON of the
 *   shape `{"blocks": [...]}`. It is passed through `sanitize_editorjs()` server-side, so
 *   invalid JSON is silently dropped rather than rejected.
 * - `body` is the legacy Markdown field, still rendered when `content` is empty.
 */
const lessonFields: INodeProperties[] = [
	{
		displayName: 'Body (Markdown)',
		name: 'body',
		type: 'string',
		typeOptions: { rows: 6 },
		default: '',
		description:
			'Body of the lesson in Markdown. A legacy field, rendered only when "Content" is empty.',
	},
	{
		displayName: 'Chapter',
		name: 'chapter',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to a Course Chapter record',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchCourseChapter',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: '0001 Introduction',
			},
		],
	},
	{
		displayName: 'Content (EditorJS JSON)',
		name: 'content',
		type: 'json',
		default: '',
		placeholder: '{"blocks":[{"type":"paragraph","data":{"text":"Bonjour"}}]}',
		description:
			'Body of the lesson in EditorJS format, the one the LMS editor writes. Invalid JSON is ignored server-side, not rejected.',
	},
	{
		displayName: 'File Type',
		name: 'file_type',
		type: 'options',
		options: [
			{ name: 'Document', value: 'Document' },
			{ name: 'Image', value: 'Image' },
			{ name: 'PDF', value: 'PDF' },
		],
		default: 'Document',
		description: 'Kind of attachment expected from the student for this lesson',
	},
	{
		displayName: 'Include in Preview',
		name: 'include_in_preview',
		type: 'boolean',
		default: false,
		description: 'Whether the lesson is readable without enrolling in the course',
	},
	{
		displayName: 'Instructor Content (EditorJS JSON)',
		name: 'instructor_content',
		type: 'json',
		default: '',
		description: 'Instructor-only content, in EditorJS format',
	},
	{
		displayName: 'Instructor Notes',
		name: 'instructor_notes',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		description: 'Markdown notes visible to the instructor only',
	},
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		description: 'Question asked at the end of the lesson',
	},
	{
		displayName: 'Quiz ID',
		name: 'quiz_id',
		type: 'string',
		default: '',
		description: 'The "name" field of the LMS Quiz attached to the lesson',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'Title of the lesson',
	},
	{
		displayName: 'YouTube',
		name: 'youtube',
		type: 'string',
		default: '',
		description: "ID or URL of the lesson's YouTube video",
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const LESSON_REQUIRED_ON_CREATE = ['chapter', 'title'];

export const lessonDescription: INodeProperties[] = [
	operationsFor('lesson', 'lesson'),
	{
		displayName: 'Chapter',
		name: 'chapter',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['lesson'], operation: ['create'] } },
		description: 'Link to a Course Chapter record',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchCourseChapter',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: '0001 Introduction',
			},
		],
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['lesson'], operation: ['create'] } },
		description: 'Title of the lesson',
	},
	documentIdField(
		'lesson',
		'The Frappe record\'s "name" field. For a lesson it looks like "0001 Variables" — a counter followed by the title.',
		undefined,
		'0001 Variables',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['lesson'], operation: ['create'] } },
		options: omitFields(lessonFields, LESSON_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['lesson'], operation: ['update'] } },
		options: lessonFields,
	},
	...getManyFields('lesson'),
];
