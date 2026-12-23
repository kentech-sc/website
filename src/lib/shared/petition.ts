import type { SubmissionStatus } from '$lib/types/submission.type.js';

// 청원 규칙의 기준값. 서버 판단과 화면 안내가 함께 쓰므로 여기서만 바꾼다.
export const PETITION_DURATION_DAYS = 30;
export const PETITION_SUPPORT_THRESHOLD = 10;

const DAY_MS = 24 * 60 * 60 * 1000;

export function getPetitionDeadline(createdAt: string): string {
	return new Date(Date.parse(createdAt) + PETITION_DURATION_DAYS * DAY_MS).toISOString();
}

/** 저장된 상태에 동의 인원과 기간을 반영한 현재 상태. 인원을 채운 청원은 기간이 지나도 만료되지 않는다. */
export function resolvePetitionStatus(
	petition: { status: SubmissionStatus; createdAt: string; supportCount: number },
	now = new Date()
): SubmissionStatus {
	if (petition.status !== 'ongoing') return petition.status;
	if (petition.supportCount >= PETITION_SUPPORT_THRESHOLD) return 'pending';
	if (now.getTime() > Date.parse(getPetitionDeadline(petition.createdAt))) return 'expired';
	return 'ongoing';
}
