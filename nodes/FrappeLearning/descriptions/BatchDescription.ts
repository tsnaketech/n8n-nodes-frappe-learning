import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `LMS Batch` fields offered on create as well as update.
 *
 * The doctype marks nine fields `reqd`, which is why the top-level form below is long: the
 * controller calls `self._validate_mandatory()` first thing in `validate()`, so a batch
 * cannot be created in two passes the way most doctypes can.
 *
 * Left out on purpose: `custom_component` and `custom_script` (Code fields injected into the
 * batch page), `batch_details_raw`, the `assessment` / `timetable` / `timetable_legends`
 * ordered child tables, and `notification_sent`, which the publish job writes.
 */
const batchFields: INodeProperties[] = [
	{
		displayName: 'Allow Future',
		name: 'allow_future',
		type: 'boolean',
		default: true,
		description: 'Whether the batch stays listed before its start date',
	},
	{
		displayName: 'Allow Self Enrollment',
		name: 'allow_self_enrollment',
		type: 'boolean',
		default: false,
		description:
			'Whether a student may enroll themselves. When off, only a Moderator or Batch Evaluator can enroll anyone.',
	},
	{
		displayName: 'Amount',
		name: 'amount',
		type: 'number',
		default: 0,
		description: 'Price of the batch in the "Currency" given. Required when "Paid Batch" is on.',
	},
	{
		displayName: 'Amount USD',
		name: 'amount_usd',
		type: 'number',
		default: 0,
		description: 'Price in dollars, used when the visitor pays in USD',
	},
	{
		displayName: 'Batch Details',
		name: 'batch_details',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		description: 'Full presentation of the batch. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Category Name or ID',
		name: 'category',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getLmsCategories' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Certification',
		name: 'certification',
		type: 'boolean',
		default: false,
		description: 'Whether the batch issues a certificate to its students',
	},
	{
		displayName: 'Conferencing Provider',
		name: 'conferencing_provider',
		type: 'options',
		options: [
			{ name: 'Google Meet', value: 'Google Meet' },
			{ name: 'Zoom', value: 'Zoom' },
		],
		default: 'Zoom',
		description: 'Service used for the live classes of this batch',
	},
	{
		displayName: 'Confirmation Email Template Name or ID',
		name: 'confirmation_email_template',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getEmailTemplates' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Courses',
		name: 'courses',
		type: 'string',
		default: '',
		placeholder: 'python-for-beginners,advanced-git',
		description:
			'Comma-separated "name" fields of LMS Course records. The node turns them into rows of the Batch Course table. Enrolling a student in the batch enrolls them in these courses too.',
	},
	{
		displayName: 'Currency Name or ID',
		name: 'currency',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getCurrencies' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		description: 'Short summary shown on the batch card',
	},
	{
		displayName: 'End Date',
		name: 'end_date',
		type: 'dateTime',
		default: '',
		description: 'End date. The LMS rejects a date earlier than "Start Date".',
	},
	{
		displayName: 'End Time',
		name: 'end_time',
		type: 'string',
		default: '',
		placeholder: '17:00:00',
		description: 'End time of the sessions, as HH:mm:ss. Must be strictly later than "Start Time".',
	},
	{
		displayName: 'Evaluation',
		name: 'evaluation',
		type: 'boolean',
		default: false,
		description: 'Whether the batch ends with a certification evaluation',
	},
	{
		displayName: 'Evaluation End Date',
		name: 'evaluation_end_date',
		type: 'dateTime',
		default: '',
		description: 'Deadline for taking the certification evaluation',
	},
	{
		displayName: 'Google Meet Account Name or ID',
		name: 'google_meet_account',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getGoogleMeetAccounts' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Instructors',
		name: 'instructors',
		type: 'string',
		default: '',
		placeholder: 'teacher@example.com,tutor@example.com',
		description:
			'Comma-separated list of Frappe user e-mails. The node turns them into rows of the Course Instructor table.',
	},
	{
		displayName: 'Medium',
		name: 'medium',
		type: 'options',
		options: [
			{ name: 'Offline', value: 'Offline' },
			{ name: 'Online', value: 'Online' },
		],
		default: 'Online',
		description: 'How the sessions are held',
	},
	{
		displayName: 'Meta Image',
		name: 'meta_image',
		type: 'string',
		default: '',
		placeholder: '/files/python-batch.png',
		description:
			'Path of a file already present in Frappe (File doctype), used as the preview when sharing',
	},
	{
		displayName: 'Paid Batch',
		name: 'paid_batch',
		type: 'boolean',
		default: false,
		description:
			'Whether the batch is paid. Requires the Frappe Payments app installed on the site, plus "Amount" and "Currency".',
	},
	{
		displayName: 'Published',
		name: 'published',
		type: 'boolean',
		default: false,
		description:
			'Whether the batch is visible to students. Turning it true sends a notification to the students.',
	},
	{
		displayName: 'Seat Count',
		name: 'seat_count',
		type: 'number',
		default: 0,
		description:
			'Number of seats. Once reached, the LMS refuses any further enrollment. 0 means unlimited.',
	},
	{
		displayName: 'Show Live Class',
		name: 'show_live_class',
		type: 'boolean',
		default: false,
		description: 'Whether to show the live class section on the batch page',
	},
	{
		displayName: 'Start Date',
		name: 'start_date',
		type: 'dateTime',
		default: '',
		description: 'Start date of the batch',
	},
	{
		displayName: 'Start Time',
		name: 'start_time',
		type: 'string',
		default: '',
		placeholder: '09:00:00',
		description: 'Start time of the sessions, as HH:mm:ss',
	},
	{
		displayName: 'Timetable Template Name or ID',
		name: 'timetable_template',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getTimetableTemplates' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},
	{
		displayName: 'Timezone',
		name: 'timezone',
		type: 'string',
		default: '',
		placeholder: 'Europe/Paris',
		description: 'Timezone in which "Start Time" and "End Time" are expressed',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'Title of the batch. It also generates the document\'s "name", as a slug.',
	},
	{
		displayName: 'Video Link',
		name: 'video_link',
		type: 'string',
		default: '',
		description: 'Path of a preview video already uploaded to Frappe',
	},
	{
		displayName: 'Zoom Account Name or ID',
		name: 'zoom_account',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getZoomAccounts' },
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
export const BATCH_REQUIRED_ON_CREATE = [
	'title',
	'description',
	'batch_details',
	'instructors',
	'start_date',
	'end_date',
	'start_time',
	'end_time',
	'timezone',
];

export const batchDescription: INodeProperties[] = [
	operationsFor('batch', 'batch', 'batches'),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'Title of the batch. It also generates the document\'s "name", as a slug.',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'Short summary shown on the batch card',
	},
	{
		displayName: 'Batch Details',
		name: 'batch_details',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'Full presentation of the batch. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Instructors',
		name: 'instructors',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'teacher@example.com,tutor@example.com',
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description:
			'Comma-separated list of Frappe user e-mails. The node turns them into rows of the Course Instructor table.',
	},
	{
		displayName: 'Start Date',
		name: 'start_date',
		type: 'dateTime',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'Start date of the batch',
	},
	{
		displayName: 'End Date',
		name: 'end_date',
		type: 'dateTime',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'End date. The LMS rejects a date earlier than "Start Date".',
	},
	{
		displayName: 'Start Time',
		name: 'start_time',
		type: 'string',
		default: '09:00:00',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'Start time of the sessions, as HH:mm:ss',
	},
	{
		displayName: 'End Time',
		name: 'end_time',
		type: 'string',
		default: '17:00:00',
		required: true,
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'End time of the sessions, as HH:mm:ss. Must be strictly later than "Start Time".',
	},
	{
		displayName: 'Timezone',
		name: 'timezone',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'Europe/Paris',
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		description: 'Timezone in which "Start Time" and "End Time" are expressed',
	},
	documentIdField(
		'batch',
		'The Frappe record\'s "name" field. For a batch it is a slug derived from the title, e.g. python-january-2026.',
		undefined,
		'python-january-2026',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['batch'], operation: ['create'] } },
		options: omitFields(batchFields, BATCH_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['batch'], operation: ['update'] } },
		options: batchFields,
	},
	...getManyFields('batch'),
];
