import assert from 'node:assert/strict';
import test from 'node:test';

import { sha256Hex } from './hash.ts';

test('SHA-256 을 표준 예시값과 같은 16진수로 돌려준다', async () => {
	assert.equal(
		await sha256Hex('abc'),
		'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
	);
	assert.equal(
		await sha256Hex(''),
		'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
	);
});
