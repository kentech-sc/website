import type { RuleResult } from '$lib/types/general.type.js';
import type { User } from '$lib/types/user.type.js';

import { hasCapability, isOwner } from '$lib/shared/permission.js';
import { APP_ERROR, ok, ruleFail } from '$lib/shared/rule.js';
import { SubmissionStatus, type SubmissionEntity } from '$lib/types/submission.type.js';

export function canCreatePetition(user: User): RuleResult {
	if (hasCapability(user, 'petition.write')) return ok();
	return ruleFail(APP_ERROR.FORBIDDEN, '청원을 작성할 권한이 없습니다.');
}

export function canDeletePetition(petition: SubmissionEntity, user: User): RuleResult {
	if (hasCapability(user, 'petition.delete.any')) return ok();
	if (!isOwner(user, petition.authorId)) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원을 삭제할 권한이 없습니다.');
	}
	if (petition.status !== SubmissionStatus.Ongoing || petition.supporterIds.length > 0) {
		return ruleFail(APP_ERROR.INVALID_STATE, '반응이 없는 진행 중 청원만 삭제할 수 있습니다.');
	}
	return ok();
}

export function canEditPetition(petition: SubmissionEntity, user: User): RuleResult {
	if (!isOwner(user, petition.authorId)) {
		return ruleFail(APP_ERROR.FORBIDDEN, '본인이 작성한 청원만 수정할 수 있습니다.');
	}
	if (petition.status !== SubmissionStatus.Ongoing || petition.supporterIds.length > 0) {
		return ruleFail(APP_ERROR.INVALID_STATE, '반응이 없는 진행 중 청원만 수정할 수 있습니다.');
	}
	return ok();
}

export function canSupportPetition(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.sign')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원에 동의할 권한이 없습니다.');
	}

	if (isOwner(user, petition.authorId)) {
		return ruleFail(APP_ERROR.INVALID_STATE, '본인 청원에는 동의할 수 없습니다.');
	}

	if (
		petition.status === SubmissionStatus.Answered ||
		petition.status === SubmissionStatus.Expired
	) {
		return ruleFail(
			APP_ERROR.INVALID_STATE,
			'답변이 등록되었거나 만료된 청원에는 동의할 수 없습니다.'
		);
	}

	if (petition.supporterIds.includes(user.id)) {
		return ruleFail(APP_ERROR.INVALID_STATE, '이미 동의한 청원입니다.');
	}

	return ok();
}

export function canCancelPetitionSupport(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.sign')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원 동의를 취소할 권한이 없습니다.');
	}

	if (petition.status !== SubmissionStatus.Ongoing) {
		return ruleFail(APP_ERROR.INVALID_STATE, '진행 중인 청원만 동의를 취소할 수 있습니다.');
	}

	if (!petition.supporterIds.includes(user.id)) {
		return ruleFail(APP_ERROR.INVALID_STATE, '동의하지 않은 청원입니다.');
	}

	return ok();
}

export function canReviewPetition(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.manage')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원을 검토할 권한이 없습니다.');
	}

	if (petition.status !== SubmissionStatus.Pending) {
		return ruleFail(APP_ERROR.INVALID_STATE, '검토 대기 상태의 청원만 검토할 수 있습니다.');
	}

	return ok();
}

export function canCancelPetitionReview(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.manage')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원 검토를 취소할 권한이 없습니다.');
	}

	if (petition.status !== SubmissionStatus.Reviewing) {
		return ruleFail(APP_ERROR.INVALID_STATE, '검토 중인 청원만 검토를 취소할 수 있습니다.');
	}

	return ok();
}

export function canRespondToPetition(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.respond')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원에 응답할 권한이 없습니다.');
	}

	if (petition.status !== SubmissionStatus.Reviewing) {
		return ruleFail(APP_ERROR.INVALID_STATE, '검토 중인 청원만 응답할 수 있습니다.');
	}

	if (hasResponse(petition)) {
		return ruleFail(APP_ERROR.INVALID_STATE, '이미 응답한 청원입니다.');
	}

	return ok();
}

export function canReviseResponse(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.respond')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원 응답을 수정할 권한이 없습니다.');
	}

	if (!hasResponse(petition)) {
		return ruleFail(APP_ERROR.INVALID_STATE, '응답이 없는 청원입니다.');
	}

	return ok();
}

export function canDeleteResponse(petition: SubmissionEntity, user: User): RuleResult {
	if (!hasCapability(user, 'petition.respond')) {
		return ruleFail(APP_ERROR.FORBIDDEN, '청원 응답을 삭제할 권한이 없습니다.');
	}

	if (!hasResponse(petition)) {
		return ruleFail(APP_ERROR.INVALID_STATE, '응답이 없는 청원입니다.');
	}

	return ok();
}

function hasResponse(petition: SubmissionEntity): boolean {
	return petition.responderId !== null;
}
