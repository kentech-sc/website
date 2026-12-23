// 같은 브라우저에서 같은 글은 이 시간 동안 한 번만 조회수에 센다.
export const VIEW_COUNT_INTERVAL_MS = 24 * 60 * 60 * 1000;

// 쿠키 하나에 담을 수 있는 크기(4KB)를 넘지 않도록 최근 글만 기억한다.
const MAX_RECENT_VIEWS = 100;

/**
 * 최근 본 글 목록(쿠키 값)에 이번 글을 더한다.
 * 값은 '글 ID 앞 12자리-처음 본 시각(초, 36진수)'을 '.'으로 이은 문자열이다.
 */
export function addRecentView(
	recentViews: string,
	articleId: string,
	now = Date.now()
): { isNewView: boolean; recentViews: string } {
	const key = articleId.replaceAll('-', '').slice(0, 12);
	const entries = recentViews.split('.').filter((entry) => {
		const elapsedMs = now - parseInt(entry.split('-')[1], 36) * 1000;
		return elapsedMs >= 0 && elapsedMs < VIEW_COUNT_INTERVAL_MS;
	});

	const isNewView = !entries.some((entry) => entry.split('-')[0] === key);
	if (isNewView) entries.push(`${key}-${Math.floor(now / 1000).toString(36)}`);
	return { isNewView, recentViews: entries.slice(-MAX_RECENT_VIEWS).join('.') };
}
