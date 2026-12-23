import assert from 'node:assert/strict';
import test from 'node:test';

import { isBlankHtml } from './utils.ts';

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
