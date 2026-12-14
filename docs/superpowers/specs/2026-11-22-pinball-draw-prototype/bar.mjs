// 큰 막대에 실제로 닿은 공 수와, 당첨(상위 5) 공이 막대에 맞은 비율을 센다.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = {};
ctx.globalThis = ctx;
vm.runInNewContext(readFileSync(process.argv[2], 'utf8'), ctx);
const E = ctx.PinballEngine;
function dist(px, py, ax, ay, bx, by) {
	const ex = bx - ax,
		ey = by - ay,
		l2 = ex * ex + ey * ey;
	let t = ((px - ax) * ex + (py - ay) * ey) / l2;
	t = Math.max(0, Math.min(1, t));
	return Math.hypot(px - ax - ex * t, py - ay - ey * t);
}
let ballsHit = 0,
	top5Hit = 0,
	upHits = 0,
	runs = 20;
for (let k = 0; k < runs; k++) {
	const sim = E.createSim({ seed: 's' + k, tickets: Array.from({ length: 120 }, (_, i) => i + 1) });
	const bars = sim.map.paddles.filter((p) => p.big);
	const hit = new Set();
	while (!sim.over) {
		E.step(sim);
		const es = bars.map((p) => E.paddleEnds(p));
		for (const b of sim.active)
			if (es.some((e) => dist(b.x, b.y, e[0], e[1], e[2], e[3]) <= b.r + 4.5)) {
				if (!hit.has(b.ticket) && b.vy < -60) upHits++;
				hit.add(b.ticket);
			}
	}
	ballsHit += hit.size;
	for (const f of sim.finished.slice(0, 5)) if (hit.has(f.ticket)) top5Hit++;
}
console.log({
	avgBallsTouchedBar: ballsHit / runs,
	top5TouchedPct: (top5Hit / (runs * 5)) * 100,
	firstTouchWentUp: upHits
});
