import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, operationsFor } from './CommonDescription';

/**
 * `Course Chapter` carries almost no data of its own: a title, the course it belongs to, and
 * the `lessons` table that holds the lesson order. Everything else on the doctype is either
 * read-only (`course_title`, fetched from the course) or SCORM plumbing filled in by the
 * server when a package is extracted.
 *
 * SCORM chapters are deliberately not exposed: `lms.lms.api.upsert_chapter` demands an
 * already-uploaded File document and unzips it server-side, which the node has no way to
 * prepare. Create them from the LMS interface.
 */
const chapterFields: INodeProperties[] = [
	{
		displayName: 'Course',
		name: 'course',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to an LMS Course record, e.g. python-for-beginners',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchLmsCourse',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'python-for-beginners',
			},
		],
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'Title of the chapter',
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const CHAPTER_REQUIRED_ON_CREATE = ['course', 'title'];

export const chapterDescription: INodeProperties[] = [
	operationsFor('chapter', 'chapter'),
	{
		displayName: 'Course',
		name: 'course',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['chapter'], operation: ['create'] } },
		description: 'Link to an LMS Course record, e.g. python-for-beginners',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchLmsCourse',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'python-for-beginners',
			},
		],
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['chapter'], operation: ['create'] } },
		description: 'Title of the chapter',
	},
	documentIdField(
		'chapter',
		'The Frappe record\'s "name" field. For a chapter it looks like "0001 Introduction" — a counter followed by the title.',
		undefined,
		'0001 Introduction',
	),
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['chapter'], operation: ['update'] } },
		options: chapterFields,
	},
	...getManyFields('chapter'),
];
