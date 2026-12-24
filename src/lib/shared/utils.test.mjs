import assert from 'node:assert/strict';
import test from 'node:test';

import { getRealNameFromGoogleName, isBlankHtml } from './utils.ts';

test('글자나 이미지가 없는 본문은 빈 내용으로 본다', () => {
	for (const html of [
		'',
		'<p></p>',
		'<p>&nbsp; </p><p><br></p>',
		'<ul><li><p></p></li></ul><hr>'
	]) {
		assert.equal(isBlankHtml(html), true, html);
	}
	for (const html of ['<p>내용</p>', '<p>&lt;</p>', '<img src="/a.png" alt="">']) {
		assert.equal(isBlankHtml(html), false, html);
	}
});

test('구글 계정 이름에서 실명만 남긴다', () => {
	for (const googleName of [
		'홍길동',
		'홍길동/학부생',
		'홍길동 / 학부생',
		'홍길동에너지공학부',
		'홍길동I에너지공학부 (학부생3)',
		'KENTECH홍길동'
	]) {
		assert.equal(getRealNameFromGoogleName(googleName), '홍길동', googleName);
	}
	assert.equal(getRealNameFromGoogleName('Gildong Hong'), 'Gildong Hong');
	assert.equal(getRealNameFromGoogleName('KENTECH'), 'KENTECH');
});
