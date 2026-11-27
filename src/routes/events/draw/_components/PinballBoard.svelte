<script lang="ts">
	import { onMount } from 'svelte';

	import {
		BOARD_COLOR_TOKENS,
		createBurst,
		drawBoard,
		stepParticles,
		viewHeight
	} from './board-renderer.js';

	import type { Arrival, PinballSim } from '$lib/shared/pinball/engine.js';
	import type { BoardColors, DrawPhase, Particle } from './board-renderer.js';

	import { resolveCssColors } from '$lib/client/css-color.js';
	import {
		checksum,
		createSim,
		DT,
		FINISH_Y,
		runHeadless,
		step,
		WORLD_W
	} from '$lib/shared/pinball/engine.js';

	type Props = {
		seed: string;
		tickets: number[];
		prizeCount: number;
		mine: Set<number>;
		speed: number;
		follow: 'leader' | 'mine';
		onphasechange: (phase: DrawPhase) => void;
		onarrive: (arrivals: Arrival[]) => void;
		onfinish: (result: { checksum: string; verified: boolean }) => void;
	};

	let { seed, tickets, prizeCount, mine, speed, follow, onphasechange, onarrive, onfinish }: Props =
		$props();

	const HUD_INSET = 44;
	const BANNER_SECONDS = 2.2;

	let canvas = $state<HTMLCanvasElement>();
	let elapsed = $state(0);
	let arrivedCount = $state(0);
	let countdown = $state(0);
	let banner = $state<{ rank: number; ticket: number; isMine: boolean } | null>(null);

	// 아래 값은 매 프레임 바뀌는 재생 상태라 화면 반응성 없이 둔다.
	let sim: PinballSim | null = null;
	let phase: DrawPhase = 'idle';
	let colors: BoardColors | null = null;
	let particles: Particle[] = [];
	let camY = 0;
	let acc = 0;
	let timeScale = 1;
	let bannerTimer = 0;
	let reported = 0;
	let finishReported = false;
	let reduceMotion = false;

	const pad4 = (n: number) => String(n).padStart(4, '0');

	const setPhase = (next: DrawPhase) => {
		phase = next;
		onphasechange(next);
	};

	const reset = () => {
		sim = createSim({ seed, tickets });
		camY = sim.minSpawnY - 40;
		acc = 0;
		timeScale = 1;
		particles = [];
		reported = 0;
		finishReported = false;
		bannerTimer = 0;
		banner = null;
		countdown = 0;
		elapsed = 0;
		arrivedCount = 0;
		onarrive([]);
		setPhase('idle');
	};

	export const start = () => {
		if (phase === 'countdown' || phase === 'running') return;
		if (!sim || sim.t > 0) reset();
		countdown = 3;
		setPhase('countdown');
	};

	// 시드나 응모권이 바뀌면 처음 상태로 되돌린다.
	$effect(reset);

	const updateCamera = (current: PinballSim, target: HTMLCanvasElement) => {
		const vh = viewHeight(target);
		let goal = FINISH_Y + 120 - vh;
		if (current.active.length) {
			const mineBalls = current.active.filter((b) => mine.has(b.ticket));
			const pool = follow === 'mine' && mineBalls.length ? mineBalls : current.active;
			goal = Math.max(...pool.map((b) => b.y)) - vh * 0.6;
		}
		goal = Math.max(current.minSpawnY - 40, Math.min(FINISH_Y + 140 - vh, goal));
		camY += (goal - camY) * 0.08;
	};

	const reportArrivals = (current: PinballSim) => {
		if (!colors || reported === current.finished.length) return;
		for (; reported < current.finished.length; reported++) {
			const rank = reported + 1;
			if (rank > prizeCount) continue;
			const ticket = current.finished[reported].ticket;
			banner = { rank, ticket, isMine: mine.has(ticket) };
			bannerTimer = BANNER_SECONDS;
			if (!reduceMotion) particles.push(...createBurst(WORLD_W / 2, FINISH_Y, colors));
		}
		arrivedCount = current.finished.length;
		onarrive(current.finished.slice());
	};

	const finish = (current: PinballSim) => {
		const live = checksum(current);
		const again = runHeadless({ seed, tickets }).checksum;
		setPhase('done');
		finishReported = true;
		onfinish({ checksum: live, verified: live === again });
	};

	const advance = (current: PinballSim, rawDt: number) => {
		if (countdown > 0) {
			countdown = Math.max(0, countdown - rawDt);
			if (countdown === 0) setPhase('running');
		}
		particles = stepParticles(particles, rawDt);
		if (bannerTimer > 0) {
			bannerTimer -= rawDt;
			if (bannerTimer <= 0) banner = null;
		}
		if (phase !== 'running') return;

		// 상품이 남았고 결승 근처에 공이 있으면 슬로모션(화면 연출 전용)
		const nearFinish =
			current.finished.length < prizeCount && current.active.some((b) => b.y > FINISH_Y - 110);
		timeScale += ((nearFinish ? 0.35 : 1) - timeScale) * Math.min(1, rawDt * 6);
		acc += Math.min(0.1, rawDt) * speed * timeScale;
		while (acc >= DT && !current.over) {
			step(current);
			acc -= DT;
		}
		elapsed = current.t * DT;
	};

	onMount(() => {
		if (!canvas) return;
		const target = canvas;
		const ctx = target.getContext('2d');
		if (!ctx) return;
		colors = resolveCssColors(target, BOARD_COLOR_TOKENS);
		reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

		const resize = () => {
			const rect = target.getBoundingClientRect();
			target.width = Math.round(rect.width * devicePixelRatio);
			target.height = Math.round(rect.height * devicePixelRatio);
		};
		const observer = new ResizeObserver(resize);
		observer.observe(target);
		resize();

		let last = performance.now();
		let frameId = 0;
		const frame = (now: number) => {
			const rawDt = Math.min(1, (now - last) / 1000);
			last = now;
			if (sim && colors) {
				advance(sim, rawDt);
				reportArrivals(sim);
				if (sim.over && !finishReported && bannerTimer <= 0) finish(sim);
				updateCamera(sim, target);
				drawBoard(ctx, sim, { camY, inset: HUD_INSET }, colors, mine, particles);
			}
			frameId = requestAnimationFrame(frame);
		};
		frameId = requestAnimationFrame(frame);
		return () => {
			cancelAnimationFrame(frameId);
			observer.disconnect();
		};
	});
