import { and, asc, desc, eq, getTableColumns, gt, isNull, lt, sql } from 'drizzle-orm';

import { firstOrNull } from './repository.utils.js';

import type { OfferingId } from '$lib/types/academic.type.js';
import type {
	EventBlockEntity,
	EventEntity,
	EventId,
	EventPlayEntity,
	EventPlayId,
	EventTicketEntity,
	EventTicketId
} from '$lib/types/event.type.js';
import type { ReviewId } from '$lib/types/review.type.js';
import type { UserId } from '$lib/types/user.type.js';

import {
	activityLogs,
	eventBlocks,
	eventPlays,
	events,
	eventTickets,
	userProfiles,
	users
} from '$lib/server/database/schema.js';
import { getDatabase } from '$lib/server/db.js';

export type EventTicketCreate = {
	eventId: EventId;
	userId: UserId;
	offeringId: OfferingId;
	reviewId: ReviewId;
};

export type EventPlayCreate = Pick<EventPlayEntity, 'eventId' | 'userId' | 'seed' | 'outcome'> & {
	ticketId: EventTicketId;
	engineVersion: number;
};

function unusedTicketOf(eventId: EventId, userId: UserId) {
	return and(
		eq(eventTickets.eventId, eventId),
		eq(eventTickets.userId, userId),
		isNull(eventTickets.usedAt),
		isNull(eventTickets.voidedAt)
	);
}

export async function findEventBySlug(slug: string): Promise<EventEntity | null> {
	const rows = await getDatabase().select().from(events).where(eq(events.slug, slug)).limit(1);
	return firstOrNull(rows);
}

/** 같은 (이벤트, 사용자, 개설 강좌) 응모권이 이미 있으면 `null`. */
export async function createTicketIfAbsent(
	input: EventTicketCreate
): Promise<EventTicketEntity | null> {
	const rows = await getDatabase()
		.insert(eventTickets)
		.values(input)
		.onConflictDoNothing({
			target: [eventTickets.eventId, eventTickets.userId, eventTickets.offeringId]
		})
		.returning();
	return firstOrNull(rows);
}

/**
 * 가장 오래된 미사용·미무효 응모권 하나를 사용 처리한다.
 * 다른 트랜잭션이 잠근 응모권은 건너뛰어, 같은 사람의 동시 도전이 서로 다른 응모권을 쓰게 한다.
 */
export async function useOldestTicket(
	eventId: EventId,
	userId: UserId
): Promise<EventTicketEntity | null> {
	const oldest = getDatabase()
		.select({ id: eventTickets.id })
		.from(eventTickets)
		.where(unusedTicketOf(eventId, userId))
		.orderBy(asc(eventTickets.createdAt), asc(eventTickets.id))
		.limit(1)
		.for('update', { skipLocked: true });
	const rows = await getDatabase()
		.update(eventTickets)
		.set({ usedAt: sql`now()` })
		.where(and(eq(eventTickets.id, oldest), unusedTicketOf(eventId, userId)))
		.returning();
	return firstOrNull(rows);
}

/** 상한 안에서만 늘린다. 상한에 닿았으면 `false`. */
export async function incrementWinnerCount(eventId: EventId): Promise<boolean> {
	const rows = await getDatabase()
		.update(events)
		.set({ winnerCount: sql`${events.winnerCount} + 1` })
		.where(and(eq(events.id, eventId), lt(events.winnerCount, events.prizeLimit)))
		.returning({ id: events.id });
	return rows.length > 0;
}

/** 0 아래로는 줄이지 않는다. 이미 0이면 `false`. */
export async function decrementWinnerCount(eventId: EventId): Promise<boolean> {
	const rows = await getDatabase()
		.update(events)
		.set({ winnerCount: sql`${events.winnerCount} - 1` })
		.where(and(eq(events.id, eventId), gt(events.winnerCount, 0)))
		.returning({ id: events.id });
	return rows.length > 0;
}

export async function createPlay(input: EventPlayCreate): Promise<EventPlayEntity> {
	const [play] = await getDatabase().insert(eventPlays).values(input).returning();
	return play;
}

/**
 * `beforeIso` 전에 이 사용자가 이 개설 강좌의 강의평가를 쓴 적이 있는지 활동 기록으로 본다.
 * 평가를 지웠어도 기록은 남으므로, 지웠다가 다시 쓴 평가를 가려낼 수 있다.
 */
