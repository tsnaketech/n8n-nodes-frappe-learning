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
		type: 'string',
		default: '',
		description: 'Link to an LMS Batch record, e.g. python-january-2026',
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
		type: 'string',
		default: '',
		placeholder: 'student@example.com',
		description: 'Link to a User record, identified by their e-mail address',
	},
	{
		displayName: 'Payment',
		name: 'payment',
		type: 'string',
		default: '',
		description:
			'Link to an LMS Payment record. On a paid batch the LMS finds it on its own from the member.',
	},
	{
		displayName: 'Source',
		name: 'source',
		type: 'string',
		default: '',
		description:
			'Link to an LMS Source record: which channel the student came through',
	},
];

const REQUIRED_ON_CREATE = ['member', 'batch'];

export const batchEnrollmentDescription: INodeProperties[] = [
	operationsFor('batchEnrollment', 'batch enrollment'),
	{
		displayName: 'Member',
		name: 'member',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'student@example.com',
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['create'] } },
		description: 'Link to a User record, identified by their e-mail address',
	},
	{
		displayName: 'Batch',
		name: 'batch',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['create'] } },
		description: 'Link to an LMS Batch record, e.g. python-january-2026',
	},
	documentIdField(
		'batchEnrollment',
		'The Frappe record\'s "name" field. It is a hash — read it from "Get Many" filtered on member and batch.',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['batchEnrollment'], operation: ['create'] } },
		options: omitFields(batchEnrollmentFields, REQUIRED_ON_CREATE),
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
