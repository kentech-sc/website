import assert from 'node:assert/strict';
import test from 'node:test';

import { isClubCategory } from './club.ts';

test('정해 둔 분야만 받는다', () => {
	assert.equal(isClubCategory('sports'), true);
	assert.equal(isClubCategory('toString'), false);
});