export async function hasReviewCreatedBefore(
	userId: UserId,
	offeringId: OfferingId,
	beforeIso: string
): Promise<boolean> {
	const rows = await getDatabase()
		.select({ id: activityLogs.id })
		.from(activityLogs)
		.where(
			and(
				eq(activityLogs.actorId, userId),
				eq(activityLogs.targetType, 'review'),
				eq(activityLogs.action, 'create'),
				sql`${activityLogs.afterSnapshot} ->> 'offeringId' = ${offeringId}`,
				lt(activityLogs.createdAt, beforeIso)
			)
		)
		.limit(1);
	return rows.length > 0;
}

export async function findActiveWin(
	eventId: EventId,
	userId: UserId
): Promise<EventPlayEntity | null> {
	const rows = await getDatabase()
		.select()
		.from(eventPlays)
		.where(
			and(
				eq(eventPlays.eventId, eventId),
				eq(eventPlays.userId, userId),
				eq(eventPlays.outcome, 'win'),
				isNull(eventPlays.cancelledAt)
			)
		)
		.limit(1);
	return firstOrNull(rows);
}

export async function findBlock(
	eventId: EventId,
	userId: UserId
): Promise<EventBlockEntity | null> {
	const rows = await getDatabase()
		.select()
		.from(eventBlocks)
		.where(and(eq(eventBlocks.eventId, eventId), eq(eventBlocks.userId, userId)))
		.limit(1);
	return firstOrNull(rows);
}

export async function countUnusedTickets(eventId: EventId, userId: UserId): Promise<number> {
	const [result] = await getDatabase()
		.select({ count: sql<number>`count(*)::int` })
		.from(eventTickets)
		.where(unusedTicketOf(eventId, userId));
	return result?.count ?? 0;
}

export type EventBlockCreate = Pick<
	EventBlockEntity,
	'eventId' | 'userId' | 'blockedBy' | 'reason'
>;

export type DeletedReviewSnapshot = { title: string; comment: string };

export type EventWinner = {
	play: EventPlayEntity;
	nickname: string;
	realName: string;
	email: string;
	/** 당첨에 쓴 응모권의 평가가 지워졌으면 활동 기록에 남은 마지막 모습. 지워지지 않았으면 `null`. */
	deletedReview: DeletedReviewSnapshot | null;
};

function activeWinOf(playId: EventPlayId) {
	return and(
		eq(eventPlays.id, playId),
		eq(eventPlays.outcome, 'win'),
		isNull(eventPlays.cancelledAt)
	);
}

export async function findPlayById(playId: EventPlayId): Promise<EventPlayEntity | null> {
	const rows = await getDatabase().select().from(eventPlays).where(eq(eventPlays.id, playId));
	return firstOrNull(rows);
}

export async function findTicketById(ticketId: EventTicketId): Promise<EventTicketEntity | null> {
	const rows = await getDatabase().select().from(eventTickets).where(eq(eventTickets.id, ticketId));
	return firstOrNull(rows);
}

/** 취소된 당첨도 포함한다. 최신순. */
export async function findWinners(eventId: EventId): Promise<EventWinner[]> {
	const rows = await getDatabase()
		.select({
			play: getTableColumns(eventPlays),
			nickname: users.nickname,
			realName: userProfiles.realName,
			email: userProfiles.email,
			reviewId: eventTickets.reviewId,
			// 평가는 하드 삭제라, 지워진 평가의 내용은 삭제 활동 기록에서 가져온다.
			deletedSnapshot: sql<Partial<DeletedReviewSnapshot> | null>`(
				select ${activityLogs.beforeSnapshot} from ${activityLogs}
				where ${activityLogs.targetType} = 'review'
					and ${activityLogs.action} = 'delete'
					and ${activityLogs.beforeSnapshot} ->> 'userId' = ${eventPlays.userId}::text
					and ${activityLogs.beforeSnapshot} ->> 'offeringId' = ${eventTickets.offeringId}::text
				order by ${activityLogs.createdAt} desc
				limit 1
			)`
		})
		.from(eventPlays)
		.innerJoin(users, eq(users.id, eventPlays.userId))
		.innerJoin(userProfiles, eq(userProfiles.userId, eventPlays.userId))
		.innerJoin(eventTickets, eq(eventTickets.id, eventPlays.ticketId))
		.where(and(eq(eventPlays.eventId, eventId), eq(eventPlays.outcome, 'win')))
		.orderBy(desc(eventPlays.createdAt), desc(eventPlays.id));
	return rows.map(({ reviewId, deletedSnapshot, ...winner }) => ({
		...winner,
		deletedReview:
			reviewId === null
				? { title: deletedSnapshot?.title ?? '', comment: deletedSnapshot?.comment ?? '' }
				: null
	}));
}

