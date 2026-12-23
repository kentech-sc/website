import { fail, redirect } from '@sveltejs/kit';

import type { BoardId } from '$lib/types/board.type.js';
import type { PostId } from '$lib/types/post.type.js';

import editorActions, { readArticleForm } from '$lib/server/editor.js';
import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import { AuthorNameMode } from '$lib/types/user.type.js';
import * as BoardUsecase from '$lib/usecase/board.usecase.js';

export const load = withLoadErrorHandling(async ({ params, locals }) => {
	const postIdRaw = params.postId;
	if (!postIdRaw) throw new Error('게시글 ID가 필요합니다.');
	const postId: PostId = postIdRaw;

	const detail = await BoardUsecase.getPostDetailByPostId(
		params.boardId as BoardId,
		postId,
		locals.user
	);

	return { post: detail.post, files: detail.files, permissions: detail.postPermissions };
});

export const actions = {
	editPost: withActionErrorHandling(async ({ request, locals, params }) => {
		const postIdRaw = params.postId;
		if (!postIdRaw) return fail(400, { message: '게시글 ID가 필요합니다.' });
		const postId: PostId = postIdRaw;

		const formData = await request.formData();
		const authorNameModeRaw = formData.get('authorNameMode')?.toString() ?? null;

		// 남의 글을 고치는 운영진의 폼에는 표시 방식이 없다.
		if (
			authorNameModeRaw !== null &&
			!Object.values(AuthorNameMode).includes(authorNameModeRaw as AuthorNameMode)
		) {
			return fail(400, { message: '표시 방식이 올바르지 않습니다.' });
		}

		const { title, content, fileIds } = await readArticleForm(formData);
		const post = await BoardUsecase.editPost(
			postId,
			title,
			content,
			locals.user,
			authorNameModeRaw as AuthorNameMode | null,
			fileIds
		);
		throw redirect(302, '/boards/' + params.boardId + '/' + post.id);
	}),
	...editorActions
};
