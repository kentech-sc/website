import { AppError } from '$lib/server/errors.js';
import { APP_ERROR } from '$lib/shared/rule.js';

export const ARTICLE_REQUIRED_MESSAGE = '제목과 내용은 필수입니다.';

/** 앞뒤 공백을 뺀 값을 돌려준다. 공백뿐이면 입력하지 않은 것으로 본다. */
export function readRequiredText(
	formData: FormData,
	name: string,
	message = ARTICLE_REQUIRED_MESSAGE
): string {
	const text = (formData.get(name) ?? '').toString().trim();
	if (!text) throw new AppError(APP_ERROR.BAD_REQUEST, message);
	return text;
}
