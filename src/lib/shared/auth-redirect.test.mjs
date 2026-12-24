import assert from 'node:assert/strict';
import test from 'node:test';

import { isLoginRequiredPath, safeRedirectPath, signinPathFor } from './auth-redirect.ts';

test('로그인이 필요한 경로를 하나의 목록으로 판별한다', () => {
	for (const path of [
		'/life/meetups',
		'/life/meetups/abc',
		'/events',
		'/events/pinball',
		'/channel/petitions',
		'/channel/petitions/new',
		'/channel/feedback/new',
		'/academic',
		'/academic/reviews/123',
		'/admin',
		'/admin/events',
		'/profile',
		'/search',
		'/boards/free/new',
		'/boards/notice/abc/edit',
		'/clubs/abc/edit',
		'/bylaws/new',
		'/bylaws/abc/edit/'
	]) {
		assert.equal(isLoginRequiredPath(path), true, path);
	}
	for (const path of [
		'/',
		'/signin',
		'/boards/free',
		'/boards/free/abc',
		'/bylaws',
		'/channel/feedback',
		'/games',
		'/life/meetupsx',
		'/academicx',
		'/eventsx',
		'/searchx'
	]) {
		assert.equal(isLoginRequiredPath(path), false, path);
	}
});

test('로그인 페이지 주소에 원래 경로와 쿼리스트링을 담는다', () => {
	assert.equal(signinPathFor('/events/pinball', ''), '/signin?redirectTo=%2Fevents%2Fpinball');
	assert.equal(
		signinPathFor('/academic/reviews', '?course=a&professor=b'),
		'/signin?redirectTo=%2Facademic%2Freviews%3Fcourse%3Da%26professor%3Db'
	);
});

test('같은 사이트 경로만 돌려보낼 곳으로 받는다', () => {
	assert.equal(safeRedirectPath('/events/pinball'), '/events/pinball');
	assert.equal(
		safeRedirectPath('/academic/reviews?course=a&x=1'),
		'/academic/reviews?course=a&x=1'
	);
	assert.equal(safeRedirectPath('/'), '/');
	for (const bad of [
		null,
		undefined,
		'',
		'events',
		'//evil.example',
		'/\\evil.example',
		'https://evil.example',
		'/signin',
		'/signin?redirectTo=%2F'
	]) {
		assert.equal(safeRedirectPath(bad), null, String(bad));
	}
});
