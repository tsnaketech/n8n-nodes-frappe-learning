import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `LMS Quiz` fields offered on create as well as update.
 *
 * `total_marks` is declared `reqd` **and** `read_only`: the controller sums the marks of the
 * `questions` table, so it is not exposed and not sent. `lesson` and `course` are read-only
 * too — a quiz is attached to a lesson from the lesson's own `quiz_id` field.
 */
const quizFields: INodeProperties[] = [
	{
		displayName: 'Duration',
		name: 'duration',
		type: 'string',
		default: '',
		placeholder: '00:30:00',
		description:
			'Maximum duration of the quiz, as HH:mm:ss. A Data field on the Frappe side, stored as-is. Empty means no limit.',
	},
	{
		displayName: 'Enable Negative Marking',
		name: 'enable_negative_marking',
		type: 'boolean',
		default: false,
		description: 'Whether a wrong answer subtracts points, as set by "Marks to Cut"',
	},
	{
		displayName: 'Limit Questions To',
		name: 'limit_questions_to',
		type: 'number',
		default: 0,
		description: 'Number of questions drawn at random from those of the quiz. 0 means all of them.',
	},
	{
		displayName: 'Marks to Cut',
		name: 'marks_to_cut',
		type: 'number',
		default: 1,
		description: 'Points subtracted per wrong answer when negative marking is on',
	},
	{
		displayName: 'Max Attempts',
		name: 'max_attempts',
		type: 'number',
		default: 0,
		description: 'Number of attempts allowed. 0 means unlimited.',
	},
	{
		displayName: 'Passing Percentage',
		name: 'passing_percentage',
		type: 'number',
		default: 50,
		typeOptions: { minValue: 0, maxValue: 100 },
		description: 'Percentage to reach in order to pass the quiz',
	},
	{
		displayName: 'Questions',
		name: 'questions',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		default: {},
		placeholder: 'Add question',
		description:
			'Questions of the quiz, in order. Each row points at an LMS Question record, which has to exist beforehand — the node does not create the questions themselves.',
		options: [
			{
				displayName: 'Question',
				name: 'question',
				values: [
					{
						displayName: 'Question',
						name: 'question',
						type: 'string',
						default: '',
						required: true,
						description: 'The "name" field of an LMS Question record',
					},
					{
						displayName: 'Marks',
						name: 'marks',
						type: 'number',
						default: 1,
						required: true,
						description: 'Points this question is worth',
					},
				],
			},
		],
	},
	{
		displayName: 'Show Answers',
		name: 'show_answers',
		type: 'boolean',
		default: true,
		description: 'Whether to reveal the correct answers once the quiz is submitted',
	},
	{
		displayName: 'Show Submission History',
		name: 'show_submission_history',
		type: 'boolean',
		default: false,
		description: 'Whether the student can see their previous attempts',
	},
	{
		displayName: 'Shuffle Questions',
		name: 'shuffle_questions',
		type: 'boolean',
		default: false,
		description: 'Whether to present the questions in a random order',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'Title of the quiz. It also generates the document\'s "name", as a slug.',
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const QUIZ_REQUIRED_ON_CREATE = ['title', 'passing_percentage'];

export const quizDescription: INodeProperties[] = [
	operationsFor('quiz', 'quiz', 'quizzes'),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['quiz'], operation: ['create'] } },
		description: 'Title of the quiz. It also generates the document\'s "name", as a slug.',
	},
	{
		displayName: 'Passing Percentage',
		name: 'passing_percentage',
		type: 'number',
		default: 50,
		required: true,
		typeOptions: { minValue: 0, maxValue: 100 },
		displayOptions: { show: { resource: ['quiz'], operation: ['create'] } },
		description: 'Percentage to reach in order to pass the quiz',
	},
	documentIdField(
		'quiz',
		'The Frappe record\'s "name" field. For a quiz it is a slug derived from the title, e.g. quiz-variables.',
		undefined,
		'quiz-variables',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['quiz'], operation: ['create'] } },
		options: omitFields(quizFields, QUIZ_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['quiz'], operation: ['update'] } },
		options: quizFields,
	},
	...getManyFields('quiz'),
];
