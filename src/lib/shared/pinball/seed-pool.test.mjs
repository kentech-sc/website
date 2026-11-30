import assert from 'node:assert/strict';
import test from 'node:test';

import { DT, PINBALL_ENGINE_VERSION, runHeadless, slotOutcome } from './engine.ts';
import { SEED_POOL, SEED_POOL_SIZE, SEED_POOL_VERSION } from './seed-pool.ts';

test('시드 목록이 현재 엔진 버전으로 만들어졌다', () => {
	assert.equal(SEED_POOL_VERSION, PINBALL_ENGINE_VERSION);
});

test('결과별 시드가 20개씩이고 중복이 없다', () => {
	assert.equal(SEED_POOL_SIZE, 20);
	assert.equal(SEED_POOL.win.length, SEED_POOL_SIZE);
	assert.equal(SEED_POOL.lose.length, SEED_POOL_SIZE);
	assert.equal(new Set([...SEED_POOL.win, ...SEED_POOL.lose]).size, SEED_POOL_SIZE * 2);
});

test('모든 시드가 적힌 결과 칸에 15~20초 사이에 떨어지고 칸별 개수가 정해진 대로다', () => {
	const bySlot = [0, 0, 0, 0, 0];
	for (const outcome of ['win', 'lose']) {
		for (const seed of SEED_POOL[outcome]) {
			const r = runHeadless(seed);
			assert.equal(r.timeout, false, seed);
			assert.equal(slotOutcome(r.slot), outcome, seed);
			const seconds = r.steps * DT;
			assert.ok(seconds >= 15 && seconds <= 20, `${seed} ${seconds}s`);
			bySlot[r.slot]++;
		}
	}
	assert.deepEqual(bySlot, [7, 10, 6, 10, 7]);
});
