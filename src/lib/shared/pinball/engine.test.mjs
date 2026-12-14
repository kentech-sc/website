import assert from 'node:assert/strict';
import test from 'node:test';

import { createSim, DT, runHeadless, slotAt, slotOutcome, step, WORLD_W } from './engine.ts';

test('칸 번호를 결과로 바꾼다', () => {
	assert.deepEqual([0, 1, 2, 3, 4].map(slotOutcome), ['win', 'lose', 'win', 'lose', 'win']);
	assert.equal(slotAt(0), 0);
	assert.equal(slotAt(WORLD_W / 5 - 0.01), 0);
	assert.equal(slotAt(WORLD_W / 5), 1);
	assert.equal(slotAt(WORLD_W), 4);
	assert.equal(slotAt(-3), 0);
});

// 물리를 바꾸면 이 값과 PINBALL_ENGINE_VERSION, seed-pool.ts 를 함께 바꾼다.
test('고정 시드의 결과 지문', () => {
	assert.deepEqual(runHeadless('kentech-2026-fall'), { slot: 0, steps: 1263, timeout: false });
	assert.deepEqual(runHeadless('seed-b'), { slot: 4, steps: 1634, timeout: false });
});

test('같은 시드면 같은 칸·같은 스텝', () => {
	assert.deepEqual(runHeadless('kentech-2026-fall'), runHeadless('kentech-2026-fall'));
});

test('한 단계씩 재생해도 한 번에 계산한 결과와 같다', () => {
	const sim = createSim('replay');
	while (!sim.over) step(sim);
	assert.deepEqual({ slot: sim.slot, steps: sim.t, timeout: sim.timeout }, runHeadless('replay'));
});

test('무작위 시드 200개가 모두 시간 상한 안에 결승에 닿고 중간값이 8~12초, 95%가 20초 안이다', () => {
	const runs = Array.from({ length: 200 }, (_, i) => runHeadless(`s${i}`));
	assert.ok(runs.every((r) => !r.timeout && r.slot !== null));
	const secs = runs.map((r) => r.steps * DT).toSorted((a, b) => a - b);
	assert.ok(secs[100] >= 8 && secs[100] <= 12, `median ${secs[100]}`);
	assert.ok(secs[189] <= 20, `p95 ${secs[189]}`);
});

test('어느 칸도 자연 도착 비율이 10% 미만이 아니다', () => {
	const counts = [0, 0, 0, 0, 0];
	for (let i = 0; i < 500; i++) {
		const r = runHeadless(`d${i}`);
		assert.ok(r.slot !== null, `seed d${i} timed out`);
		counts[r.slot]++;
	}
	assert.ok(
		counts.every((c) => c >= 50),
		counts.join(',')
	);
});
