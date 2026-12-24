import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';

import { addRecentView, VIEW_COUNT_INTERVAL_MS } from './recent-views.ts';

const now = Date.parse('2026-12-24T00:00:00.000Z');

test('같은 글은 24시간이 지나야 다시 센다', () => {
	const [a, b] = [randomUUID(), randomUUID()];
	const first = addRecentView('', a, now);
	assert.equal(first.isNewView, true);

	const again = addRecentView(first.recentViews, a, now + VIEW_COUNT_INTERVAL_MS - 1);
	assert.deepEqual(again, { isNewView: false, recentViews: first.recentViews });

	assert.equal(addRecentView(first.recentViews, b, now).isNewView, true);
	assert.equal(addRecentView(first.recentViews, a, now + VIEW_COUNT_INTERVAL_MS).isNewView, true);
});

test('잘못된 쿠키 값은 버리고, 글을 많이 봐도 쿠키 크기를 넘지 않는다', () => {
	const id = randomUUID();
	assert.equal(addRecentView('abc..x-!!.%', id, now).recentViews.split('.').length, 1);

	let recentViews = '';
	for (let i = 0; i < 300; i++) ({ recentViews } = addRecentView(recentViews, randomUUID(), now));
	assert.ok(recentViews.length < 3000);
});
