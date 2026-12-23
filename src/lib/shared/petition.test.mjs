import assert from 'node:assert/strict';
import test from 'node:test';

import { getPetitionDeadline, resolvePetitionStatus } from './petition.ts';

const createdAt = '2026-12-01T00:00:00.000Z';
const petition = (values) => ({ status: 'ongoing', createdAt, supportCount: 0, ...values });

test('청원 마감은 작성 시각부터 30일 뒤다', () => {
	assert.equal(getPetitionDeadline(createdAt), '2026-12-31T00:00:00.000Z');
});

test('마감 시각까지는 진행 중이고 그 뒤에는 만료된다', () => {
	const at = (now) => resolvePetitionStatus(petition({ supportCount: 9 }), new Date(now));
	assert.equal(at('2026-12-31T00:00:00.000Z'), 'ongoing');
	assert.equal(at('2026-12-31T00:00:00.001Z'), 'expired');
});

test('10명을 채우면 기간과 관계없이 검토 대기가 된다', () => {
	const full = petition({ supportCount: 10 });
	assert.equal(resolvePetitionStatus(full, new Date('2026-12-02T00:00:00.000Z')), 'pending');
	assert.equal(resolvePetitionStatus(full, new Date('2027-02-01T00:00:00.000Z')), 'pending');
});

test('진행 중이 아닌 상태는 기간과 인원으로 바뀌지 않는다', () => {
	for (const status of ['pending', 'reviewing', 'answered', 'expired']) {
		assert.equal(
			resolvePetitionStatus(petition({ status }), new Date('2027-02-01T00:00:00.000Z')),
			status
		);
	}
});
