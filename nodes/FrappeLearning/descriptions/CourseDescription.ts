import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `LMS Course` fields offered on create as well as update.
 *
 * Left out on purpose: `status`, `enrollments`, `lessons`, `rating` and `notification_sent`
 * are read-only rollups the LMS recomputes, and `chapters` / `related_courses` are ordered
 * child tables — a chapter is attached to its course through the Chapter resource, which
 * goes through the LMS API so the outline order stays consistent.
 */
const courseFields: INodeProperties[] = [
	{
		displayName: 'Amount USD',
		name: 'amount_usd',
		type: 'number',
		default: 0,
		description: 'Price in dollars, used when the visitor pays in USD',
	},
	{
		displayName: 'Card Gradient',
		name: 'card_gradient',
		type: 'options',
		options: [
			{ name: 'Amber', value: 'Amber' },
			{ name: 'Blue', value: 'Blue' },
			{ name: 'Cyan', value: 'Cyan' },
			{ name: 'Gray', value: 'Gray' },
			{ name: 'Green', value: 'Green' },
			{ name: 'Orange', value: 'Orange' },
			{ name: 'Pink', value: 'Pink' },
			{ name: 'Purple', value: 'Purple' },
			{ name: 'Red', value: 'Red' },
			{ name: 'Teal', value: 'Teal' },
			{ name: 'Violet', value: 'Violet' },
			{ name: 'Yellow', value: 'Yellow' },
		],
		default: 'Blue',
		description: 'Gradient of the thumbnail shown when the course has no image',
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
		displayName: 'Course Price',
		name: 'course_price',
		type: 'number',
		default: 0,
		description: 'Price of the course in the "Currency" given. Required when "Paid Course" is on.',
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
		typeOptions: { rows: 4 },
		default: '',
		description: 'Long description of the course. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Disable Self Learning',
		name: 'disable_self_learning',
		type: 'boolean',
		default: false,
		description:
			'Whether to block self-enrollment on the course. When on, only a Moderator, Course Creator or Batch Evaluator can create an enrollment.',
	},
	{
		displayName: 'Enable Certification',
		name: 'enable_certification',
		type: 'boolean',
		default: false,
		description:
			'Whether to issue a certificate of completion. Incompatible with "Paid Certificate": the LMS rejects both at once.',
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
		displayName: 'Featured',
		name: 'featured',
		type: 'boolean',
		default: false,
		description: 'Whether to highlight the course on the LMS home page',
	},
	{
		displayName: 'Image',
		name: 'image',
		type: 'string',
		default: '',
		placeholder: '/files/python-course.png',
		description:
			'Path of a file already present in Frappe (File doctype). The node does not upload: the file has to exist beforehand.',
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
		displayName: 'Paid Certificate',
		name: 'paid_certificate',
		type: 'boolean',
		default: false,
		description:
			'Whether the certificate is sold separately after an evaluation. Requires "Evaluator" and "Timezone".',
	},
	{
		displayName: 'Paid Course',
		name: 'paid_course',
		type: 'boolean',
		default: false,
		description:
			'Whether the course is paid. Requires the Frappe Payments app installed on the site, plus "Course Price" and "Currency".',
	},
	{
		displayName: 'Published',
		name: 'published',
		type: 'boolean',
		default: false,
		description:
			'Whether the course is visible to students. The LMS refuses an enrollment on an unpublished course, except for a privileged role.',
	},
	{
		displayName: 'Published On',
		name: 'published_on',
		type: 'dateTime',
		default: '',
		description:
			'Publication date. Left empty, the LMS sets it to today the moment "Published" turns true.',
	},
	{
		displayName: 'Short Introduction',
		name: 'short_introduction',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		description: 'One or two sentences shown on the course card',
	},
	{
		displayName: 'Tags',
		name: 'tags',
		type: 'string',
		default: '',
		placeholder: 'python,beginner',
		description: 'Comma-separated keywords, stored as-is in a text field',
	},
	{
		displayName: 'Timezone',
		name: 'timezone',
		type: 'string',
		default: '',
		placeholder: 'Europe/Paris',
		description:
			'Timezone used to schedule certificate evaluations. Required for a paid certificate.',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		description: 'Title of the course. It also generates the document\'s "name", as a slug.',
	},
	{
		displayName: 'Upcoming',
		name: 'upcoming',
		type: 'boolean',
		default: false,
		description: 'Whether to show the course as upcoming rather than open for enrollment',
	},
	{
		displayName: 'Video Link',
		name: 'video_link',
		type: 'string',
		default: '',
		description:
			'Preview video: a YouTube or Vimeo URL, or the path of an uploaded file. Stored as-is.',
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const COURSE_REQUIRED_ON_CREATE = [
	'title',
	'short_introduction',
	'description',
	'instructors',
];

export const courseDescription: INodeProperties[] = [
	operationsFor('course', 'course'),
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['course'], operation: ['create'] } },
		description: 'Title of the course. It also generates the document\'s "name", as a slug.',
	},
	{
		displayName: 'Short Introduction',
		name: 'short_introduction',
		type: 'string',
		typeOptions: { rows: 2 },
		default: '',
		required: true,
		displayOptions: { show: { resource: ['course'], operation: ['create'] } },
		description: 'One or two sentences shown on the course card',
	},
	{
		displayName: 'Description',
		name: 'description',
		type: 'string',
		typeOptions: { rows: 4 },
		default: '',
		required: true,
		displayOptions: { show: { resource: ['course'], operation: ['create'] } },
		description: 'Long description of the course. A Text Editor field: it accepts HTML.',
	},
	{
		displayName: 'Instructors',
		name: 'instructors',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'teacher@example.com,tutor@example.com',
		displayOptions: { show: { resource: ['course'], operation: ['create'] } },
		description:
			'Comma-separated list of Frappe user e-mails. The node turns them into rows of the Course Instructor table.',
	},
	documentIdField(
		'course',
		'The Frappe record\'s "name" field. For a course it is a slug derived from the title, e.g. python-for-beginners.',
		undefined,
		'python-for-beginners',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['course'], operation: ['create'] } },
		options: omitFields(courseFields, COURSE_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['course'], operation: ['update'] } },
		options: courseFields,
	},
	...getManyFields('course'),
];
