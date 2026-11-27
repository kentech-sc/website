export const CURRENT_EVENT_SLUG = '2026-fall-review';

export type EventPhase = 'before' | 'open' | 'closed';

export type EventWindow = {
	startsAt: string;
	endsAt: string;
	prizeLimit: number;
	winnerCount: number;
};

export function remainingPrizes(event: EventWindow): number {
	return Math.max(0, event.prizeLimit - event.winnerCount);
}

export function getEventPhase(event: EventWindow, nowIso: string): EventPhase {
	const now = Date.parse(nowIso);
	if (now < Date.parse(event.startsAt)) return 'before';
	if (now >= Date.parse(event.endsAt) || remainingPrizes(event) === 0) return 'closed';
	return 'open';
}
