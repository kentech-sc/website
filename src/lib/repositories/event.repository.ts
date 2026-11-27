import { and, asc, desc, eq, gt, isNull, lt, sql } from 'drizzle-orm';

import { firstOrNull } from './repository.utils.js';

import type { OfferingId } from '$lib/types/academic.type.js';
import type {
	EventBlockEntity,
	EventEntity,
	EventId,
	EventPlayEntity,
	EventTicketEntity,
	EventTicketId
} from '$lib/types/event.type.js';
import type { ReviewId } from '$lib/types/review.type.js';
import type { UserId } from '$lib/types/user.type.js';

import { eventBlocks, eventPlays, events, eventTickets } from '$lib/server/database/schema.js';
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
