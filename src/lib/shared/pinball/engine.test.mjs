import assert from 'node:assert/strict';
import test from 'node:test';

import { createSim, MAX_STEPS, runHeadless, step } from './engine.ts';

const tickets = (n) => Array.from({ length: n }, (_, i) => i + 1);

// 물리 규칙을 바꾸면 이 값이 바뀐다. 바꾼 뒤에는 설계 문서의 측정값과 함께 새 값으로 고친다.
test('같은 시드와 응모권이면 도착 순서 지문이 고정값과 같다', () => {
	assert.equal(
		runHeadless({ seed: 'kentech-2026-fall', tickets: tickets(60) }).checksum,
		'b60b10ee'
	);
	assert.equal(runHeadless({ seed: 'seed-b', tickets: tickets(60) }).checksum, 'f6bdd7c0');
});

test('두 번 돌려도 결과가 같고 모든 응모권이 한 번씩 도착한다', () => {
	const input = { seed: 'kentech-2026-fall', tickets: tickets(120) };
	const first = runHeadless(input);
	const second = runHeadless(input);
	assert.deepEqual(second, first);
	assert.ok(first.steps < MAX_STEPS, '시간 초과 없이 끝나야 한다');
	assert.deepEqual(
		first.ranking.toSorted((a, b) => a - b),
		input.tickets
	);
});

test('한 단계씩 재생해도 한 번에 계산한 결과와 같다', () => {
	const input = { seed: 'replay', tickets: tickets(40) };
	const sim = createSim(input);
	while (!sim.over) step(sim);
	assert.deepEqual(
		sim.finished.map((f) => f.ticket),
		runHeadless(input).ranking
	);
});

test('시드가 다르면 출발 자리가 달라진다', () => {
	const order = (seed) => createSim({ seed, tickets: tickets(30) }).balls.map((b) => b.ticket);
	assert.notDeepEqual(order('a'), order('b'));
	assert.deepEqual(order('a'), order('a'));
});
