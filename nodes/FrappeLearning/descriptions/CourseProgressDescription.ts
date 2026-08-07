import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, readOperationsFor } from './CommonDescription';

/**
 * Read-only. One row per lesson completed by a student. Writing it directly would be a trap:
 * `LMS Course Progress.on_update` recomputes the `progress` percentage of the matching
 * `LMS Enrollment`, and the LMS advances `current_lesson` in the same transaction. The
 * supported way to mark a lesson done is the student's own action in the interface, or
 * `lms.lms.api.mark_lesson_progress`.
 *
 * Useful in a workflow as the trigger of a report: "Get Many" filtered on `course` and
 * `member` gives the detail behind the percentage shown on the enrollment.
 */
export const courseProgressDescription: INodeProperties[] = [
	readOperationsFor('courseProgress', 'course progress record', 'course progress records'),
	documentIdField(
		'courseProgress',
		'The Frappe record\'s "name" field. It is a hash — read it from "Get Many" filtered on member and lesson.',
		['get'],
		'a3f9c2e1b7',
	),
	...getManyFields('courseProgress'),
];
