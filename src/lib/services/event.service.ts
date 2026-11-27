import { randomInt } from 'node:crypto';

import type {
	EventEntity,
	EventPlayEntity,
	EventTicketEntity,
	PinballOutcome
} from '$lib/types/event.type.js';
import type { ReviewEntity } from '$lib/types/review.type.js';
import type { User, UserId } from '$lib/types/user.type.js';

import * as EventRepository from '$lib/repositories/event.repository.js';
import * as EventRule from '$lib/rules/event.rule.js';
import { AppError, assertRule } from '$lib/server/errors.js';
import { CURRENT_EVENT_SLUG, getEventPhase } from '$lib/shared/event.js';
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
	if (!event || getEventPhase(event, nowIso) !== 'open') return null;
	if (await EventRepository.findBlock(event.id, userId)) return null;
	return await EventRepository.createTicketIfAbsent({
		eventId: event.id,
		userId,
		offeringId: review.offeringId,
		reviewId: review.id
	});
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
		throw new AppError(APP_ERROR.INVALID_STATE, '선착순이 마감되었습니다.');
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
