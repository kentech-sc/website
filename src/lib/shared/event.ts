export const CURRENT_EVENT_SLUG = '2026-fall-review';

// 상단 메뉴의 「이벤트」 칸을 보이는 기간. 응모 시작부터 상품 수령(12/8 18:00~19:00)이 끝날 때까지.
const EVENT_MENU_FROM = '2026-12-01T00:00:00+09:00';
const EVENT_MENU_UNTIL = '2026-12-08T19:00:00+09:00';

export function isEventMenuVisible(nowIso: string): boolean {
	const now = Date.parse(nowIso);
	return now >= Date.parse(EVENT_MENU_FROM) && now < Date.parse(EVENT_MENU_UNTIL);
}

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

export function getTicketIssuancePhase(
	event: Pick<EventWindow, 'startsAt' | 'endsAt'>,
	nowIso: string
): EventPhase {
	const now = Date.parse(nowIso);
	if (now < Date.parse(event.startsAt)) return 'before';
	if (now >= Date.parse(event.endsAt)) return 'closed';
	return 'open';
}

export function getEventPhase(event: EventWindow, nowIso: string): EventPhase {
	const phase = getTicketIssuancePhase(event, nowIso);
	return phase === 'open' && remainingPrizes(event) === 0 ? 'closed' : phase;
}
