// 결정적 핀볼 물리 엔진.
// 같은 시드 + 같은 응모권 목록이면 어느 JS 엔진에서도 같은 결과가 나오도록
// 사칙연산·Math.sqrt(정확히 반올림이 표준으로 보장)·정수 연산만 쓴다.
// Math.sin/cos/random, 가변 프레임 간격은 쓰지 않는다. 계산 순서를 바꾸면 결과가 달라지므로
// 고칠 때는 engine.test.mjs 의 체크섬을 함께 확인한다.

export const DT = 1 / 120; // 고정 시간 간격(초)
export const WORLD_W = 480;
export const FINISH_Y = 2260;
export const GATE_STEPS = 180; // 1.5초
export const MAX_STEPS = 120 * 240; // 4분 넘으면 남은 공은 높이 순으로 순위

const GRAVITY = 560;
const MAX_SPEED = 620;
const AIR = 0.9995;
const FRICTION = 0.02;
const BALL_RESTITUTION = 0.5;
const SEG_THICK = 2.5;

type Rotation = { c: number; s: number; omega: number };

// 회전 패들: 한 스텝(1/120초)에 1/60 rad 회전. cos/sin 은 리터럴 상수로 고정.
const FAST: Rotation = { c: 0.9998611143, s: 0.0166658951, omega: 2 };
// 결승 앞 큰 막대: 한 스텝에 1/100 rad(1.2 rad/s)로 더 느리게 돈다.
const SLOW: Rotation = { c: 0.99995000041666, s: 0.00999983333417, omega: 1.2 };

export type Peg = { x: number; y: number; r: number; e: number; bumper?: boolean; hitT?: number };
export type Segment = { ax: number; ay: number; bx: number; by: number; until?: number };
export type Paddle = {
	cx: number;
	cy: number;
	len: number;
	ux: number;
	uy: number;
	dir: 1 | -1;
	rate: Rotation;
	big?: boolean;
};
export type PinballMap = { pegs: Peg[]; segs: Segment[]; paddles: Paddle[] };
export type Ball = {
	id: number;
	ticket: number;
	r: number;
	x: number;
	y: number;
	vx: number;
	vy: number;
	done: boolean;
	still: number;
};
export type Arrival = { ticket: number; step: number; timeout?: boolean };
export type PinballSim = {
	seed: string;
	t: number;
	balls: Ball[];
	active: Ball[];
	finished: Arrival[];
	map: PinballMap;
	over: boolean;
	minSpawnY: number;
};
export type DrawInput = { seed: string; tickets: number[]; ballRadius?: number };
export type DrawResult = { ranking: number[]; steps: number; checksum: string };

