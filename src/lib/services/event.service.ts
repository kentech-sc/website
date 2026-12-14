import { randomInt } from 'node:crypto';

import type {
	EventEntity,
	EventPlayEntity,
	EventPlayId,
	EventTicketEntity,
	EventTicketId,
	PinballOutcome
} from '$lib/types/event.type.js';
import type { ReviewEntity } from '$lib/types/review.type.js';
import type { User, UserId } from '$lib/types/user.type.js';

import * as EventRepository from '$lib/repositories/event.repository.js';
import * as UserRepository from '$lib/repositories/user.repository.js';
import * as EventRule from '$lib/rules/event.rule.js';
import { AppError, assertRule } from '$lib/server/errors.js';
import { assertUuid } from '$lib/server/id.js';
import { CURRENT_EVENT_SLUG, getEventPhase, getTicketIssuancePhase } from '$lib/shared/event.js';
import { PINBALL_ENGINE_VERSION } from '$lib/shared/pinball/engine.js';
import { SEED_POOL } from '$lib/shared/pinball/seed-pool.js';
import { APP_ERROR } from '$lib/shared/rule.js';

const ACTIVE_WIN_CONSTRAINT = 'event_plays_active_win_unique';

function pickOutcome(): PinballOutcome {
	return randomInt(2) === 0 ? 'win' : 'lose';
}

function pickSeed(outcome: PinballOutcome): string {
	const seeds = SEED_POOL[outcome];
	return seeds[randomInt(seeds.length)];
}

function isUniqueViolationOf(error: unknown, constraint: string): boolean {
	const candidates = [error, (error as { cause?: unknown } | null)?.cause];
	return candidates.some(
		(candidate) =>
			typeof candidate === 'object' &&
			candidate !== null &&
			(candidate as { code?: unknown }).code === '23505' &&
			(candidate as { constraint?: unknown }).constraint === constraint
	);
}

export async function getCurrentEvent(): Promise<EventEntity> {
	const event = await EventRepository.findEventBySlug(CURRENT_EVENT_SLUG);
	if (!event) throw new AppError(APP_ERROR.NOT_FOUND, '진행 중인 이벤트가 없습니다.');
	return event;
}

/** 이벤트 사정으로는 던지지 않는다. 발급하지 않으면(이미 있으면 포함) `null`. */
export async function issueReviewTicket(
	userId: UserId,
	review: ReviewEntity,
	nowIso: string
): Promise<EventTicketEntity | null> {
	const event = await EventRepository.findEventBySlug(CURRENT_EVENT_SLUG);
	if (!event || getTicketIssuancePhase(event, nowIso) !== 'open') return null;
	if (await EventRepository.findBlock(event.id, userId)) return null;
	// 이벤트 전에 쓴 평가를 지우고 다시 써도 새로 쓴 평가로 치지 않는다.
	if (await EventRepository.hasReviewCreatedBefore(userId, review.offeringId, event.startsAt)) {
		return null;
	}
	return await EventRepository.createTicketIfAbsent({
		eventId: event.id,
		userId,
		offeringId: review.offeringId,
		reviewId: review.id
	});
}

export const REVIEW_DELETED_VOID_REASON = '강의평가 삭제';

/**
 * 평가를 지우면 그 평가로 받은 미사용 응모권을 무효로 한다. 이미 쓴 응모권과 당첨은 운영진이 판단한다.
 * 평가 삭제와 같은 트랜잭션 안, 삭제 뒤에 부른다. 이벤트가 없으면 빈 배열.
 */
export async function voidTicketsOfDeletedReview(
	review: ReviewEntity,
	actorId: UserId
): Promise<EventTicketEntity[]> {
	const event = await EventRepository.findEventBySlug(CURRENT_EVENT_SLUG);
	if (!event) return [];
	return await EventRepository.voidUnusedTicketsOfDeletedReview(
		event.id,
		review.userId,
		review.offeringId,
		actorId,
		REVIEW_DELETED_VOID_REASON
	);
}

/** 호출하는 usecase의 트랜잭션 안에서 부른다. 실패하면 응모권 사용·당첨 수 증가가 함께 되돌아간다. */
export async function play(user: User, nowIso: string): Promise<EventPlayEntity> {
	const event = await getCurrentEvent();
	// 트랜잭션은 연결 하나를 쓰므로 차례로 읽는다.
	const block = await EventRepository.findBlock(event.id, user.id);
	const activeWin = await EventRepository.findActiveWin(event.id, user.id);
	assertRule(EventRule.canPlay(getEventPhase(event, nowIso), block !== null, activeWin !== null));

	const ticket = await EventRepository.useOldestTicket(event.id, user.id);
	if (!ticket) throw new AppError(APP_ERROR.INVALID_STATE, '응모권이 없습니다.');

	const outcome = pickOutcome();
	if (outcome === 'win' && !(await EventRepository.incrementWinnerCount(event.id))) {
		throw new AppError(APP_ERROR.INVALID_STATE, '쿠폰이 모두 나갔습니다.');
	}

	const seed = pickSeed(outcome);
	try {
		return await EventRepository.createPlay({
			eventId: event.id,
			userId: user.id,
			ticketId: ticket.id,
			seed,
			outcome,
			engineVersion: PINBALL_ENGINE_VERSION
		});
	} catch (error) {
		if (isUniqueViolationOf(error, ACTIVE_WIN_CONSTRAINT)) {
			throw new AppError(APP_ERROR.CONFLICT, '이미 당첨되었습니다.');
		}
		throw error;
	}
}

