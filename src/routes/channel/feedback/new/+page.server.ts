import { fail, redirect } from '@sveltejs/kit';

import editorActions, { readArticleForm } from '$lib/server/editor.js';
import { withActionErrorHandling } from '$lib/server/errors.js';
import { isSubmissionCategory } from '$lib/shared/submission.js';
import { SubmissionKind } from '$lib/types/submission.type.js';
import { AuthorNameMode } from '$lib/types/user.type.js';
import * as FeedbackUsecase from '$lib/usecase/feedback.usecase.js';

const FEEDBACK_DISPLAY_TYPES: AuthorNameMode[] = [
	AuthorNameMode.RealName,
	AuthorNameMode.Nickname,
	AuthorNameMode.Anonymous
];

export const load = () => {};

export const actions = {
	createFeedback: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const category = (formData.get('category') ?? '').toString();
		const authorNameMode = (formData.get('authorNameMode') ?? '').toString();

		if (!isSubmissionCategory(category)) {
			return fail(400, { message: '담당 분야가 올바르지 않습니다.' });
		}
		if (!FEEDBACK_DISPLAY_TYPES.includes(authorNameMode as AuthorNameMode)) {
			return fail(400, { message: '표시 방식이 올바르지 않습니다.' });
		}

		const { title, content, fileIds } = await readArticleForm(formData);
		const submission = await FeedbackUsecase.createFeedback(
			SubmissionKind.Feedback,
			category,
			authorNameMode as AuthorNameMode,
			title,
			content,
			locals.user,
			fileIds
		);
		throw redirect(302, '/channel/feedback/' + submission.id);
	}),
	...editorActions
};
