<script lang="ts">
	import { tick } from 'svelte';

	import PinballBoard from './_components/PinballBoard.svelte';

	import type { PinballOutcome } from '$lib/shared/pinball/engine.js';

	import PageHeader from '$components/PageHeader.svelte';
	import { slotOutcome } from '$lib/shared/pinball/engine.js';
	import { SEED_POOL } from '$lib/shared/pinball/seed-pool.js';

	// 임시 확인 화면이다. 실제 행사에서는 서버가 결과를 정해 seed 를 내려주므로 Task 9에서 지운다.
	const SEEDS = [...SEED_POOL.win, ...SEED_POOL.lose];

	let seed = $state<string | null>(null);
	let result = $state<{ outcome: PinballOutcome; message: string } | null>(null);
	let busy = $state(false);
	let board = $state<ReturnType<typeof PinballBoard>>();

	const roll = async () => {
		result = null;
		busy = true;
		seed = SEEDS[Math.floor(Math.random() * SEEDS.length)];
		await tick();
		board?.play();
	};

	const handleLand = (slot: number | null) => {
		busy = false;
		if (slot === null) {
			result = { outcome: 'lose', message: '시간이 초과되었습니다' };
			return;
		}
		const outcome = slotOutcome(slot);
		result = { outcome, message: outcome === 'win' ? '당첨!' : '아쉽지만 꽝' };
	};
</script>

<svelte:head><meta name="description" content="강의평가 핀볼 즉석 추첨 확인 화면" /></svelte:head>

<section class="page draw-page">
	<PageHeader
		title="핀볼 추첨"
		description="공이 1·3·5번 칸에 들어가면 당첨, 2·4번 칸이면 꽝입니다. 확인용 화면입니다."
	/>
	<PinballBoard bind:this={board} {seed} {result} onland={handleLand} />
	<button class="ui-button is-primary" disabled={busy} onclick={roll}>공 굴리기</button>
	{#if seed}<p class="draw-seed">시드 {seed}</p>{/if}
</section>

<style lang="scss">
	.draw-page {
		max-width: 32rem;
	}
	.draw-seed {
		color: var(--gray-text);
		font-size: 0.6rem;
		word-break: break-all;
	}
</style>
