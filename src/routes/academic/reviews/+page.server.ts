import { withLoadErrorHandling } from '$lib/server/errors.js';
import * as ReviewUsecase from '$lib/usecase/review.usecase.js';

export const load = withLoadErrorHandling(async ({ url, locals }) => {
	const courseId = url.searchParams.get('course') ?? '';
	const professorId = url.searchParams.get('professor') ?? '';
	const query = url.searchParams.get('query')?.trim() ?? '';

	const page = Math.max(1, Number(url.searchParams.get('page') ?? '1') || 1);
	const reviewResult = await ReviewUsecase.getReviewPage(page, locals.user, {
		courseId,
		professorId,
		query
	});
	const { courses, professors, courseIdsByProfessor } =
		await ReviewUsecase.getReviewFilterOptions();

	return {
		reviewPage: reviewResult.reviewPage,
		courses,
		professors,
		courseIdsByProfessor,
		courseId,
		professorId,
		query,
		canCreateReview: reviewResult.canCreateReview
	};
});
