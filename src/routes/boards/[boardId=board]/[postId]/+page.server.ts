import { fail, redirect } from '@sveltejs/kit';

import type { BoardId } from '$lib/types/board.type.js';
import type { CommentId } from '$lib/types/comment.type.js';
import type { PostId } from '$lib/types/post.type.js';

import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import { readRequiredText } from '$lib/server/form.js';
import { AuthorNameMode } from '$lib/types/user.type.js';
import * as BoardUsecase from '$lib/usecase/board.usecase.js';

export const load = withLoadErrorHandling(async ({ params, request, locals }) => {
	const postIdRaw = params.postId;
	if (!postIdRaw) throw new Error('게시글 ID가 필요합니다.');
	const postId: PostId = postIdRaw;

	const shouldIncrementView =
		new URL(request.url).searchParams.get('x-sveltekit-invalidated') !== '11';
	const detail = await BoardUsecase.getPostDetailByPostId(
		params.boardId as BoardId,
		postId,
		locals.user,
		{
			incrementView: shouldIncrementView
		}
	);

	return {
		post: detail.post,
		comments: detail.comments,
		files: detail.files,
		postPermissions: detail.postPermissions,
		commentPermissions: detail.commentPermissions,
		canCreateComment: detail.canCreateComment
	};
});

export const actions = {
	deletePost: withActionErrorHandling(async ({ request, locals, params }) => {
		const formData = await request.formData();
		const postIdRaw = (formData.get('post-id') ?? '').toString();
		const postId: PostId = postIdRaw;
		await BoardUsecase.deletePostById(postId, locals.user);
		throw redirect(302, '/boards/' + params.boardId);
	}),
	likePost: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const postIdRaw = (formData.get('post-id') ?? '').toString();
		const postId: PostId = postIdRaw;
		await BoardUsecase.likePost(postId, locals.user);
	}),
	unlikePost: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const postIdRaw = (formData.get('post-id') ?? '').toString();
		const postId: PostId = postIdRaw;
		await BoardUsecase.unlikePost(postId, locals.user);
	}),
	createComment: withActionErrorHandling(async ({ request, locals, params }) => {
		const postIdRaw = params.postId;
		if (!postIdRaw) return fail(400, { message: '게시글 ID가 필요합니다.' });
		const postId: PostId = postIdRaw;
		const formData = await request.formData();
		const content = readRequiredText(formData, 'content', '내용은 필수입니다.');

		const authorNameModeRaw = (formData.get('authorNameMode') ?? '').toString();
		if (!Object.values(AuthorNameMode).includes(authorNameModeRaw as AuthorNameMode)) {
			return fail(400, { message: '표시 방식이 올바르지 않습니다.' });
		}

		await BoardUsecase.createCommentAndUpdatePost(
			postId,
			content,
			locals.user,
			authorNameModeRaw as AuthorNameMode
		);
	}),
	deleteComment: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const commentIdRaw = (formData.get('comment-id') ?? '').toString();
		const commentId: CommentId = commentIdRaw;
		await BoardUsecase.deleteCommentAndUpdatePost(commentId, locals.user);
		return { commentIdRaw };
	})
};
