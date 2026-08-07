import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, omitFields, operationsFor } from './CommonDescription';

/**
 * `LMS Enrollment` fields offered on create as well as update.
 *
 * `progress` and `purchased_certificate` are not exposed, and sending them would be futile:
 * `enforce_server_managed_fields()` reverts both to their stored value unless the caller
 * holds a privileged role. Progress is advanced by completing lessons, through
 * `LMS Course Progress`.
 *
 * `owner` is not exposed either — the controller forces it to `member` so the student can
 * update their own progress.
 */
const courseEnrollmentFields: INodeProperties[] = [
	{
		displayName: 'Certificate',
		name: 'certificate',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to an LMS Certificate record',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchLmsCertificate',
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
		displayName: 'Current Lesson',
		name: 'current_lesson',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to a Course Lesson record: the lesson currently under way',
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				typeOptions: {
					searchListMethod: 'searchCourseLesson',
					searchable: true,
					searchFilterRequired: false,
				},
			},
			{
				displayName: 'By Name',
				name: 'name',
				type: 'string',
				placeholder: '0001 Variables',
			},
		],
	},
	{
		displayName: 'Enrollment From Batch',
		name: 'enrollment_from_batch',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description:
			'The "name" field of the batch the enrollment came from. The LMS checks that the course really belongs to that batch.',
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
		displayName: 'Member Type',
		name: 'member_type',
		type: 'options',
		options: [
			{ name: 'Mentor', value: 'Mentor' },
			{ name: 'Staff', value: 'Staff' },
			{ name: 'Student', value: 'Student' },
		],
		default: 'Student',
		description: 'Nature of the participation in the course',
	},
	{
		displayName: 'Payment',
		name: 'payment',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		description: 'Link to an LMS Payment record',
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
		displayName: 'Role',
		name: 'role',
		type: 'options',
		options: [
			{ name: 'Admin', value: 'Admin' },
			{ name: 'Member', value: 'Member' },
		],
		default: 'Member',
		description: 'Role of the enrolled member within the course',
	},
];

/**
 * Fields exposed at the top level on create, outside the collection.
 *
 * The node imports this list to know which parameters to read there, so the fields
 * drawn here and the fields sent cannot drift apart.
 */
export const COURSE_ENROLLMENT_REQUIRED_ON_CREATE = ['member', 'course'];

export const courseEnrollmentDescription: INodeProperties[] = [
	operationsFor('courseEnrollment', 'course enrollment'),
	{
		displayName: 'Member',
		name: 'member',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['create'] } },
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
		displayName: 'Course',
		name: 'course',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['create'] } },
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
	documentIdField(
		'courseEnrollment',
		'The Frappe record\'s "name" field. For an enrollment it is a hash — read it from "Get Many" filtered on member and course.',
		undefined,
		'a3f9c2e1b7',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['create'] } },
		options: omitFields(courseEnrollmentFields, COURSE_ENROLLMENT_REQUIRED_ON_CREATE),
	},
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['update'] } },
		options: courseEnrollmentFields,
	},
	...getManyFields('courseEnrollment'),
];
