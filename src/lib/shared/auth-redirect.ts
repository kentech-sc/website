// 로그인이 필요한 경로와, 로그인 뒤 원래 페이지로 돌려보내는 주소를 다룬다.
// 서버 훅과 로그인 버튼이 함께 쓰므로 순수 함수로 둔다.

const LOGIN_REQUIRED_PATHS: readonly RegExp[] = [
	/^\/academic(?:\/|$)/,
	/^\/admin(?:\/|$)/,
	/^\/profile(?:\/|$)/,
	/^\/search(?:\/|$)/,
	/^\/events(?:\/|$)/,
	/^\/life\/meetups(?:\/|$)/,
	/^\/channel\/petitions(?:\/|$)/,
	/^\/channel\/feedback\/new\/?$/,
	/^\/boards\/(?:free|notice)\/(?:new|[^/]+\/edit)\/?$/,
	/^\/clubs\/[^/]+\/edit\/?$/,
	/^\/bylaws\/(?:new|[^/]+\/edit)\/?$/
];

export function isLoginRequiredPath(pathname: string): boolean {
	return LOGIN_REQUIRED_PATHS.some((pattern) => pattern.test(pathname));
}

/** 로그인 뒤 돌아올 곳(경로 + 쿼리스트링)을 담은 로그인 페이지 주소 */
export function signinPathFor(pathname: string, search: string): string {
	return `/signin?redirectTo=${encodeURIComponent(pathname + search)}`;
}

/**
 * 같은 사이트 경로만 돌려보낼 곳으로 받는다. 아니면 `null`.
 * '//다른사이트', '/\다른사이트' 같은 외부 이동과, 로그인 페이지 자신(무한 이동)은 막는다.
 */
export function safeRedirectPath(value: string | null | undefined): string | null {
	if (!value || !/^\/(?![/\\])/.test(value)) return null;
	if (/^\/signin(?:[/?#]|$)/.test(value)) return null;
	return value;
}
