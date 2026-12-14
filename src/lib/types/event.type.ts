import type {
	eventBlocks,
	eventPlays,
	events,
	eventTickets
} from '$lib/server/database/event.schema.js';

export type { PinballOutcome } from '$lib/shared/pinball/engine.js';

export type EventId = string;
export type EventTicketId = string;
export type EventPlayId = string;

export type EventEntity = typeof events.$inferSelect;
export type EventTicketEntity = typeof eventTickets.$inferSelect;
export type EventPlayEntity = typeof eventPlays.$inferSelect;
export type EventBlockEntity = typeof eventBlocks.$inferSelect;
