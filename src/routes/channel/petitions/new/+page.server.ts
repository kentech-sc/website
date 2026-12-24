import { redirect } from '@sveltejs/kit';

import editorActions, { readArticleForm } from '$lib/server/editor.js';
import { withActionErrorHandling } from '$lib/server/errors.js';
import * as PetitionUsecase from '$lib/usecase/petition.usecase.js';

export const load = ({ locals }) => {
	return {
		user: locals.user
	};
};

export const actions = {
	createPetition: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();

		const { title, content, fileIds } = await readArticleForm(formData);
		const petition = await PetitionUsecase.createPetition(title, content, locals.user, fileIds);

		throw redirect(302, '/channel/petitions/' + petition.id);
	}),
	...editorActions
};
