import { addDays, getKstDayKey } from './day-key.ts';

// 탈퇴 규칙의 기준값. 서버 판단과 화면 안내가 함께 쓰므로 여기서만 바꾼다.
export const REJOIN_WAIT_DAYS = 30;
export const WITHDRAWN_IDENTITY_RETENTION_MONTHS = 6;

/** 다시 가입할 수 있는 첫날(한국 날짜). 'YYYY-MM-DD' */
export function getRejoinDayKey(deletedAt: string): string {
	return addDays(getKstDayKey(new Date(deletedAt)), REJOIN_WAIT_DAYS);
}

export function canRejoin(deletedAt: string, now = new Date()): boolean {
	return getKstDayKey(now) >= getRejoinDayKey(deletedAt);
}

export function getRejoinWaitMessage(deletedAt: string): string {
	const [year, month, day] = getRejoinDayKey(deletedAt).split('-').map(Number);
	return `탈퇴한 계정입니다. ${year}년 ${month}월 ${day}일부터 다시 가입할 수 있습니다.`;
}
