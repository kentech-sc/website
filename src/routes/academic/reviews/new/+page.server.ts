import { fail, redirect } from '@sveltejs/kit';

import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import { readRequiredText } from '$lib/server/form.js';
import * as ReviewUsecase from '$lib/usecase/review.usecase.js';

export const load = withLoadErrorHandling(async ({ locals }) => {
	return await ReviewUsecase.getReviewFormOptions(locals.user);
});

export const actions = {
	createReview: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();

		const offeringId = (formData.get('offeringId') ?? '').toString();
		const title = readRequiredText(formData, 'title');
		const score = {
			assignment: Number(formData.get('assignmentScore')),
			lecture: Number(formData.get('lectureScore')),
			exam: Number(formData.get('examScore')),
			satisfaction: Number(formData.get('satisfactionScore'))
		};
		const comment = readRequiredText(formData, 'comment');

		if (!offeringId) return fail(400, { message: '수강한 개설강좌를 선택해 주세요.' });

		const { review, ticketIssued } = await ReviewUsecase.createReview(
			{
				offeringId,
				userId: locals.user.id,
				title,
				score,
				comment
			},
			locals.user
		);

		// 이벤트 응모권이 나왔으면 상세 화면에서 안내 창을 띄운다.
		throw redirect(302, `/academic/reviews/${review.id}${ticketIssued ? '?ticket=issued' : ''}`);
	})
};
