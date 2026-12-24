import { fail, redirect } from '@sveltejs/kit';

import type { SubmissionId } from '$lib/types/submission.type.js';

import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import { readRequiredText } from '$lib/server/form.js';
import { shouldCountView } from '$lib/server/view-count.js';
import * as PetitionUsecase from '$lib/usecase/petition.usecase.js';

function readSubmissionId(formData: FormData): SubmissionId {
	return (formData.get('submission-id') ?? '').toString();
}

export const load = withLoadErrorHandling(async ({ params, request, cookies, locals }) => {
	const submissionId = params.submissionId;
	if (!submissionId) throw new Error('청원 ID가 필요합니다.');

	return await PetitionUsecase.getPetitionDetail(submissionId, locals.user, {
		incrementView: shouldCountView({ request, cookies }, submissionId)
	});
});

export const actions = {
	deleteSubmission: withActionErrorHandling(async ({ request, locals }) => {
		const submissionId = readSubmissionId(await request.formData());
		if (!submissionId) return fail(400, { message: '청원 ID가 필요합니다.' });
		await PetitionUsecase.deletePetitionById(submissionId, locals.user);
		throw redirect(302, '/channel/petitions');
	}),
	supportSubmission: withActionErrorHandling(async ({ request, locals }) => {
		const submissionId = readSubmissionId(await request.formData());
		await PetitionUsecase.supportPetition(submissionId, locals.user);
	}),
	cancelSupport: withActionErrorHandling(async ({ request, locals }) => {
		const submissionId = readSubmissionId(await request.formData());
		await PetitionUsecase.cancelPetitionSupport(submissionId, locals.user);
	}),
	startReview: withActionErrorHandling(async ({ request, locals }) => {
		const submissionId = readSubmissionId(await request.formData());
		await PetitionUsecase.startPetitionReview(submissionId, locals.user);
	}),
	cancelReview: withActionErrorHandling(async ({ request, locals }) => {
		const submissionId = readSubmissionId(await request.formData());
		await PetitionUsecase.cancelPetitionReview(submissionId, locals.user);
	}),
	respond: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const submissionId = readSubmissionId(formData);
		const response = readRequiredText(formData, 'response', '답변 내용은 필수입니다.');
		await PetitionUsecase.respondToPetition(submissionId, locals.user, response);
	}),
	updateResponse: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const submissionId = readSubmissionId(formData);
		const response = readRequiredText(formData, 'response', '답변 내용은 필수입니다.');
		await PetitionUsecase.updatePetitionResponse(submissionId, locals.user, response);
	}),
	deleteResponse: withActionErrorHandling(async ({ request, locals }) => {
		const submissionId = readSubmissionId(await request.formData());
		await PetitionUsecase.deletePetitionResponse(submissionId, locals.user);
	})
};
