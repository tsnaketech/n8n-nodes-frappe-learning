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
		type: 'string',
		default: '',
		description: 'Link to an LMS Certificate record',
	},
	{
		displayName: 'Course',
		name: 'course',
		type: 'string',
		default: '',
		description: 'Link to an LMS Course record, e.g. python-for-beginners',
	},
	{
		displayName: 'Current Lesson',
		name: 'current_lesson',
		type: 'string',
		default: '',
		description: 'Link to a Course Lesson record: the lesson currently under way',
	},
	{
		displayName: 'Enrollment From Batch',
		name: 'enrollment_from_batch',
		type: 'string',
		default: '',
		description:
			'The "name" field of the batch the enrollment came from. The LMS checks that the course really belongs to that batch.',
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
		type: 'string',
		default: '',
		description: 'Link to an LMS Payment record',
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

const REQUIRED_ON_CREATE = ['member', 'course'];

export const courseEnrollmentDescription: INodeProperties[] = [
	operationsFor('courseEnrollment', 'course enrollment'),
	{
		displayName: 'Member',
		name: 'member',
		type: 'string',
		default: '',
		required: true,
		placeholder: 'student@example.com',
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['create'] } },
		description: 'Link to a User record, identified by their e-mail address',
	},
	{
		displayName: 'Course',
		name: 'course',
		type: 'string',
		default: '',
		required: true,
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['create'] } },
		description: 'Link to an LMS Course record, e.g. python-for-beginners',
	},
	documentIdField(
		'courseEnrollment',
		'The Frappe record\'s "name" field. For an enrollment it is a hash — read it from "Get Many" filtered on member and course.',
	),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add field',
		default: {},
		displayOptions: { show: { resource: ['courseEnrollment'], operation: ['create'] } },
		options: omitFields(courseEnrollmentFields, REQUIRED_ON_CREATE),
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
