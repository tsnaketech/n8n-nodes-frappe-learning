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
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to an LMS Batch record. The field really is called batch_name, not batch.',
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
		displayName: 'Evaluator Name or ID',
		name: 'evaluator',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getCourseEvaluators' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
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
		displayName: 'Published',
		name: 'published',
		type: 'boolean',
		default: false,
		description:
			'Whether the certificate appears on the public list of certified members and is shareable',
	},
	{
		displayName: 'Template Name or ID',
		name: 'template',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getPrintFormats' },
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
export const CERTIFICATE_REQUIRED_ON_CREATE = ['member', 'issue_date', 'template'];

export const certificateDescription: INodeProperties[] = [
	operationsFor('certificate', 'certificate'),
	{
		displayName: 'Member',
		name: 'member',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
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
		displayName: 'Issue Date',
		name: 'issue_date',
		type: 'dateTime',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		description: 'Issue date of the certificate',
	},
	{
		displayName: 'Template Name or ID',
		name: 'template',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getPrintFormats' },
		default: '',
		required: true,
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	documentIdField(
		'certificate',
		'The Frappe record\'s "name" field. For a certificate it is a hash — read it from "Get Many" filtered on member and course.',
		undefined,
		'a3f9c2e1b7',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['certificate'], operation: ['create'] } },
		options: omitFields(certificateFields, CERTIFICATE_REQUIRED_ON_CREATE),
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
