import type { PinballSim } from '$lib/shared/pinball/engine.js';

import { FINISH_Y, paddleEnds, WORLD_W } from '$lib/shared/pinball/engine.js';

export type DrawPhase = 'idle' | 'countdown' | 'running' | 'done';

// 보드에서 쓰는 역할 → 사이트 색 토큰. 새 색은 만들지 않는다.
export const BOARD_COLOR_TOKENS = {
	background: 'white',
	text: 'text',
	muted: 'gray-text',
	border: 'gray-border',
	surface: 'gray-bg',
	wall: 'tertiary',
	peg: 'gray',
	paddle: 'secondary',
	bumper: 'primary',
	mine: 'secondary',
	accent: 'tertiary'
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

export type BoardView = {
	camY: number;
	// 미니맵이 HUD에 가리지 않도록 위아래로 비워 둘 높이(CSS px)
	inset: number;
};

const FONT = "'Pretendard', sans-serif";

export function viewHeight(canvas: HTMLCanvasElement) {
	return canvas.height / (canvas.width / WORLD_W);
}

// 아래 Math.random 은 꽃가루 연출에만 쓰고, 추첨 결과에는 영향이 없다.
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

export function drawBoard(
	ctx: CanvasRenderingContext2D,
	sim: PinballSim,
	view: BoardView,
	colors: BoardColors,
	mine: Set<number>,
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

	// 결승선은 큰 막대 위에 그려, 막대가 결승선 아래로 지나가는 것처럼 보이게 한다.
	if (FINISH_Y > top && FINISH_Y < bottom) {
		for (let x = 0; x < WORLD_W; x += 12) {
			const odd = (x / 12) % 2 === 1;
			ctx.fillStyle = odd ? colors.accent : colors.background;
			ctx.fillRect(x, FINISH_Y, 12, 6);
			ctx.fillStyle = odd ? colors.background : colors.accent;
			ctx.fillRect(x, FINISH_Y + 6, 12, 6);
		}
		ctx.strokeStyle = colors.accent;
		ctx.lineWidth = 1;
		ctx.strokeRect(0, FINISH_Y, WORLD_W, 12);
		ctx.fillStyle = colors.surface;
		ctx.fillRect(0, FINISH_Y + 12, WORLD_W, 400);
	}

	const balls = sim.active
		.slice()
		.sort((a, b) => Number(mine.has(a.ticket)) - Number(mine.has(b.ticket)));
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	for (const b of balls) {
		if (b.y < top || b.y > bottom) continue;
		const isMine = mine.has(b.ticket);
		ctx.beginPath();
		ctx.arc(b.x, b.y, b.r - 0.5, 0, Math.PI * 2);
		ctx.fillStyle = isMine ? colors.mine : colors.background;
		ctx.fill();
		ctx.lineWidth = 1;
		ctx.strokeStyle = isMine ? colors.accent : colors.peg;
		ctx.stroke();
		ctx.fillStyle = isMine ? colors.background : colors.text;
		ctx.font = `600 ${b.ticket >= 100 ? 7 : 8.5}px ${FONT}`;
		ctx.fillText(String(b.ticket), b.x, b.y + 0.5);
	}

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

	drawMinimap(ctx, sim, view, colors, mine);
}

function drawMinimap(
	ctx: CanvasRenderingContext2D,
	sim: PinballSim,
	view: BoardView,
	colors: BoardColors,
	mine: Set<number>
) {
	const canvas = ctx.canvas;
	const dpr = canvas.width / canvas.getBoundingClientRect().width;
	const w = 22 * dpr;
	const y0 = view.inset * dpr;
	const h = canvas.height - 2 * y0;
	const x0 = canvas.width - w - 10 * dpr;
	const minY = sim.minSpawnY - 40;
	const sx = w / WORLD_W;
	const sy = h / (FINISH_Y + 40 - minY);
	const toMap = (y: number) => y0 + (y - minY) * sy;

	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.fillStyle = colors.surface;
	ctx.fillRect(x0, y0, w, h);
	ctx.strokeStyle = colors.border;
	ctx.lineWidth = dpr;
	ctx.strokeRect(x0, y0, w, h);
	ctx.strokeStyle = colors.accent;
	ctx.strokeRect(x0, toMap(view.camY), w, viewHeight(canvas) * sy);
	ctx.fillStyle = colors.accent;
	ctx.fillRect(x0, toMap(FINISH_Y), w, 2 * dpr);
	for (const b of sim.active) {
		const isMine = mine.has(b.ticket);
		const r = (isMine ? 2.4 : 1) * dpr;
		ctx.fillStyle = isMine ? colors.mine : colors.muted;
		ctx.fillRect(x0 + b.x * sx - r, toMap(b.y) - r, r * 2, r * 2);
	}
}
