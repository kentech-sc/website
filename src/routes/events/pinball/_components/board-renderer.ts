import type { PinballSim } from '$lib/shared/pinball/engine.js';

import {
	FINISH_Y,
	paddleEnds,
	SLOT_COUNT,
	slotOutcome,
	WORLD_W
} from '$lib/shared/pinball/engine.js';

export type DrawPhase = 'idle' | 'countdown' | 'running' | 'done';

// 보드에서 쓰는 역할 → 사이트 색 토큰. 새 색은 만들지 않는다.
export const BOARD_COLOR_TOKENS = {
	background: 'white',
	text: 'text',
	muted: 'gray-text',
	surface: 'gray-bg',
	wall: 'tertiary',
	peg: 'gray',
	paddle: 'secondary',
	bumper: 'primary',
	ball: 'secondary',
	accent: 'tertiary',
	winSlot: 'tertiary-bg',
	loseSlot: 'gray-bg'
} as const;

export type BoardColors = Record<keyof typeof BOARD_COLOR_TOKENS, string>;

export type Particle = {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	rot: number;
	vr: number;
	color: string;
};

export type BoardView = { camY: number };

// 결승 칸을 그리는 높이. 엔진의 칸막이 선분 아래 끝(FINISH_Y + 80)과 맞춘다.
const SLOT_DEPTH = 80;
const FONT = "'Pretendard', sans-serif";

export function viewHeight(canvas: HTMLCanvasElement) {
	return canvas.height / (canvas.width / WORLD_W);
}

// 아래 Math.random 은 꽃가루 연출에만 쓰고, 결과에는 영향이 없다.
export function createBurst(x: number, y: number, colors: BoardColors): Particle[] {
	const palette = [colors.accent, colors.paddle, colors.bumper];
	return Array.from({ length: 36 }, (_, i) => {
		const angle = Math.random() * Math.PI * 2;
		const speed = 100 + Math.random() * 220;
		return {
			x,
			y,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed - 200,
			life: 1 + Math.random() * 0.6,
			rot: Math.random() * 6,
			vr: (Math.random() - 0.5) * 10,
			color: palette[i % palette.length]
		};
	});
}

export function stepParticles(particles: Particle[], dt: number) {
	for (const p of particles) {
		p.vy += 700 * dt;
		p.vx *= 0.99;
		p.x += p.vx * dt;
		p.y += p.vy * dt;
		p.rot += p.vr * dt;
		p.life -= dt;
	}
	return particles.filter((p) => p.life > 0);
}

function drawSlots(ctx: CanvasRenderingContext2D, colors: BoardColors, landed: number | null) {
	const w = WORLD_W / SLOT_COUNT;
	ctx.fillStyle = colors.surface;
	ctx.fillRect(0, FINISH_Y + SLOT_DEPTH, WORLD_W, 400);
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (let k = 0; k < SLOT_COUNT; k++) {
		const win = slotOutcome(k) === 'win';
		ctx.fillStyle = win ? colors.winSlot : colors.loseSlot;
		ctx.fillRect(k * w, FINISH_Y, w, SLOT_DEPTH);
		if (landed === k) {
			ctx.strokeStyle = win ? colors.accent : colors.muted;
			ctx.lineWidth = 3;
			ctx.strokeRect(k * w + 2, FINISH_Y + 2, w - 4, SLOT_DEPTH - 4);
		}
		ctx.fillStyle = win ? colors.accent : colors.muted;
		ctx.font = `700 18px ${FONT}`;
		ctx.fillText(win ? '당첨' : '꽝', k * w + w / 2, FINISH_Y + SLOT_DEPTH / 2 + 10);
	}
	ctx.strokeStyle = colors.accent;
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.moveTo(0, FINISH_Y);
	ctx.lineTo(WORLD_W, FINISH_Y);
	ctx.stroke();
}

export function drawBoard(
	ctx: CanvasRenderingContext2D,
	sim: PinballSim,
	view: BoardView,
	colors: BoardColors,
	particles: Particle[]
) {
	const canvas = ctx.canvas;
	const scale = canvas.width / WORLD_W;
	const top = view.camY - 40;
	const bottom = view.camY + viewHeight(canvas) + 40;

	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.fillStyle = colors.background;
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.setTransform(scale, 0, 0, scale, 0, -view.camY * scale);
	ctx.lineCap = 'round';

	// 칸은 칸막이·벽보다 먼저 칠해 선이 위에 보이게 한다.
	if (FINISH_Y + SLOT_DEPTH > top && FINISH_Y < bottom) drawSlots(ctx, colors, sim.slot);

	for (const s of sim.map.segs) {
		if (Math.max(s.ay, s.by) < top || Math.min(s.ay, s.by) > bottom) continue;
		const isGate = s.until !== undefined;
		if (isGate && sim.t > (s.until ?? 0)) continue;
		ctx.strokeStyle = isGate ? colors.muted : colors.wall;
		ctx.lineWidth = isGate ? 3 : 4;
		ctx.setLineDash(isGate ? [8, 6] : []);
		ctx.beginPath();
		ctx.moveTo(s.ax, s.ay);
		ctx.lineTo(s.bx, s.by);
		ctx.stroke();
	}
	ctx.setLineDash([]);

	for (const p of sim.map.pegs) {
		if (p.y < top || p.y > bottom) continue;
		ctx.beginPath();
		ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
		if (!p.bumper) {
			ctx.fillStyle = colors.peg;
			ctx.fill();
			continue;
		}
		// 부딪힌 직후 잠깐 채워졌다가 빠진다.
		const hit = p.hitT !== undefined ? Math.max(0, 1 - (sim.t - p.hitT) / 18) : 0;
		ctx.fillStyle = hit > 0 ? colors.bumper : colors.background;
		ctx.globalAlpha = hit > 0 ? 0.35 + hit * 0.65 : 1;
		ctx.fill();
		ctx.globalAlpha = 1;
		ctx.lineWidth = 3;
		ctx.strokeStyle = colors.bumper;
		ctx.stroke();
	}

	for (const p of sim.map.paddles) {
		if (p.cy + p.len < top || p.cy - p.len > bottom) continue;
		const e = paddleEnds(p);
		ctx.lineWidth = p.big ? 9 : 6;
		ctx.strokeStyle = colors.paddle;
		ctx.beginPath();
		ctx.moveTo(e[0], e[1]);
		ctx.lineTo(e[2], e[3]);
		ctx.stroke();
		ctx.beginPath();
		ctx.arc(p.cx, p.cy, 3.5, 0, Math.PI * 2);
		ctx.fillStyle = colors.background;
		ctx.fill();
	}

	const b = sim.ball;
	ctx.beginPath();
	ctx.arc(b.x, b.y, b.r - 0.5, 0, Math.PI * 2);
	ctx.fillStyle = colors.ball;
	ctx.fill();
	ctx.lineWidth = 1.5;
	ctx.strokeStyle = colors.accent;
	ctx.stroke();

	for (const p of particles) {
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.rotate(p.rot);
		ctx.globalAlpha = Math.min(1, p.life);
		ctx.fillStyle = p.color;
		ctx.fillRect(-3, -1.5, 6, 3);
		ctx.restore();
	}
	ctx.globalAlpha = 1;
}
