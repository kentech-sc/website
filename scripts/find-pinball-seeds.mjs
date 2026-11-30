// 핀볼 엔진으로 무작위 시드를 굴려, 칸별 목표 개수만큼 결과별 시드 목록을 만든다.
// 물리를 바꿔 PINBALL_ENGINE_VERSION 을 올렸으면 `npm run pinball:seeds`로 다시 만든다.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
	DT,
	PINBALL_ENGINE_VERSION,
	runHeadless,
	slotOutcome
} from '../src/lib/shared/pinball/engine.ts';

// 칸 0·2·4 = 당첨, 1·3 = 꽝. 결과별 20개를 칸에 고르게 나눈다.
const SLOT_TARGETS = [7, 10, 6, 10, 7];
// 결승까지 오래 끌수록 보는 맛이 있어, 17초 이상 걸리는 시드만 쓴다.
const MIN_SECONDS = 17;
const MAX_SECONDS = 20;
const MAX_TRIES = 200_000;
const OUT_PATH = fileURLToPath(new URL('../src/lib/shared/pinball/seed-pool.ts', import.meta.url));

const bySlot = SLOT_TARGETS.map(() => []);
let tries = 0;
while (bySlot.some((seeds, slot) => seeds.length < SLOT_TARGETS[slot])) {
	tries++;
	if (tries > MAX_TRIES) {
		throw new Error(
			`시드 ${MAX_TRIES}개를 굴려도 칸별 목표를 채우지 못했다. 물리 변경으로 도착 분포가 한쪽으로 쏠렸는지 확인한다.`
		);
	}
	const seed = randomBytes(16).toString('hex');
	const r = runHeadless(seed);
	const seconds = r.steps * DT;
	if (r.timeout || r.slot === null || seconds < MIN_SECONDS || seconds > MAX_SECONDS) continue;
	if (bySlot[r.slot].length < SLOT_TARGETS[r.slot]) bySlot[r.slot].push(seed);
}

const pool = { win: [], lose: [] };
bySlot.forEach((seeds, slot) => pool[slotOutcome(slot)].push(...seeds));

const source = `// \`npm run pinball:seeds\`로 만든다. 손으로 고치지 않는다.
import type { PinballOutcome } from './engine.js';

export const SEED_POOL_SIZE = ${pool.win.length};
export const SEED_POOL_VERSION = ${PINBALL_ENGINE_VERSION};
export const SEED_POOL: Record<PinballOutcome, readonly string[]> = ${JSON.stringify(pool)};
`;

writeFileSync(OUT_PATH, source);
execSync(`npx prettier --write "${OUT_PATH}"`, { stdio: 'inherit' });
console.log(`시드 ${tries}개를 굴려 ${OUT_PATH} 를 만들었다.`);
