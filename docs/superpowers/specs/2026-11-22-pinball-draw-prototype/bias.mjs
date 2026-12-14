import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = {};
ctx.globalThis = ctx;
vm.runInNewContext(readFileSync(process.argv[2], 'utf8'), ctx);
const E = ctx.PinballEngine;
const N = 60,
	SEEDS = 100,
	cols = 20;
const rowRank = {},
	colRank = {};
let slow = 0;
for (let k = 0; k < SEEDS; k++) {
	const sim = E.createSim({ seed: 's' + k, tickets: Array.from({ length: N }, (_, i) => i + 1) });
	const slot = {};
	sim.balls.forEach((b) => (slot[b.ticket] = b.id));
	while (!sim.over) E.step(sim);
	if (sim.t > 120 * 60) slow++;
	sim.finished.forEach((f, rank) => {
		const id = slot[f.ticket];
		const r = Math.floor(id / cols),
			c = id % cols;
		const cb = Math.floor(c / 5);
		(rowRank[r] ??= []).push(rank);
		(colRank[cb] ??= []).push(rank);
	});
}
const avg = (a) => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
console.log('expected avg rank', ((N - 1) / 2).toFixed(1), 'runs over 60s:', slow);
console.log(
	'by spawn row (0=bottom/first to drop):',
	Object.entries(rowRank)
		.map(([k, v]) => k + ':' + avg(v))
		.join('  ')
);
console.log(
	'by spawn column band (0=left):',
	Object.entries(colRank)
		.map(([k, v]) => k + ':' + avg(v))
		.join('  ')
);
