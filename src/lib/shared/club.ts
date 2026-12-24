/** 목록에 보이는 순서대로 적는다. */
export const CLUB_CATEGORY_LABELS = {
	academic: '학술',
	sports: '운동',
	music: '음악·공연',
	hobby: '취미·창작',
	service: '봉사·종교',
	etc: '기타'
} as const;

export type ClubCategory = keyof typeof CLUB_CATEGORY_LABELS;

export function isClubCategory(value: string): value is ClubCategory {
	return Object.hasOwn(CLUB_CATEGORY_LABELS, value);
}

export const CLUB_PAGE_TITLE = '동아리 소개';
export const CLUB_PAGE_DESCRIPTION = '우리 학교의 다양한 동아리를 만나보세요';
export const MAX_CLUB_SUMMARY_LENGTH = 100;

/** 동아리를 등록할 때 넣는 소개 양식. */
export const CLUB_CONTENT_TEMPLATE = ['활동 내용', '모집 시기와 가입 방법', '연락처']
	.map((title) => `<h5>${title}</h5><p>아직 작성되지 않았습니다.</p>`)
	.join('');
