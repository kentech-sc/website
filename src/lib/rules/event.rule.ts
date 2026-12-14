import type { EventPhase } from '$lib/shared/event.js';
import type { RuleResult } from '$lib/types/general.type.js';
import type { User } from '$lib/types/user.type.js';

import { hasCapability } from '$lib/shared/permission.js';
import { APP_ERROR, ok, ruleFail } from '$lib/shared/rule.js';

export function canManageEvent(user: User): RuleResult {
	if (hasCapability(user, 'event.manage')) return ok();
	return ruleFail(APP_ERROR.FORBIDDEN, '이벤트를 관리할 권한이 없습니다.');
}

export function canPlay(phase: EventPhase, isBlocked: boolean, hasActiveWin: boolean): RuleResult {
	if (phase === 'before') return ruleFail(APP_ERROR.INVALID_STATE, '이벤트 기간이 아닙니다.');
	if (phase === 'closed') return ruleFail(APP_ERROR.INVALID_STATE, '이벤트가 끝났습니다.');
	if (isBlocked) {
		return ruleFail(APP_ERROR.FORBIDDEN, '응모가 제한되었습니다. 총학생회 정보국에 문의해 주세요.');
	}
	if (hasActiveWin) return ruleFail(APP_ERROR.CONFLICT, '이미 당첨되었습니다.');
	return ok();
}
