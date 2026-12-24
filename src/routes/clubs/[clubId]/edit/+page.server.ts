import { redirect } from '@sveltejs/kit';

import editorActions, { readEditorContent } from '$lib/server/editor.js';
import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import * as ClubService from '$lib/services/club.service.js';

export const load = withLoadErrorHandling(async ({ params, locals }) => {
	const clubId = params.clubId ?? '';
	await ClubService.assertClubEditor(clubId, locals.user);
	const { club, files } = await ClubService.getClubDetail(clubId, locals.user);
	return { club, files };
});

export const actions = {
	editClub: withActionErrorHandling(async ({ request, locals, params }) => {
		const clubId = params.clubId ?? '';
		const formData = await request.formData();
		const { content, fileIds } = await readEditorContent(formData, '소개 내용을 입력해 주세요.');
		await ClubService.editClubIntroduction(
			clubId,
			{
				category: String(formData.get('category') ?? ''),
				summary: String(formData.get('summary') ?? ''),
				content,
				fileIds
			},
			locals.user
		);
		throw redirect(302, '/clubs/' + clubId);
	}),
	...editorActions
};
