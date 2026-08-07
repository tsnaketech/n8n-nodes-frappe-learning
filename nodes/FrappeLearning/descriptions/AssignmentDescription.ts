import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/** `LMS Assignment` fields offered on create as well as update. */
const assignmentFields: INodeProperties[] = [
	{
		displayName: 'Answer',
		name: 'answer',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		description:
			'Model answer for the assignment. A Text Editor field: it accepts HTML. Shown to the student only when "Show Answer" is on.',
	},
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
		displayName: 'Grade Assignment',
		name: 'grade_assignment',
		type: 'boolean',
		default: true,
		description:
			'Whether the assignment is graded. When off, submissions stay at the "Not Applicable" status.',
	},
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		description: 'Wording of the assignment. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Show Answer',
		name: 'show_answer',
		type: 'boolean',
		default: false,
		description: 'Whether to show the model answer to the student',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'Title of the assignment',
	},
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		options: [
			{ name: 'Document', value: 'Document' },
			{ name: 'Image', value: 'Image' },
			{ name: 'PDF', value: 'PDF' },
			{ name: 'Text', value: 'Text' },
			{ name: 'URL', value: 'URL' },
		],
		default: 'Text',
		description: "Form the student's submission is expected to take",
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const ASSIGNMENT_REQUIRED_ON_CREATE = ['title', 'question', 'type'];

export const assignmentDescription: INodeProperties[] = [
	operationsFor('assignment', 'assignment'),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['assignment'], operation: ['create'] } },
		description: 'Title of the assignment',
	},
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		displayOptions: { show: { resource: ['assignment'], operation: ['create'] } },
		description: 'Wording of the assignment. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		options: [
			{ name: 'Document', value: 'Document' },
			{ name: 'Image', value: 'Image' },
			{ name: 'PDF', value: 'PDF' },
			{ name: 'Text', value: 'Text' },
			{ name: 'URL', value: 'URL' },
		],
		default: 'Text',
		required: true,
		displayOptions: { show: { resource: ['assignment'], operation: ['create'] } },
		description: "Form the student's submission is expected to take",
	},
	documentIdField(
		'assignment',
		'The Frappe record\'s "name" field. For an assignment it looks like ASG-00001.',
		undefined,
		'ASG-00001',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['assignment'], operation: ['create'] } },
		options: omitFields(assignmentFields, ASSIGNMENT_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['assignment'], operation: ['update'] } },
		options: assignmentFields,
	},
	...getManyFields('assignment'),
];
