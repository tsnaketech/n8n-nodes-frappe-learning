/**
 * Mapping from n8n resource to Frappe doctype.
 *
 * Names verified against github.com/frappe/lms (branch `develop`), directory
 * `lms/lms/doctype/`. Watch the prefixes: they are not uniform. The course outline uses
 * `Course Chapter` and `Course Lesson` — **without** the `LMS ` prefix — while everything
 * else is prefixed (`LMS Course`, `LMS Batch`, …). Getting this wrong yields a 404 on
 * `/api/resource/...` that reads like a permission problem.
 *
 * Both enrollment doctypes moved in **LMS v2.0**, and a pre-2.0 site answers 404 on them:
 * - `LMS Enrollment` is what older versions called `LMS Batch Membership`
 *   (`lms.patches.v2_0.delete_old_enrollment_doctypes`).
 * - `LMS Batch Enrollment` did not exist at all: batch students were rows of a `Batch Student`
 *   child table hanging off `LMS Batch`. Issue frappe/lms#724 asked for a standalone doctype
 *   "like Course Enrolment"; `lms.patches.v2_0.migrate_batch_student_data` copies the old
 *   rows over, then the `Batch Student` doctype is dropped. There is therefore no way to
 *   support both shapes from one path — this node targets v2.0 and later.
 */
export const DOCTYPE_BY_RESOURCE = {
	course: 'LMS Course',
	chapter: 'Course Chapter',
	lesson: 'Course Lesson',
	batch: 'LMS Batch',
	courseEnrollment: 'LMS Enrollment',
	batchEnrollment: 'LMS Batch Enrollment',
	quiz: 'LMS Quiz',
	quizSubmission: 'LMS Quiz Submission',
	assignment: 'LMS Assignment',
	assignmentSubmission: 'LMS Assignment Submission',
	certificate: 'LMS Certificate',
	courseProgress: 'LMS Course Progress',
} as const;

export type FrappeLearningResource = keyof typeof DOCTYPE_BY_RESOURCE;

export function getDoctype(resource: string): string {
	const doctype = DOCTYPE_BY_RESOURCE[resource as FrappeLearningResource];
	if (doctype === undefined) {
		throw new Error(`Resource inconnue : ${resource}`);
	}
	return doctype;
}
