import assert from 'node:assert/strict';
import test from 'node:test';

import {
	getEventPhase,
	getTicketIssuancePhase,
	isEventMenuVisible,
	remainingPrizes
} from './event.ts';

test('이벤트 메뉴는 12/1 00:00부터 상품 수령이 끝나는 12/8 19:00 전까지 보인다', () => {
	assert.equal(isEventMenuVisible('2026-11-30T14:59:59.000Z'), false);
	assert.equal(isEventMenuVisible('2026-11-30T15:00:00.000Z'), true);
	assert.equal(isEventMenuVisible('2026-12-08T09:30:00.000Z'), true);
	assert.equal(isEventMenuVisible('2026-12-08T09:59:59.999Z'), true);
	assert.equal(isEventMenuVisible('2026-12-08T10:00:00.000Z'), false);
});

const event = {
	startsAt: '2026-11-30T15:00:00.000Z', // 12/1 00:00 KST
	endsAt: '2026-12-08T09:00:00.000Z', // 12/8 18:00 KST
	prizeLimit: 20,
	winnerCount: 0
};

test('기간 경계', () => {
	assert.equal(getEventPhase(event, '2026-11-30T14:59:59.000Z'), 'before');
	assert.equal(getEventPhase(event, '2026-11-30T15:00:00.000Z'), 'open');
	assert.equal(getEventPhase(event, '2026-12-08T08:59:59.999Z'), 'open');
	assert.equal(getEventPhase(event, '2026-12-08T09:00:00.000Z'), 'closed');
});

test('당첨자가 20명이면 기간 안이어도 끝나고, 취소로 19명이 되면 다시 열린다', () => {
	assert.equal(getEventPhase({ ...event, winnerCount: 20 }, '2026-12-03T00:00:00.000Z'), 'closed');
	assert.equal(getEventPhase({ ...event, winnerCount: 19 }, '2026-12-03T00:00:00.000Z'), 'open');
	assert.equal(remainingPrizes({ ...event, winnerCount: 19 }), 1);
	assert.equal(remainingPrizes({ ...event, winnerCount: 25 }), 0);
});

test('쿠폰을 모두 소진해도 응모권은 예정된 기간 내에 발급한다', () => {
	const soldOut = { ...event, winnerCount: 20 };
	assert.equal(getTicketIssuancePhase(soldOut, '2026-11-30T14:59:59.999Z'), 'before');
	assert.equal(getTicketIssuancePhase(soldOut, '2026-11-30T15:00:00.000Z'), 'open');
	assert.equal(getTicketIssuancePhase(soldOut, '2026-12-08T08:59:59.999Z'), 'open');
	assert.equal(getEventPhase(soldOut, '2026-12-08T08:59:59.999Z'), 'closed');
	assert.equal(getTicketIssuancePhase(soldOut, '2026-12-08T09:00:00.000Z'), 'closed');
});