function requireReason(reasonInput: string, message: string): string {
	const reason = reasonInput.trim();
	if (!reason) throw new AppError(APP_ERROR.BAD_REQUEST, message);
	return reason;
}

async function getWinPlay(playId: EventPlayId): Promise<EventPlayEntity> {
	assertUuid(playId, '존재하지 않는 당첨입니다.');
	const play = await EventRepository.findPlayById(playId);
	if (!play || play.outcome !== 'win') {
		throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 당첨입니다.');
	}
	return play;
}

/** 관리 화면용. 권한을 확인하고 이번 이벤트를 돌려준다. */
export async function getManagedEvent(user: User): Promise<EventEntity> {
	assertRule(EventRule.canManageEvent(user));
	return await getCurrentEvent();
}

/** 수령 완료를 체크하거나 되돌린다. 취소된 당첨은 바꾸지 않는다. */
export async function setClaimed(user: User, playId: EventPlayId, claimed: boolean) {
	assertRule(EventRule.canManageEvent(user));
	const before = await getWinPlay(playId);
	const after = await EventRepository.setClaimed(playId, claimed ? user.id : null, claimed);
	if (!after) throw new AppError(APP_ERROR.INVALID_STATE, '이미 취소된 당첨입니다.');
	return { before, after };
}

/** 호출하는 usecase의 트랜잭션 안에서 부른다. 취소와 당첨 수 감소가 함께 반영된다. */
export async function cancelWin(user: User, playId: EventPlayId, reasonInput: string) {
	assertRule(EventRule.canManageEvent(user));
	const reason = requireReason(reasonInput, '취소 사유를 입력해 주세요.');
	const before = await getWinPlay(playId);
	// 조건부 UPDATE는 한 번만 성공하므로, 두 관리자가 동시에 눌러도 당첨 수는 한 번만 준다.
	const after = await EventRepository.cancelWin(playId, user.id, reason);
	if (!after) {
		throw new AppError(APP_ERROR.INVALID_STATE, '수령 완료되었거나 이미 취소된 당첨입니다.');
	}
	// 실패하면 던져서 트랜잭션이 취소 처리까지 되돌리게 한다.
	const decremented = await EventRepository.decrementWinnerCount(after.eventId);
	if (!decremented) throw new AppError(APP_ERROR.INTERNAL, '당첨자 수를 줄이지 못했습니다.');
	return { before, after };
}

export async function voidTicket(user: User, ticketId: EventTicketId, reasonInput: string) {
	assertRule(EventRule.canManageEvent(user));
	const reason = requireReason(reasonInput, '무효 사유를 입력해 주세요.');
	assertUuid(ticketId, '존재하지 않는 응모권입니다.');
	const before = await EventRepository.findTicketById(ticketId);
	if (!before) throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 응모권입니다.');
	const after = await EventRepository.voidTicket(ticketId, user.id, reason);
	if (!after) {
		throw new AppError(APP_ERROR.INVALID_STATE, '이미 사용했거나 무효가 된 응모권입니다.');
	}
	return { before, after };
}

/**
 * 응모를 제한하고 그 사람의 미사용 응모권을 모두 무효로 한다.
 * 이미 제한되어 있으면 `block`이 `null`이고, 남은 미사용 응모권만 무효로 한다.
 */
export async function blockUser(user: User, targetUserId: UserId, reasonInput: string) {
	assertRule(EventRule.canManageEvent(user));
	const reason = requireReason(reasonInput, '제한 사유를 입력해 주세요.');
	assertUuid(targetUserId, '존재하지 않는 사용자입니다.');
	if (!(await UserRepository.findUserById(targetUserId))) {
		throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 사용자입니다.');
	}
	const event = await getCurrentEvent();
	const block = await EventRepository.createBlock({
		eventId: event.id,
		userId: targetUserId,
		blockedBy: user.id,
		reason
	});
	const voidedTickets = await EventRepository.voidUnusedTickets(
		event.id,
		targetUserId,
		user.id,
		reason
	);
	return { block, voidedTickets };
}
