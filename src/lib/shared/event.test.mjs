import assert from 'node:assert/strict';
import test from 'node:test';

import { getEventPhase, remainingPrizes } from './event.ts';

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