/** 취소되지 않은 당첨만 바꾼다. 아니면 `null`. */
export async function setClaimed(
	playId: EventPlayId,
	adminId: UserId | null,
	claimed: boolean
): Promise<EventPlayEntity | null> {
	const rows = await getDatabase()
		.update(eventPlays)
		.set(
			claimed ? { claimedAt: sql`now()`, claimedBy: adminId } : { claimedAt: null, claimedBy: null }
		)
		.where(activeWinOf(playId))
		.returning();
	return firstOrNull(rows);
}

/** 수령 전이고 취소되지 않은 당첨만 취소한다. 동시에 눌러도 한 번만 성공한다. 아니면 `null`. */
export async function cancelWin(
	playId: EventPlayId,
	adminId: UserId,
	reason: string
): Promise<EventPlayEntity | null> {
	const rows = await getDatabase()
		.update(eventPlays)
		.set({ cancelledAt: sql`now()`, cancelledBy: adminId, cancelReason: reason })
		.where(and(activeWinOf(playId), isNull(eventPlays.claimedAt)))
		.returning();
	return firstOrNull(rows);
}

/** 최신순. */
export async function findTicketsByUser(
	eventId: EventId,
	userId: UserId
): Promise<EventTicketEntity[]> {
	return await getDatabase()
		.select()
		.from(eventTickets)
		.where(and(eq(eventTickets.eventId, eventId), eq(eventTickets.userId, userId)))
		.orderBy(desc(eventTickets.createdAt), desc(eventTickets.id));
}

/** 미사용·미무효 응모권만 무효로 한다. 아니면 `null`. */
export async function voidTicket(
	ticketId: EventTicketId,
	adminId: UserId,
	reason: string
): Promise<EventTicketEntity | null> {
	const rows = await getDatabase()
		.update(eventTickets)
		.set({ voidedAt: sql`now()`, voidedBy: adminId, voidReason: reason })
		.where(
			and(eq(eventTickets.id, ticketId), isNull(eventTickets.usedAt), isNull(eventTickets.voidedAt))
		)
		.returning();
	return firstOrNull(rows);
}

export async function voidUnusedTickets(
	eventId: EventId,
	userId: UserId,
	adminId: UserId,
	reason: string
): Promise<EventTicketEntity[]> {
	return await getDatabase()
		.update(eventTickets)
		.set({ voidedAt: sql`now()`, voidedBy: adminId, voidReason: reason })
		.where(unusedTicketOf(eventId, userId))
		.returning();
}

/**
 * 평가가 지워져 연결이 끊긴, 이 (사용자, 개설 강좌)의 미사용 응모권을 무효로 한다.
 * 평가 삭제가 `review_id`를 비운 뒤(같은 트랜잭션)에 부른다.
 */
export async function voidUnusedTicketsOfDeletedReview(
	eventId: EventId,
	userId: UserId,
	offeringId: OfferingId,
	actorId: UserId,
	reason: string
): Promise<EventTicketEntity[]> {
	return await getDatabase()
		.update(eventTickets)
		.set({ voidedAt: sql`now()`, voidedBy: actorId, voidReason: reason })
		.where(
			and(
				unusedTicketOf(eventId, userId),
				eq(eventTickets.offeringId, offeringId),
				isNull(eventTickets.reviewId)
			)
		)
		.returning();
}

/** 이미 제한되어 있으면 `null`. */
export async function createBlock(input: EventBlockCreate): Promise<EventBlockEntity | null> {
	const rows = await getDatabase()
		.insert(eventBlocks)
		.values(input)
		.onConflictDoNothing({ target: [eventBlocks.eventId, eventBlocks.userId] })
		.returning();
	return firstOrNull(rows);
}

/** `issued`는 무효가 된 응모권도 센다. */
export async function getTicketStats(eventId: EventId): Promise<{ issued: number; used: number }> {
	const [result] = await getDatabase()
		.select({
			issued: sql<number>`count(*)::int`,
			used: sql<number>`count(${eventTickets.usedAt})::int`
		})
		.from(eventTickets)
		.where(eq(eventTickets.eventId, eventId));
	return { issued: result?.issued ?? 0, used: result?.used ?? 0 };
}

/** 최신순. */
export async function findPlaysByUser(
	eventId: EventId,
	userId: UserId
): Promise<EventPlayEntity[]> {
	return await getDatabase()
		.select()
		.from(eventPlays)
		.where(and(eq(eventPlays.eventId, eventId), eq(eventPlays.userId, userId)))
		.orderBy(desc(eventPlays.createdAt), desc(eventPlays.id));
}