</script>

<div class="pinball-board">
	<canvas bind:this={canvas} aria-label="응모권 공이 떨어지는 추첨 화면"></canvas>
	<p class="board-hud">
		<span><strong>{elapsed.toFixed(1)}</strong>초</span>
		<span>도착 <strong>{arrivedCount} / {tickets.length}</strong></span>
		<span class="board-prize"
			>남은 상품 <strong>{Math.max(0, prizeCount - arrivedCount)}</strong></span
		>
	</p>
	{#if banner}
		<p class="board-banner" class:is-mine={banner.isMine} role="status">
			{banner.rank}등 #{pad4(banner.ticket)}
			<small>{banner.isMine ? '내 응모권' : `상품 ${prizeCount - banner.rank}개 남음`}</small>
		</p>
	{/if}
	{#if countdown > 0}
		<p class="board-countdown" aria-live="assertive">{Math.ceil(countdown)}</p>
	{/if}
</div>

<style lang="scss">
	.pinball-board {
		position: relative;
		border: var(--control-border-width) solid var(--gray-border);
		border-radius: 1.4rem;
		background: var(--white);
		height: min(80svh, 40rem);
		overflow: hidden;
	}
	canvas {
		display: block;
		width: 100%;
		height: 100%;
	}
	.board-hud {
		display: flex;
		position: absolute;
		top: 0;
		right: 0;
		left: 0;
		gap: 0.8rem;
		border-bottom: var(--divider-border-width) solid var(--gray-border);
		background: color-mix(in srgb, var(--white) 92%, transparent);
		padding: 0.4rem 0.8rem;
		pointer-events: none;
		color: var(--gray-text);
		font-size: 0.7rem;
		font-variant-numeric: tabular-nums;
	}
	.board-hud strong {
		color: var(--text);
		font-weight: 600;
	}
	.board-prize {
		margin-left: auto;
	}
	.board-prize strong {
		color: var(--tertiary);
	}
	.board-banner {
		position: absolute;
		top: 2.4rem;
		right: 2.4rem;
		left: 0.6rem;
		animation: banner-in 0.2s ease-out;
		border-radius: 0.6rem;
		background: var(--tertiary);
		padding: 0.4rem 0.8rem;
		pointer-events: none;
		color: var(--white);
		font-weight: 700;
		font-size: 0.9rem;
		font-variant-numeric: tabular-nums;
	}
	.board-banner.is-mine {
		background: var(--secondary);
	}
	.board-banner small {
		margin-left: 0.4rem;
		font-weight: 500;
		font-size: 0.7rem;
	}
	.board-countdown {
		position: absolute;
		top: 40%;
		left: 50%;
		transform: translate(-50%, -50%);
		color: var(--tertiary);
		font-weight: 700;
		font-size: 3.6rem;
		-webkit-text-stroke: 0.4rem var(--white);
		paint-order: stroke fill;
		pointer-events: none;
	}
	@keyframes banner-in {
		from {
			transform: translateY(-0.4rem);
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.board-banner {
			animation: none;
		}
	}
</style>
