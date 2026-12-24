import { fail, redirect } from '@sveltejs/kit';

import editorActions, { readArticleForm } from '$lib/server/editor.js';
import { withActionErrorHandling } from '$lib/server/errors.js';
import { BoardId } from '$lib/types/board.type.js';
import { AuthorNameMode } from '$lib/types/user.type.js';
import * as BoardUsecase from '$lib/usecase/board.usecase.js';

export const load = () => {};

export const actions = {
	createPost: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const authorNameModeRaw = (formData.get('authorNameMode') ?? '').toString();

		if (!Object.values(AuthorNameMode).includes(authorNameModeRaw as AuthorNameMode)) {
			return fail(400, { message: '표시 방식이 올바르지 않습니다.' });
		}

		const { title, content, fileIds } = await readArticleForm(formData);
		const post = await BoardUsecase.createPost(
			BoardId.Bylaw,
			title,
			content,
			locals.user,
			authorNameModeRaw as AuthorNameMode,
			fileIds
		);

		throw redirect(302, '/bylaws/' + post.id);
	}),
	...editorActions
};
