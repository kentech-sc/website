import { sql } from 'drizzle-orm';
import {
	check,
	index,
	integer,
	primaryKey,
	text,
	unique,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';

import { courseOfferings, reviews } from './academic.schema.js';
import { appSchema, isoTimestamp } from './schema-core.js';
import { users } from './user.schema.js';

import type { PinballOutcome } from '$lib/shared/pinball/engine.js';

/** 기간과 상품 수가 정해진 이벤트. 이번 이벤트 행은 마이그레이션에서 넣는다. */
export const events = appSchema.table(
	'events',
	{
		id: uuid().defaultRandom().primaryKey(),
		slug: text().notNull().unique(),
		startsAt: isoTimestamp('starts_at').notNull(),
		endsAt: isoTimestamp('ends_at').notNull(),
		prizeLimit: integer('prize_limit').notNull(),
		/** 취소되지 않은 당첨 수. 당첨·취소와 같은 트랜잭션에서 바꾼다. */
		winnerCount: integer('winner_count').notNull().default(0),
		createdAt: isoTimestamp('created_at')
			.default(sql`now()`)
			.notNull()
	},
	(table) => [
		check('events_winner_count_check', sql`${table.winnerCount} >= 0`),
		check('events_prize_limit_check', sql`${table.prizeLimit} > 0`),
		check('events_winner_count_limit_check', sql`${table.winnerCount} <= ${table.prizeLimit}`)
	]
);

/** 강의평가 한 건(과목 하나)마다 한 장. 평가를 지워도 응모권은 남는다. */
export const eventTickets = appSchema.table(
	'event_tickets',
	{
		id: uuid().defaultRandom().primaryKey(),
		eventId: uuid('event_id')
			.notNull()
			.references(() => events.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		offeringId: uuid('offering_id')
			.notNull()
			.references(() => courseOfferings.id),
		reviewId: uuid('review_id').references(() => reviews.id, { onDelete: 'set null' }),
		createdAt: isoTimestamp('created_at')
			.default(sql`now()`)
			.notNull(),
		usedAt: isoTimestamp('used_at'),
		voidedAt: isoTimestamp('voided_at'),
		voidedBy: uuid('voided_by').references(() => users.id, { onDelete: 'set null' }),
		voidReason: text('void_reason')
	},
	(table) => [
		unique('event_tickets_user_offering_unique').on(table.eventId, table.userId, table.offeringId),
		index('event_tickets_event_user_created_idx').on(table.eventId, table.userId, table.createdAt)
	]
);

/** 응모권 한 장을 쓴 도전 한 번. 결과는 서버가 정하고 시드로 다시 재생한다. */
export const eventPlays = appSchema.table(
	'event_plays',
	{
		id: uuid().defaultRandom().primaryKey(),
		eventId: uuid('event_id')
			.notNull()
			.references(() => events.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		ticketId: uuid('ticket_id')
			.notNull()
			.unique()
			.references(() => eventTickets.id),
		seed: text().notNull(),
		outcome: text().$type<PinballOutcome>().notNull(),
		engineVersion: integer('engine_version').notNull(),
		createdAt: isoTimestamp('created_at')
			.default(sql`now()`)
			.notNull(),
		claimedAt: isoTimestamp('claimed_at'),
		claimedBy: uuid('claimed_by').references(() => users.id, { onDelete: 'set null' }),
		cancelledAt: isoTimestamp('cancelled_at'),
		cancelledBy: uuid('cancelled_by').references(() => users.id, { onDelete: 'set null' }),
		cancelReason: text('cancel_reason')
	},
	(table) => [
		check('event_plays_outcome_check', sql`${table.outcome} in ('win', 'lose')`),
		// 한 사람은 취소되지 않은 당첨을 하나만 가진다.
		uniqueIndex('event_plays_active_win_unique')
			.on(table.eventId, table.userId)
			.where(sql`${table.outcome} = 'win' and ${table.cancelledAt} is null`),
		index('event_plays_event_outcome_idx').on(table.eventId, table.outcome)
	]
);

/** 사람 단위 응모 제한. 응모권을 하나씩 무효로 하면 새 평가로 다시 받을 수 있어서 따로 둔다. */
export const eventBlocks = appSchema.table(
	'event_blocks',
	{
		eventId: uuid('event_id')
			.notNull()
			.references(() => events.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		blockedBy: uuid('blocked_by').references(() => users.id, { onDelete: 'set null' }),
		reason: text().notNull(),
		createdAt: isoTimestamp('created_at')
			.default(sql`now()`)
			.notNull()
	},
	(table) => [primaryKey({ columns: [table.eventId, table.userId] })]
);