function fnv1a(text: string) {
	let h = 0x811c9dc5;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

function seg(ax: number, ay: number, bx: number, by: number): Segment {
	return { ax, ay, bx, by };
}

function paddle(cx: number, cy: number, len: number, vertical: boolean, dir: 1 | -1): Paddle {
	return { cx, cy, len, ux: vertical ? 0 : 1, uy: vertical ? 1 : 0, dir, rate: FAST };
}

// 벽에 너무 붙은 핀은 빼고(공이 끼임), 그 줄 높이에 벽 턱을 달아 공을 안쪽으로 민다.
function pegField(pegs: Peg[], segs: Segment[], yFrom: number, yTo: number) {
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

function buildMap(): PinballMap {
	const W = WORLD_W;
	const pegs: Peg[] = [];
	const segs: Segment[] = [];
	const paddles: Paddle[] = [];

	// 양쪽 벽
	segs.push(seg(0, -900, 0, FINISH_Y + 200));
	segs.push(seg(W, -900, W, FINISH_Y + 200));

	// 출발 게이트: 처음 GATE_STEPS 동안만 막아 두고 열어 공이 정렬된 뒤 함께 떨어지게 한다.
	segs.push({ ...seg(0, 228, W, 228), until: GATE_STEPS });

	// 섞는 구간: 깔때기 없이 게이트 아래에 서로 반대로 도는 풍차 세 개
	paddles.push(paddle(90, 340, 55, false, 1));
	paddles.push(paddle(240, 340, 55, true, -1));
	paddles.push(paddle(390, 340, 55, false, 1));

	// 1구간 핀 밭
	pegField(pegs, segs, 480, 1000);

	// 2구간 풍차 두 개 + 범퍼
	segs.push(seg(0, 1060, 60, 1100));
	segs.push(seg(W, 1060, W - 60, 1100));
	paddles.push(paddle(150, 1150, 70, false, 1));
	paddles.push(paddle(330, 1150, 70, true, -1));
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
	paddles.push({ ...paddle(135, 2140, 117, false, -1), rate: SLOW, big: true });
	paddles.push({ ...paddle(W - 135, 2140, 117, false, 1), rate: SLOW, big: true });

	return { pegs, segs, paddles };
}

export function createSim({ seed, tickets: input, ballRadius = 9 }: DrawInput): PinballSim {
	const seedText = String(seed);
	const tickets = input.slice();
	const r = ballRadius;
	const rand = mulberry32(fnv1a(seedText));
	const map = buildMap();

	// 응모권 섞기(Fisher-Yates). 출발 자리를 시드로 정하므로 자리에 따른 유불리가 응모권 번호와 무관하다.
	for (let i = tickets.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		const t = tickets[i];
		tickets[i] = tickets[j];
		tickets[j] = t;
	}

	const gap = 2 * r + 3;
	const cols = Math.floor((WORLD_W - 40) / gap);
	const balls = tickets.map((ticket, i): Ball => {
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
			done: false,
			still: 0
		};
	});

	return {
		seed: seedText,
		t: 0,
		balls,
		active: balls.slice(),
		finished: [],
		map,
		over: false,
		minSpawnY: balls.length ? balls[balls.length - 1].y : 0
	};
}

function collidePoint(
	b: Ball,
	cx: number,
	cy: number,
	R: number,
	e: number,
	svx: number,
	svy: number
) {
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

function closestOnSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
	const ex = bx - ax;
	const ey = by - ay;
	const l2 = ex * ex + ey * ey;
	let t = l2 > 0 ? ((px - ax) * ex + (py - ay) * ey) / l2 : 0;
	if (t < 0) t = 0;
	else if (t > 1) t = 1;
	return [ax + ex * t, ay + ey * t] as const;
}

export function paddleEnds(p: Paddle) {
	return [
		p.cx - p.ux * p.len,
		p.cy - p.uy * p.len,
		p.cx + p.ux * p.len,
		p.cy + p.uy * p.len
	] as const;
}

// hitT 는 화면 연출용 기록일 뿐 물리 계산에는 쓰지 않는다.
function collideStatic(b: Ball, map: PinballMap, t: number) {
	for (const p of map.pegs) {
		const dy = b.y - p.y;
		if (dy > 40 || dy < -40) continue;
		if (collidePoint(b, p.x, p.y, p.r, p.e, 0, 0) && p.bumper) p.hitT = t;
	}
	for (const s of map.segs) {
		if (s.until !== undefined && t > s.until) continue;
		const q = closestOnSeg(b.x, b.y, s.ax, s.ay, s.bx, s.by);
		collidePoint(b, q[0], q[1], SEG_THICK, 0.3, 0, 0);
	}
	for (const p of map.paddles) {
		const dy = b.y - p.cy;
		if (dy > p.len + 20 || dy < -p.len - 20) continue;
		const e = paddleEnds(p);
		const q = closestOnSeg(b.x, b.y, e[0], e[1], e[2], e[3]);
		const w = p.dir * p.rate.omega;
		collidePoint(b, q[0], q[1], 4, 0.4, -w * (q[1] - p.cy), w * (q[0] - p.cx));
	}
}

function collideBalls(active: Ball[]) {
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

export function step(sim: PinballSim) {
	if (sim.over) return;
	sim.t++;

	for (const p of sim.map.paddles) {
		const c = p.rate.c;
		const s = p.rate.s * p.dir;
		const nx = p.ux * c - p.uy * s;
		const ny = p.ux * s + p.uy * c;
		const n = Math.sqrt(nx * nx + ny * ny);
		p.ux = nx / n;
		p.uy = ny / n;
	}

	const active = sim.active;
	for (const b of active) {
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
		for (const b of active) collideStatic(b, sim.map, sim.t);
	}

	// 멈춤 방지: 2초 넘게 거의 안 움직이면 공 번호로 정한 방향으로 살짝 민다(결정적).
	for (const b of active) {
		if (b.vx * b.vx + b.vy * b.vy < 400) b.still += 1;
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

// 도착 순서와 도착 스텝으로 만든 결과 지문. 화면 재생과 서버 계산이 같은지 비교할 때 쓴다.
export function checksum(sim: PinballSim) {
	return fnv1a(sim.finished.map((f) => f.ticket + ':' + f.step).join(','))
		.toString(16)
		.padStart(8, '0');
}

export function runHeadless(input: DrawInput): DrawResult {
	const sim = createSim(input);
	while (!sim.over) step(sim);
	return { ranking: sim.finished.map((f) => f.ticket), steps: sim.t, checksum: checksum(sim) };
}
