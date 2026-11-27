<script lang="ts">
	import * as Sentry from '@sentry/sveltekit';
	import { tick } from 'svelte';

	import EventStatus from './_components/EventStatus.svelte';
	import PinballBoard from './_components/PinballBoard.svelte';
	import PlayHistory from './_components/PlayHistory.svelte';

	import type { PinballOutcome } from '$lib/shared/pinball/engine.js';
	import type { ActionResult } from '@sveltejs/kit';

	import { invalidateAll } from '$app/navigation';
	import ActionForm from '$components/ActionForm.svelte';
	import PageHeader from '$components/PageHeader.svelte';
	import { slotOutcome } from '$lib/shared/pinball/engine.js';

	type Run = { playId: string; outcome: PinballOutcome; replay: boolean; cancelled: boolean };

	let { data } = $props();

	let formResult = $state<ActionResult | null>(null);
	let board = $state<ReturnType<typeof PinballBoard>>();
	let seed = $state<string | null>(null);
	let result = $state<{ outcome: PinballOutcome; message: string } | null>(null);
	let run = $state<Run | null>(null);
	let busy = $state(false);

	const showBoard = $derived(data.event.phase === 'open' || data.plays.length > 0);

	const start = async (next: Run, nextSeed: string) => {
		result = null;
		run = next;
		seed = nextSeed;
		busy = true;
		await tick();
		board?.play();
	};

	const handlePlaySuccess = async () => {
		if (formResult?.type !== 'success' || !formResult.data) return;
		const {
			playId,
			seed: nextSeed,
			outcome
		} = formResult.data as {
			playId: string;
			seed: string;
			outcome: PinballOutcome;
		};
		await start({ playId, outcome, replay: false, cancelled: false }, nextSeed);
	};

	const bannerMessage = (current: Run) => {
		if (current.cancelled) return '다시 보기 · 당첨 취소됨';
		const text = current.outcome === 'win' ? '당첨! 커피 쿠폰(5,000원)' : '아쉽지만 꽝';
		return current.replay ? `다시 보기 · ${text}` : text;
	};

	// 결과는 서버가 정한다. 공이 다른 칸에 떨어지거나 시간을 넘겨도 배너는 서버 결과로 띄우고, 어긋남만 알린다.
	const handleLand = (slot: number | null) => {
		const current = run;
		busy = false;
		if (!current) return;
		if (slot === null || slotOutcome(slot) !== current.outcome) {
			Sentry.captureMessage('pinball replay mismatch', {
				extra: {
					playId: current.playId,
					slot,
					serverOutcome: current.outcome,
					replay: current.replay
				}
			});
		}
		// 취소된 당첨은 꽝 모양으로 띄워 폭죽이 터지지 않게 한다.
		result = {
			outcome: current.cancelled ? 'lose' : current.outcome,
			message: bannerMessage(current)
		};
		if (!current.replay) void invalidateAll();
	};
</script>

<svelte:head>
	<meta
		name="description"
		content="강의평가를 쓰고 받은 응모권으로 핀볼을 굴려 커피 쿠폰에 도전합니다."
	/>
</svelte:head>

<section class="page pinball-page">
	<PageHeader
		title="강의평가 이벤트"
		description="강의평가 1건에 응모권 1장. 공이 1·3·5번 칸에 들어가면 커피 쿠폰 당첨입니다."
	/>

	<EventStatus
		event={data.event}
		blocked={data.blocked}
		unusedTickets={data.unusedTickets}
		activeWin={data.activeWin}
	>
		{#snippet playButton()}
			<ActionForm
				actionName="play"
				bind:formResult
				policy="inline"
				afterSuccess={handlePlaySuccess}
				afterConflict={invalidateAll}
			>
				<button type="submit" class="ui-button is-primary" disabled={busy}>도전하기</button>
			</ActionForm>
		{/snippet}
	</EventStatus>

	{#if showBoard}
		<PinballBoard bind:this={board} {seed} {result} onland={handleLand} />
	{/if}

	<PlayHistory
		plays={data.plays}
		disabled={busy}
		onreplay={(play) =>
			start(
				{ playId: play.id, outcome: play.outcome, replay: true, cancelled: play.cancelled },
				play.seed
			)}
	/>
</section>

<style lang="scss">
	.pinball-page {
		max-width: 32rem;
	}
</style>
