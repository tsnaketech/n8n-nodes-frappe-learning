import type { INodeProperties } from 'n8n-workflow';

import {
	documentIdField,
	getManyFields,
	gradingOperationsFor,
	omitFields,
} from './CommonDescription';

/**
 * `LMS Assignment Submission` fields offered on create as well as update.
 *
 * `course`, `type`, `question` and `member_name` are read-only: the doctype fetches them from
 * the lesson, the assignment and the user. `assignment_title` is fetched too.
 */
const submissionFields: INodeProperties[] = [
	{
		displayName: 'Answer',
		name: 'answer',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		description: 'Answer written by the student. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Assignment',
		name: 'assignment',
		type: 'string',
		default: '',
		description: 'Link to an LMS Assignment record, e.g. ASG-00001',
	},
	{
		displayName: 'Assignment Attachment',
		name: 'assignment_attachment',
		type: 'string',
		default: '',
		placeholder: '/files/rendu-exercice-1.pdf',
		description:
			'Path of a file already present in Frappe (File doctype). The node does not upload: the file has to exist beforehand.',
	},
	{
		displayName: 'Comments',
		name: 'comments',
		type: 'string',
		typeOptions: { rows: 3 },
		default: '',
		description: 'Feedback from the grader. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Evaluator',
		name: 'evaluator',
		type: 'string',
		default: '',
		placeholder: 'correcteur@example.com',
		description: 'Link to a User record: who graded the submission',
	},
	{
		displayName: 'Lesson',
		name: 'lesson',
		type: 'string',
		default: '',
		description:
			'Link to a Course Lesson record. This is where the doctype infers the course from.',
	},
	{
		displayName: 'Member',
		name: 'member',
		type: 'string',
		default: '',
		placeholder: 'student@example.com',
		description: 'Link to a User record, identified by their e-mail address',
	},
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		options: [
			{ name: 'Fail', value: 'Fail' },
			{ name: 'Not Applicable', value: 'Not Applicable' },
			{ name: 'Not Graded', value: 'Not Graded' },
			{ name: 'Pass', value: 'Pass' },
		],
		default: 'Not Graded',
		description: 'Outcome of the grading',
	},
];

const REQUIRED_ON_CREATE = ['assignment', 'member'];

export const assignmentSubmissionDescription: INodeProperties[] = [
	gradingOperationsFor('assignmentSubmission', 'assignment submission'),
	{
		displayName: 'Assignment',
		name: 'assignment',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['assignmentSubmission'], operation: ['create'] } },
		description: 'Link to an LMS Assignment record, e.g. ASG-00001',
	},
	{
		displayName: 'Member',
		name: 'member',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'student@example.com',
		displayOptions: { show: { resource: ['assignmentSubmission'], operation: ['create'] } },
		description: 'Link to a User record, identified by their e-mail address',
	},
	documentIdField(
		'assignmentSubmission',
		'The Frappe record\'s "name" field. For a submission it looks like ASG-SUB-00001.',
		['get', 'update', 'delete', 'evaluate'],
	),
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		options: [
			{ name: 'Fail', value: 'Fail' },
			{ name: 'Not Applicable', value: 'Not Applicable' },
			{ name: 'Not Graded', value: 'Not Graded' },
			{ name: 'Pass', value: 'Pass' },
		],
		default: 'Pass',
		required: true,
		displayOptions: { show: { resource: ['assignmentSubmission'], operation: ['evaluate'] } },
		description: 'Outcome of the grading',
	},
	{
		displayName: 'Evaluation Options',
		name: 'evaluationOptions',
		type: 'collection',
		placeholder: 'Add option',
		default: {},
		displayOptions: { show: { resource: ['assignmentSubmission'], operation: ['evaluate'] } },
		options: [
			{
				displayName: 'Comments',
				name: 'comments',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				description: 'Feedback from the grader. A Text Editor field: it accepts HTML.',
			},
			{
				displayName: 'Evaluator',
				name: 'evaluator',
				type: 'string',
				default: '',
				placeholder: 'correcteur@example.com',
				description:
					'Link to a User record. By default the existing field is left as-is.',
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['assignmentSubmission'], operation: ['create'] } },
		options: omitFields(submissionFields, REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['assignmentSubmission'], operation: ['update'] } },
		options: submissionFields,
	},
	...getManyFields('assignmentSubmission'),
];
