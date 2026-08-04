import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `LMS Certificate` fields.
 *
 * `template` is `reqd`: it points at a **Print Format**, the document that decides how the
 * certificate is rendered. Frappe Learning ships exactly one, named "Certificate", which is the
 * value to use unless the site defines its own.
 *
 * Create and update take the same fields. Both go through /api/resource, `evaluator` included:
 * `lms.lms.api.save_certificate_details` is deliberately not used, since it overwrites
 * `evaluator` with the session user and fails on any site whose courses carry no assigned
 * evaluator. See the certificate branch of FrappeLearning.node.ts.
 */
const certificateFields: INodeProperties[] = [
	{
		displayName: 'Batch Name',
		name: 'batch_name',
		type: 'string',
		default: '',
		description:
			'Link to an LMS Batch record. The field really is called batch_name, not batch.',
	},
	{
		displayName: 'Course',
		name: 'course',
		type: 'string',
		default: '',
		description: 'Link to an LMS Course record, e.g. python-for-beginners',
	},
	{
		displayName: 'Evaluator',
		name: 'evaluator',
		type: 'string',
		default: '',
		description:
			'Link to a Course Evaluator record, whose "name" is the evaluator\'s e-mail address',
	},
	{
		displayName: 'Expiry Date',
		name: 'expiry_date',
		type: 'dateTime',
		default: '',
		description: 'Expiry date of the certificate. Empty means it never expires.',
	},
	{
		displayName: 'Issue Date',
		name: 'issue_date',
		type: 'dateTime',
		default: '',
		description: 'Issue date of the certificate',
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
		displayName: 'Published',
		name: 'published',
		type: 'boolean',
		default: false,
		description:
			'Whether the certificate appears on the public list of certified members and is shareable',
	},
	{
		displayName: 'Template',
		name: 'template',
		type: 'string',
		default: '',
		placeholder: 'Certificate',
		description:
			'Link to a Print Format record, the document that decides how the certificate is laid out',
	},
];

const REQUIRED_ON_CREATE = ['member', 'issue_date', 'template'];

export const certificateDescription: INodeProperties[] = [
	operationsFor('certificate', 'certificate'),
	{
		displayName: 'Member',
		name: 'member',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'student@example.com',
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		description: 'Link to a User record, identified by their e-mail address',
	},
	{
		displayName: 'Issue Date',
		name: 'issue_date',
		type: 'dateTime',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		description: 'Issue date of the certificate',
	},
	{
		displayName: 'Template',
		name: 'template',
		type: 'string',
		default: 'Certificate',
		required: true,
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		description:
			'Link to a Print Format record, the document that decides how the certificate is laid out',
	},
	documentIdField(
		'certificate',
		'The Frappe record\'s "name" field. For a certificate it is a hash — read it from "Get Many" filtered on member and course.',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		options: omitFields(certificateFields, REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['certificate'], operation: ['update'] } },
		options: certificateFields,
	},
	...getManyFields('certificate'),
];
