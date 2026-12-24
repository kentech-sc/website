import assert from 'node:assert/strict';
import test from 'node:test';

import { canAccessAdmin, getAdminModules } from './admin-access.js';

const noPermissions = {
	canManageClubs: false,
	canManageUsers: false,
	canManageOfferings: false,
	canManageEvent: false,
	canSendPush: false,
	canManageBanner: false
};
test('관리 권한이 없으면 관리 메뉴가 없다', () => {
	assert.deepEqual(getAdminModules(noPermissions), []);
	assert.equal(canAccessAdmin(noPermissions), false);
});
test('이벤트 관리자와 강의 관리자는 각자 허용된 페이지에만 접근한다', () => {
	assert.deepEqual(getAdminModules({ ...noPermissions, canManageEvent: true }), ['events']);
	assert.deepEqual(getAdminModules({ ...noPermissions, canManageOfferings: true }), ['offerings']);
});
test('동아리연합회 계정은 동아리 관리에만 접근한다', () => {
	assert.deepEqual(getAdminModules({ ...noPermissions, canManageClubs: true }), ['clubs']);
});
test('복수 권한을 가진 사용자에게 허용된 관리 메뉴만 표시한다', () => {
	assert.deepEqual(
		getAdminModules({
			...noPermissions,
			canManageEvent: true,
			canSendPush: true,
			canManageUsers: true
		}),
		['notifications', 'users', 'events']
	);
});
