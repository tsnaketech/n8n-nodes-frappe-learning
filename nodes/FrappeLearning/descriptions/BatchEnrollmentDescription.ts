import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `LMS Batch Enrollment` fields offered on create as well as update.
 *
 * Creating one does more than it looks: `validate_course_enrollment()` opens an
 * `LMS Enrollment` for every course of the batch, and `after_insert` sends the confirmation
 * e-mail and adds the member to the batch's live classes. Enrolling someone other than
 * yourself requires the `Moderator` or `Batch Evaluator` role — `validate_owner()` throws
 * otherwise, whatever the doctype permissions say.
 */
const batchEnrollmentFields: INodeProperties[] = [
	{
		displayName: 'Batch',
		name: 'batch',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to an LMS Batch record, e.g. python-january-2026',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchLmsBatch',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'python-january-2026',
			},
		],
	},
	{
		displayName: 'Confirmation Email Sent',
		name: 'confirmation_email_sent',
		type: 'boolean',
		default: false,
		description:
			'Whether the confirmation e-mail has already gone out. Setting it true on create prevents the send.',
	},
	{
		displayName: 'Member',
		name: 'member',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to a User record, identified by their e-mail address',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchUser',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'member@example.com',
			},
		],
	},
	{
		displayName: 'Payment',
		name: 'payment',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description:
			'Link to an LMS Payment record. On a paid batch the LMS finds it on its own from the member.',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchLmsPayment',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'a3f9c2e1b7',
			},
		],
	},
	{
		displayName: 'Source Name or ID',
		name: 'source',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getLmsSources' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const BATCH_ENROLLMENT_REQUIRED_ON_CREATE = ['member', 'batch'];

export const batchEnrollmentDescription: INodeProperties[] = [
	operationsFor('batchEnrollment', 'batch enrollment'),
	{
		displayName: 'Member',
		name: 'member',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['create'] } },
		description: 'Link to a User record, identified by their e-mail address',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchUser',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'member@example.com',
			},
		],
	},
	{
		displayName: 'Batch',
		name: 'batch',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['create'] } },
		description: 'Link to an LMS Batch record, e.g. python-january-2026',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchLmsBatch',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: 'python-january-2026',
			},
		],
	},
	documentIdField(
		'batchEnrollment',
		'The Frappe record\'s "name" field. It is a hash — read it from "Get Many" filtered on member and batch.',
		undefined,
		'a3f9c2e1b7',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['create'] } },
		options: omitFields(batchEnrollmentFields, BATCH_ENROLLMENT_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['update'] } },
		options: batchEnrollmentFields,
	},
	...getManyFields('batchEnrollment'),
];
