import type { INodeProperties } from 'n8n-workflow';

import { documentIdField, getManyFields, readOperationsFor } from './CommonDescription';

/**
 * Read-only. A quiz submission is produced by the LMS when a student sends their answers: it
 * computes `score`, `percentage` and the `result` table, and `score_out_of` /
 * `passing_percentage` are fetched from the quiz. Every writable field is therefore either
 * derived or graded — creating one by hand would record a result nobody took.
 */
export const quizSubmissionDescription: INodeProperties[] = [
	readOperationsFor('quizSubmission', 'quiz submission'),
	documentIdField(
		'quizSubmission',
		'The Frappe record\'s "name" field. It is a hash — read it from "Get Many" filtered on quiz and member.',
		['get'],
		'a3f9c2e1b7',
	),
	...getManyFields('quizSubmission'),
];
