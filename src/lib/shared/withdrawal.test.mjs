import assert from 'node:assert/strict';
import test from 'node:test';

import { canRejoin, getRejoinDayKey, getRejoinWaitMessage } from './withdrawal.ts';

// 한국 시각으로 2027년 1월 1일 0시 30분
const deletedAt = '2026-12-31T15:30:00.000Z';

test('탈퇴한 한국 날짜에서 30일 뒤부터 다시 가입할 수 있다', () => {
	assert.equal(getRejoinDayKey(deletedAt), '2027-01-31');
	assert.equal(canRejoin(deletedAt, new Date('2027-01-30T14:59:59.999Z')), false);
	assert.equal(canRejoin(deletedAt, new Date('2027-01-30T15:00:00.000Z')), true);
});

test('기다리는 동안에는 다시 가입할 수 있는 날짜를 알려준다', () => {
	assert.equal(
		getRejoinWaitMessage(deletedAt),
		'탈퇴한 계정입니다. 2027년 1월 31일부터 다시 가입할 수 있습니다.'
	);
});
