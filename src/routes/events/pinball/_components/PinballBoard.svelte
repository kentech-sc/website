<script lang="ts">
	import { onMount } from 'svelte';

	import {
		BOARD_COLOR_TOKENS,
		createBurst,
		drawBoard,
		stepParticles,
		viewHeight
	} from './board-renderer.js';

	import type { PinballOutcome, PinballSim } from '$lib/shared/pinball/engine.js';
	import type { BoardColors, DrawPhase, Particle } from './board-renderer.js';

	import { resolveCssColors } from '$lib/client/css-color.js';
	import { createSim, DT, FINISH_Y, runHeadless, step } from '$lib/shared/pinball/engine.js';

	type Props = {
		seed: string | null;
		result?: { outcome: PinballOutcome; message: string } | null;
		speed?: number;
		onland: (slot: number | null) => void;
	};

	let { seed, result = null, speed = 1, onland }: Props = $props();

	let canvas = $state<HTMLCanvasElement>();
	let elapsed = $state(0);
	let countdown = $state(0);

	// 아래 값은 매 프레임 바뀌는 재생 상태라 화면 반응성 없이 둔다.
	let sim: PinballSim = createSim('');
	let loadedSeed: string | null = null;
	let phase: DrawPhase = 'idle';
	let colors: BoardColors | null = null;
	let particles: Particle[] = [];
	let camY = 0;
	let acc = 0;
	let timeScale = 1;
	// 공이 칸에 닿는 step. 시드로 미리 계산해 마지막 몇 초를 느리게 보여 준다.
	let landingStep = 0;
	let reduceMotion = false;

	// 착지 전 마지막 SLOW_SECONDS(게임 시간) 동안 SLOW_SCALE 배로 보여 준다(화면 연출 전용, 결과와 무관).
	const SLOW_SECONDS = 2;
	const SLOW_SCALE = 0.25;
	let ctx: CanvasRenderingContext2D | null = null;
	let frameId = 0;
	let last = 0;

	const cameraGoal = (target: HTMLCanvasElement) => {
		const vh = viewHeight(target);
		return Math.max(-20, Math.min(FINISH_Y + 140 - vh, sim.ball.y - vh * 0.45));
	};

	// 카운트다운·재생·꽃가루·카메라 이동이 남아 있을 때만 다음 프레임을 잡는다.
	const isAnimating = (target: HTMLCanvasElement) =>
		phase === 'countdown' ||
		phase === 'running' ||
		particles.length > 0 ||
		Math.abs(cameraGoal(target) - camY) > 0.5;

	const frame = (now: number) => {
		frameId = 0;
		if (!canvas || !ctx || !colors) return;
		const rawDt = Math.min(1, (now - last) / 1000);
		last = now;
		advance(rawDt);
		camY += (cameraGoal(canvas) - camY) * 0.08;
		drawBoard(ctx, sim, { camY }, colors, particles);
		if (isAnimating(canvas)) frameId = requestAnimationFrame(frame);
	};

	// 멈춰 있으면 한 프레임 그리고, 움직일 것이 있으면 이어서 돈다.
	const requestFrame = () => {
		if (frameId !== 0) return;
		last = performance.now();
		frameId = requestAnimationFrame(frame);
	};

	const reset = () => {
		loadedSeed = seed;
		sim = createSim(seed ?? '');
		landingStep = seed === null ? 0 : runHeadless(seed).steps;
		camY = 0;
		acc = 0;
		timeScale = 1;
		particles = [];
		countdown = 0;
		elapsed = 0;
		phase = 'idle';
		requestFrame();
	};

	// 그 seed 로 처음부터 카운트다운 후 재생한다.
	export const play = () => {
		if (seed === null || phase === 'countdown' || phase === 'running') return;
		reset();
		countdown = 3;
		phase = 'countdown';
		requestFrame();
		// 휴대폰에서는 버튼을 누른 자리 아래로 보드가 넘칠 수 있어, 보드 전체가 보이게 옮긴다.
		canvas?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' });
	};

	// seed 가 바뀌면 처음 상태로 되돌린다. play()가 이미 새 seed 로 시작했으면 건너뛴다.
	$effect(() => {
		if (seed !== loadedSeed) reset();
	});

	// 결과는 부모가 공이 칸에 닿은 뒤 넣어 준다. 당첨이면 꽃가루를 터뜨린다.
	$effect(() => {
		if (result?.outcome !== 'win' || !colors || reduceMotion) return;
		particles.push(...createBurst(sim.ball.x, FINISH_Y, colors));
		requestFrame();
	});

	const advance = (rawDt: number) => {
		if (countdown > 0) {
			countdown = Math.max(0, countdown - rawDt);
			if (countdown === 0) phase = 'running';
		}
		particles = stepParticles(particles, rawDt);
		if (phase !== 'running') return;

		const nearLanding = landingStep > 0 && (landingStep - sim.t) * DT <= SLOW_SECONDS;
		timeScale += ((nearLanding ? SLOW_SCALE : 1) - timeScale) * Math.min(1, rawDt * 6);
		acc += Math.min(0.1, rawDt) * speed * timeScale;
		while (acc >= DT && !sim.over) {
			step(sim);
			acc -= DT;
		}
		elapsed = sim.t * DT;
		if (sim.over) {
			phase = 'done';
			onland(sim.slot);
		}
	};

	onMount(() => {
		if (!canvas) return;
		const target = canvas;
		ctx = target.getContext('2d');
		if (!ctx) return;
		colors = resolveCssColors(target, BOARD_COLOR_TOKENS);
		reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

		const resize = () => {
			const rect = target.getBoundingClientRect();
			target.width = Math.round(rect.width * devicePixelRatio);
			target.height = Math.round(rect.height * devicePixelRatio);
			requestFrame();
		};
		const observer = new ResizeObserver(resize);
		observer.observe(target);
		resize();

		return () => {
			if (frameId !== 0) cancelAnimationFrame(frameId);
			frameId = 0;
			observer.disconnect();
		};
	});
</script>

<div class="pinball-board">
	<canvas bind:this={canvas} aria-label="공이 떨어져 당첨 칸이나 꽝 칸에 들어가는 화면"></canvas>
	<p class="board-hud"><strong>{elapsed.toFixed(1)}</strong>초</p>
	{#if result}
		<p class="board-banner" class:is-win={result.outcome === 'win'} role="status">
			{result.message}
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
		position: absolute;
		top: 0;
		right: 0;
		left: 0;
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
	.board-banner {
		position: absolute;
		top: 2.4rem;
		right: 0.6rem;
		left: 0.6rem;
		animation: banner-in 0.2s ease-out;
		border-radius: 0.6rem;
		background: var(--gray-text);
		padding: 0.4rem 0.8rem;
		pointer-events: none;
		color: var(--white);
		font-weight: 700;
		font-size: 0.9rem;
		text-align: center;
	}
	.board-banner.is-win {
		background: var(--tertiary);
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
