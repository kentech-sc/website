// 같은 시드로 두 번 돌려 결과가 같은지, 시드별 결과·소요 시간을 출력한다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const enginePath = process.argv[2];
const ctx = {};
ctx.globalThis = ctx;
vm.runInNewContext(readFileSync(enginePath, 'utf8'), ctx);
const E = ctx.PinballEngine;

const counts = (process.argv[3] || '60,200,400').split(',').map(Number);
for (const n of counts) {
	const tickets = Array.from({ length: n }, (_, i) => i + 1);
	for (const seed of ['kentech-2026-fall', 'seed-b']) {
		const t0 = performance.now();
		const a = E.runHeadless({ seed, tickets });
		const ms = Math.round(performance.now() - t0);
		const b = E.runHeadless({ seed, tickets });
		const timeouts = a.steps >= 120 * 240;
		console.log(
			JSON.stringify({
				n,
				seed,
				checksum: a.checksum,
				same: a.checksum === b.checksum,
				simSeconds: +(a.steps / 120).toFixed(1),
				timeout: timeouts,
				computeMs: ms,
				top5: a.ranking.slice(0, 5)
			})
		);
	}
}
