// 결정적 핀볼 물리 엔진(공 하나, 결승 칸 5개).
// 같은 시드면 어느 JS 엔진에서도 같은 칸·같은 스텝이 나오도록
// 사칙연산·Math.sqrt(정확히 반올림이 표준으로 보장)·정수 연산만 쓴다.
// Math.sin/cos/random, 가변 프레임 간격은 쓰지 않는다. 계산 순서를 바꾸면 결과가 달라지므로
// 고칠 때는 engine.test.mjs 의 고정 시드 지문, PINBALL_ENGINE_VERSION, seed-pool.ts 를 함께 바꾼다.

export type PinballOutcome = 'win' | 'lose';

export const PINBALL_ENGINE_VERSION = 2;
export const DT = 1 / 120; // 고정 시간 간격(초)
export const WORLD_W = 480;
export const FINISH_Y = 1560;
export const SLOT_COUNT = 5;
export const GATE_STEPS = 60; // 0.5초
export const MAX_STEPS = 120 * 30; // 30초 넘으면 시간 초과

const GRAVITY = 560;
const MAX_SPEED = 620;
const AIR = 0.9995;
const FRICTION = 0.02;
const SEG_THICK = 2.5;
const BALL_R = 9;

type Rotation = { c: number; s: number; omega: number };

// 회전 패들: 한 스텝(1/120초)에 1/60 rad 회전. cos/sin 은 리터럴 상수로 고정.
const FAST: Rotation = { c: 0.9998611143, s: 0.0166658951, omega: 2 };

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
export type Ball = { x: number; y: number; vx: number; vy: number; r: number; still: number };
export type PinballSim = {
	seed: string;
	t: number;
	ball: Ball;
	map: PinballMap;
	over: boolean;
	slot: number | null;
	timeout: boolean;
};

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

// 맵은 좌우 대칭이다. 가운데 한 구멍으로 모으는 깔때기는 두지 않는다(칸이 의미가 없어진다).
function buildMap(): PinballMap {
	const W = WORLD_W;
	const pegs: Peg[] = [];
	const segs: Segment[] = [];
	const paddles: Paddle[] = [];

	// 양쪽 벽
	segs.push(seg(0, -200, 0, FINISH_Y + 200));
	segs.push(seg(W, -200, W, FINISH_Y + 200));

	// 출발 게이트: 처음 GATE_STEPS 동안만 막아 둔다.
	segs.push({ ...seg(0, 60, W, 60), until: GATE_STEPS });

	// 섞는 구간: 서로 반대로 도는 풍차 세 개
	paddles.push(paddle(90, 170, 55, false, 1));
	paddles.push(paddle(240, 170, 55, true, -1));
	paddles.push(paddle(390, 170, 55, false, -1));

	// 1구간 핀 밭
	pegField(pegs, segs, 300, 600);

	// 2구간 풍차 두 개 + 범퍼
	// 윗부분이 가운데에서 바깥으로 돌아, 공을 가장자리로 밀어내며 시간을 끈다(2026-12-01 사용자 요청).
	segs.push(seg(0, 660, 60, 700));
	segs.push(seg(W, 660, W - 60, 700));
	paddles.push(paddle(150, 760, 70, false, -1));
	paddles.push(paddle(330, 760, 70, false, 1));
	pegs.push({ x: 240, y: 850, r: 22, e: 1.15, bumper: true });

	// 3구간 양쪽 경사로 + 범퍼
	segs.push(seg(0, 920, 120, 980));
	segs.push(seg(W, 920, W - 120, 980));
	pegs.push({ x: 150, y: 1060, r: 14, e: 1.1, bumper: true });
	pegs.push({ x: W - 150, y: 1060, r: 14, e: 1.1, bumper: true });

	// 4구간 핀 밭
	pegField(pegs, segs, 1140, 1360);

	// 5구간 결승 직전 풍차 두 개(2026-12-01 사용자 요청). 공을 한 번 더 붙잡아 결승 직전에 시간을 끈다.
	// 풍차 중심이 칸 한가운데(x 150·330) 위에 있으면 그 칸(2·4번)으로 갈 공을 쳐내 도착 비율이 한쪽으로 쏠렸다.
	// 가장자리(x 96·384)에서 윗부분이 안쪽으로 돌 때 다섯 칸이 17~28%로 가장 고르다.
	// 막대 끝(반지름 50)이 결승 칸막이 위끝(FINISH_Y - 40)에 닿지 않게 둔다.
	paddles.push(paddle(96, 1440, 50, false, 1));
	paddles.push(paddle(384, 1440, 50, false, -1));

	// 결승 칸막이
	for (let k = 1; k < SLOT_COUNT; k++) {
		const x = (WORLD_W / SLOT_COUNT) * k;
		segs.push(seg(x, FINISH_Y - 40, x, FINISH_Y + 80));
	}

	return { pegs, segs, paddles };
}

export function slotAt(x: number) {
	const clamped = x < 0 ? 0 : x >= WORLD_W ? WORLD_W - 1e-9 : x;
	return Math.floor(clamped / (WORLD_W / SLOT_COUNT));
}

export function slotOutcome(slot: number): PinballOutcome {
	return slot % 2 === 0 ? 'win' : 'lose';
}

export function createSim(seed: string): PinballSim {
	const seedText = String(seed);
	const rand = mulberry32(fnv1a(seedText));
	const ball: Ball = {
		x: 40 + rand() * (WORLD_W - 80),
		y: 40,
		vx: (rand() - 0.5) * 20,
		vy: 0,
		r: BALL_R,
		still: 0
	};
	return {
		seed: seedText,
		t: 0,
		ball,
		map: buildMap(),
		over: false,
		slot: null,
		timeout: false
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

	const b = sim.ball;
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

	for (let it = 0; it < 2; it++) collideStatic(b, sim.map, sim.t);

	// 멈춤 방지: 2초 넘게 거의 안 움직이면 스텝 번호의 짝홀로 정한 방향으로 살짝 민다(결정적).
	if (b.vx * b.vx + b.vy * b.vy < 400) b.still += 1;
	else b.still = 0;
	if (b.still > 240) {
		b.vx += sim.t % 2 ? 120 : -120;
		b.vy -= 80;
		b.still = 0;
	}

	if (b.y > FINISH_Y) {
		sim.slot = slotAt(b.x);
		sim.over = true;
	} else if (sim.t >= MAX_STEPS) {
		sim.slot = null;
		sim.timeout = true;
		sim.over = true;
	}
}

export function runHeadless(seed: string): {
	slot: number | null;
	steps: number;
	timeout: boolean;
} {
	const sim = createSim(seed);
	while (!sim.over) step(sim);
	return { slot: sim.slot, steps: sim.t, timeout: sim.timeout };
}
