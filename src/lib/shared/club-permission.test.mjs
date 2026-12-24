import assert from 'node:assert/strict';
import test from 'node:test';

import { canEditClub, canManageClub, isClubLeader } from './club-permission.js';

const user = (id, group = 'user') => ({ id, group });
const club = { active: true, leaderId: 'leader' };

test('동아리장과 동아리를 관리하는 사람만 소개를 수정할 수 있다', () => {
	assert.equal(canEditClub(club, user('leader'), false), true);
	assert.equal(canEditClub(club, user('association'), true), true);
	assert.equal(canEditClub(club, user('other'), false), false);
	assert.equal(canEditClub({ active: true, leaderId: null }, user('other'), false), false);
});

test('비활성 또는 존재하지 않는 동아리는 아무도 수정할 수 없다', () => {
	assert.equal(canEditClub({ ...club, active: false }, user('leader'), true), false);
	assert.equal(canEditClub(null, user('leader'), true), false);
});

test('비로그인 사용자는 동아리장이 될 수 없다', () => {
	assert.equal(isClubLeader(club, user('leader')), true);
	assert.equal(isClubLeader(club, user('leader', 'guest')), false);
	assert.equal(isClubLeader(null, user('leader')), false);
});

test('동아리연합회 계정과 사용자 관리 권한자만 동아리를 관리할 수 있다', () => {
	assert.equal(canManageClub(user('association'), 'association', false), true);
	assert.equal(canManageClub(user('admin'), 'association', true), true);
	assert.equal(canManageClub(user('other'), 'association', false), false);
	assert.equal(canManageClub(user('old'), 'new', false), false);
	assert.equal(canManageClub(user('association', 'guest'), 'association', true), false);
});
