// 결정적 핀볼 물리 엔진 (시제품).
// 같은 시드 + 같은 응모권 목록이면 어느 JS 엔진에서도 같은 결과가 나오도록
// 사칙연산·Math.sqrt(정확히 반올림이 표준으로 보장)·정수 연산만 쓴다.
// Math.sin/cos/random, 가변 프레임 간격은 쓰지 않는다.
(function (root) {
	'use strict';

	const DT = 1 / 120; // 고정 시간 간격(초)
	const GRAVITY = 560;
	const MAX_SPEED = 620;
	const AIR = 0.9995;
	const FRICTION = 0.02;
	const BALL_RESTITUTION = 0.5;
	const WORLD_W = 480;
	const FINISH_Y = 2260;
	const MAX_STEPS = 120 * 240; // 4분 넘으면 남은 공은 높이 순으로 순위
	const SEG_THICK = 2.5;
	const GATE_STEPS = 180; // 1.5초

	// 회전 패들: 한 스텝(1/120초)에 1/60 rad 회전. cos/sin 은 리터럴 상수로 고정.
	const ROT_C = 0.9998611143;
	const ROT_S = 0.0166658951;
	const OMEGA = 2; // rad/s (표면 속도 계산용)
	// 결승 앞 큰 막대: 한 스텝에 1/100 rad(1.2 rad/s)로 더 느리게 돈다.
	const SLOW = { c: 0.99995000041666, s: 0.00999983333417, omega: 1.2 };

	function fnv1a(str) {
		let h = 0x811c9dc5;
		for (let i = 0; i < str.length; i++) {
			h ^= str.charCodeAt(i);
			h = Math.imul(h, 0x01000193);
		}
		return h >>> 0;
	}

	function mulberry32(seed) {
		let a = seed >>> 0;
		return function () {
			a = (a + 0x6d2b79f5) | 0;
			let t = Math.imul(a ^ (a >>> 15), 1 | a);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	function seg(ax, ay, bx, by) {
		return { ax, ay, bx, by };
	}

	// 벽에 너무 붙은 핀은 빼고(공이 끼임), 그 줄 높이에 벽 턱을 달아 공을 안쪽으로 민다.
	function pegField(pegs, segs, yFrom, yTo) {
		const W = WORLD_W;
		for (let r = 0, y = yFrom; y <= yTo; r++, y += 44) {
			const off = (r % 2) * 24;
			for (let x = 24 + off; x <= W - 24; x += 48) {
				if (x < 30 || x > W - 30) continue;
				pegs.push({ x, y, r: 5, e: 0.55 });
			}
			if (r % 2 === 0) {
				segs.push(seg(0, y - 14, 16, y));
				segs.push(seg(W, y - 14, W - 16, y));
			}
		}
	}

	function buildMap() {
		const W = WORLD_W;
		const pegs = [];
		const segs = [];
		const paddles = [];

		// 양쪽 벽
		segs.push(seg(0, -900, 0, FINISH_Y + 200));
		segs.push(seg(W, -900, W, FINISH_Y + 200));

		// 출발 게이트: 처음 GATE_STEPS 동안만 막아 두고 열어 공이 정렬된 뒤 함께 떨어지게 한다.
		const gate = seg(0, 228, W, 228);
		gate.until = GATE_STEPS;
		segs.push(gate);

		// 섞는 구간: 깔때기 없이 게이트 아래에 서로 반대로 도는 풍차 세 개
		paddles.push({ cx: 90, cy: 340, len: 55, ux: 1, uy: 0, dir: 1 });
		paddles.push({ cx: 240, cy: 340, len: 55, ux: 0, uy: 1, dir: -1 });
		paddles.push({ cx: 390, cy: 340, len: 55, ux: 1, uy: 0, dir: 1 });

		// 1구간 핀 밭
		pegField(pegs, segs, 480, 1000);

		// 2구간 풍차 두 개 + 범퍼
		segs.push(seg(0, 1060, 60, 1100));
		segs.push(seg(W, 1060, W - 60, 1100));
		paddles.push({ cx: 150, cy: 1150, len: 70, ux: 1, uy: 0, dir: 1 });
		paddles.push({ cx: 330, cy: 1150, len: 70, ux: 0, uy: 1, dir: -1 });
		pegs.push({ x: 240, y: 1240, r: 22, e: 1.15, bumper: true });

		// 3구간 지그재그 경사로
		segs.push(seg(0, 1340, 300, 1420));
		segs.push(seg(W, 1480, 180, 1560));
		segs.push(seg(0, 1620, 300, 1700));
		pegs.push({ x: 400, y: 1395, r: 14, e: 1.1, bumper: true });
		pegs.push({ x: 80, y: 1535, r: 14, e: 1.1, bumper: true });

		// 4구간 핀 밭
		pegField(pegs, segs, 1790, 2070);

		// 결승 깔때기 + 좌우 대칭 큰 회전 막대 두 개.
		// 막대는 벽과 부딪히지 않고(벽을 통과해 그려짐) 공에만 작용한다.
		// 왼쪽은 반시계, 오른쪽은 시계 방향(거울 대칭). 안쪽 끝이 가운데에서 올라가며 출구 앞 공을 위로 퍼낸다.
		// 두 막대는 서로 부딪히지 않고 가운데에서 24px 겹친다.
		// 출구 구멍(240, 2225)은 막대가 닿는 범위(반지름 117) 밖에 둔다. 덮으면 안쪽이 늘 위로 밀어 공이 갇힌다.
		segs.push(seg(0, 2110, W / 2 - 24, 2225));
		segs.push(seg(W, 2110, W / 2 + 24, 2225));
		paddles.push({ cx: 135, cy: 2140, len: 117, ux: 1, uy: 0, dir: -1, rate: SLOW, big: true });
		paddles.push({ cx: W - 135, cy: 2140, len: 117, ux: 1, uy: 0, dir: 1, rate: SLOW, big: true });

		return { pegs, segs, paddles };
	}

	function createSim(opts) {
		const seedText = String(opts.seed);
		const tickets = opts.tickets.slice();
		const r = opts.ballRadius || 9;
		const rand = mulberry32(fnv1a(seedText));
		const map = buildMap();

		// 응모권 섞기(Fisher-Yates)
		for (let i = tickets.length - 1; i > 0; i--) {
			const j = Math.floor(rand() * (i + 1));
			const t = tickets[i];
			tickets[i] = tickets[j];
			tickets[j] = t;
		}

		const gap = 2 * r + 3;
		const cols = Math.floor((WORLD_W - 40) / gap);
		const balls = tickets.map((ticket, i) => {
			const col = i % cols;
			const row = Math.floor(i / cols);
			return {
				id: i,
				ticket,
				r,
				x: 20 + r + col * gap + (rand() - 0.5),
				y: 210 - row * gap,
				vx: (rand() - 0.5) * 20,
				vy: 0,
				done: false
			};
		});

		return {
			seed: seedText,
			t: 0,
			balls,
			active: balls.slice(),
			finished: [], // { ticket, step }
			map,
			over: false,
			minSpawnY: balls.length ? balls[balls.length - 1].y : 0
		};
	}

	function collidePoint(b, cx, cy, R, e, svx, svy) {
		const dx = b.x - cx;
		const dy = b.y - cy;
		const min = R + b.r;
		const d2 = dx * dx + dy * dy;
		if (d2 >= min * min) return false;
		let nx = 1;
		let ny = 0;
		let d = 0;
		if (d2 > 0) {
			d = Math.sqrt(d2);
			nx = dx / d;
			ny = dy / d;
		}
		const pen = min - d;
		b.x += nx * pen;
		b.y += ny * pen;
		const rvx = b.vx - svx;
		const rvy = b.vy - svy;
		const vn = rvx * nx + rvy * ny;
		if (vn < 0) {
			b.vx -= (1 + e) * vn * nx;
			b.vy -= (1 + e) * vn * ny;
			const tvx = rvx - vn * nx;
			const tvy = rvy - vn * ny;
			b.vx -= tvx * FRICTION;
			b.vy -= tvy * FRICTION;
		}
		return true;
	}

	function closestOnSeg(px, py, ax, ay, bx, by) {
		const ex = bx - ax;
		const ey = by - ay;
		const l2 = ex * ex + ey * ey;
		let t = l2 > 0 ? ((px - ax) * ex + (py - ay) * ey) / l2 : 0;
		if (t < 0) t = 0;
		else if (t > 1) t = 1;
		return [ax + ex * t, ay + ey * t];
	}

	function paddleEnds(p) {
		return [p.cx - p.ux * p.len, p.cy - p.uy * p.len, p.cx + p.ux * p.len, p.cy + p.uy * p.len];
	}

	// hitT 는 화면 연출용 기록일 뿐 물리 계산에는 쓰지 않는다.
	function collideStatic(b, map, t) {
		const pegs = map.pegs;
		for (let i = 0; i < pegs.length; i++) {
			const p = pegs[i];
			const dy = b.y - p.y;
			if (dy > 40 || dy < -40) continue;
			if (collidePoint(b, p.x, p.y, p.r, p.e, 0, 0) && p.bumper) p.hitT = t;
		}
		const segs = map.segs;
		for (let i = 0; i < segs.length; i++) {
			const s = segs[i];
			if (s.until !== undefined && t > s.until) continue;
			const q = closestOnSeg(b.x, b.y, s.ax, s.ay, s.bx, s.by);
			collidePoint(b, q[0], q[1], SEG_THICK, 0.3, 0, 0);
		}
		const paddles = map.paddles;
		for (let i = 0; i < paddles.length; i++) {
			const p = paddles[i];
			const dy = b.y - p.cy;
			if (dy > p.len + 20 || dy < -p.len - 20) continue;
			const e = paddleEnds(p);
			const q = closestOnSeg(b.x, b.y, e[0], e[1], e[2], e[3]);
			const w = p.dir * (p.rate ? p.rate.omega : OMEGA);
			collidePoint(b, q[0], q[1], 4, 0.4, -w * (q[1] - p.cy), w * (q[0] - p.cx));
		}
	}

	function collideBalls(active) {
		const order = active.slice().sort((a, b) => a.y - b.y || a.id - b.id);
		for (let i = 0; i < order.length; i++) {
			const b1 = order[i];
			for (let j = i + 1; j < order.length; j++) {
				const b2 = order[j];
				const min = b1.r + b2.r;
				if (b2.y - b1.y >= min) break;
				const dx = b2.x - b1.x;
				const dy = b2.y - b1.y;
				const d2 = dx * dx + dy * dy;
				if (d2 >= min * min) continue;
				let nx = 1;
				let ny = 0;
				let d = 0;
				if (d2 > 0) {
					d = Math.sqrt(d2);
					nx = dx / d;
					ny = dy / d;
				}
				const half = (min - d) / 2;
				b1.x -= nx * half;
				b1.y -= ny * half;
				b2.x += nx * half;
				b2.y += ny * half;
				const rv = (b2.vx - b1.vx) * nx + (b2.vy - b1.vy) * ny;
				if (rv < 0) {
					const jn = (-(1 + BALL_RESTITUTION) * rv) / 2;
					b1.vx -= jn * nx;
					b1.vy -= jn * ny;
					b2.vx += jn * nx;
					b2.vy += jn * ny;
				}
			}
		}
	}

	function step(sim) {
		if (sim.over) return;
		sim.t++;

		const paddles = sim.map.paddles;
		for (let i = 0; i < paddles.length; i++) {
			const p = paddles[i];
			const c = p.rate ? p.rate.c : ROT_C;
			const s = (p.rate ? p.rate.s : ROT_S) * p.dir;
			const nx = p.ux * c - p.uy * s;
			const ny = p.ux * s + p.uy * c;
			const n = Math.sqrt(nx * nx + ny * ny);
			p.ux = nx / n;
			p.uy = ny / n;
		}

		const active = sim.active;
		for (let i = 0; i < active.length; i++) {
			const b = active[i];
			b.vy += GRAVITY * DT;
			b.vx *= AIR;
			b.vy *= AIR;
			const s2 = b.vx * b.vx + b.vy * b.vy;
			if (s2 > MAX_SPEED * MAX_SPEED) {
				const k = MAX_SPEED / Math.sqrt(s2);
				b.vx *= k;
				b.vy *= k;
			}
			b.x += b.vx * DT;
			b.y += b.vy * DT;
		}

		for (let it = 0; it < 2; it++) {
			collideBalls(active);
			for (let i = 0; i < active.length; i++) collideStatic(active[i], sim.map, sim.t);
		}

		// 멈춤 방지: 2초 넘게 거의 안 움직이면 공 번호로 정한 방향으로 살짝 민다(결정적).
		for (let i = 0; i < active.length; i++) {
			const b = active[i];
			if (b.vx * b.vx + b.vy * b.vy < 400) b.still = (b.still || 0) + 1;
			else b.still = 0;
			if (b.still > 240) {
				b.vx += b.id % 2 ? 120 : -120;
				b.vy -= 80;
				b.still = 0;
			}
		}

		const crossed = active.filter((b) => b.y > FINISH_Y);
		if (crossed.length) {
			crossed.sort((a, b) => b.y - a.y || a.id - b.id);
			for (const b of crossed) {
				b.done = true;
				sim.finished.push({ ticket: b.ticket, step: sim.t });
			}
			sim.active = active.filter((b) => !b.done);
		}

		if (sim.active.length === 0) {
			sim.over = true;
		} else if (sim.t >= MAX_STEPS) {
			const rest = sim.active.slice().sort((a, b) => b.y - a.y || a.id - b.id);
			for (const b of rest) {
				b.done = true;
				sim.finished.push({ ticket: b.ticket, step: sim.t, timeout: true });
			}
			sim.active = [];
			sim.over = true;
		}
	}

	function checksum(sim) {
		return fnv1a(sim.finished.map((f) => f.ticket + ':' + f.step).join(','))
			.toString(16)
			.padStart(8, '0');
	}

	function runHeadless(opts) {
		const sim = createSim(opts);
		while (!sim.over) step(sim);
		return { ranking: sim.finished.map((f) => f.ticket), steps: sim.t, checksum: checksum(sim) };
	}

	root.PinballEngine = {
		DT,
		GATE_STEPS,
		WORLD_W,
		FINISH_Y,
		createSim,
		step,
		checksum,
		runHeadless,
		paddleEnds
	};
})(typeof globalThis !== 'undefined' ? globalThis : this);
