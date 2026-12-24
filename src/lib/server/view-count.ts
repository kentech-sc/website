import type { Cookies } from '@sveltejs/kit';

import { addRecentView, VIEW_COUNT_INTERVAL_MS } from '$lib/shared/recent-views.js';

const RECENT_VIEWS_COOKIE_NAME = 'kentech-sc-recent-views';

/** 이번 요청을 조회수에 셀지 정하고, 센다면 이 브라우저에 본 글로 기록한다. */
export function shouldCountView(
	{ request, cookies }: { request: Request; cookies: Cookies },
	articleId: string
): boolean {
	// 댓글·좋아요·동의 뒤에 화면을 갱신하는 요청은 새로 본 것이 아니다.
	if (new URL(request.url).searchParams.get('x-sveltekit-invalidated') === '11') return false;

	const { isNewView, recentViews } = addRecentView(
		cookies.get(RECENT_VIEWS_COOKIE_NAME) ?? '',
		articleId
	);
	if (isNewView) {
		cookies.set(RECENT_VIEWS_COOKIE_NAME, recentViews, {
			path: '/',
			maxAge: VIEW_COUNT_INTERVAL_MS / 1000
		});
	}
	return isNewView;
}
