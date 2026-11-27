<script lang="ts">
	import PinballBoard from './_components/PinballBoard.svelte';

	import type { Arrival } from '$lib/shared/pinball/engine.js';
	import type { DrawPhase } from './_components/board-renderer.js';

	import ChoiceTabs from '$components/ChoiceTabs.svelte';
	import Dialog from '$components/Dialog.svelte';
	import FormField from '$components/FormField.svelte';
	import PageHeader from '$components/PageHeader.svelte';
	import PanelHeader from '$components/PanelHeader.svelte';
	import { sha256Hex } from '$lib/shared/hash.js';

	const SPEED_OPTIONS = [
		{ value: '1', label: '1배' },
		{ value: '2', label: '2배' },
		{ value: '4', label: '4배' }
	] as const;
	const FOLLOW_OPTIONS = [
		{ value: 'leader', label: '선두' },
		{ value: 'mine', label: '내 공' }
	] as const;
	const START_LABEL: Record<DrawPhase, string> = {
		idle: '추첨 시작',
		countdown: '곧 시작',
		running: '진행 중',
		done: '다시 보기'
	};

	// 시제품 입력값. 실제 행사에서는 서버가 시드·응모권·상품 수·내 응모권을 내려준다.
	let seed = $state('kentech-2026-fall');
	let ticketCount = $state(120);
	let prizeCount = $state(5);
	let mineText = $state('7, 42, 88');
	let speed = $state<'1' | '2' | '4'>('1');
	let follow = $state<'leader' | 'mine'>('leader');

	let phase = $state<DrawPhase>('idle');
	let arrivals = $state<Arrival[]>([]);
	let verification = $state<{ checksum: string; verified: boolean } | null>(null);
	let winnersOpen = $state(false);
	let seedHash = $state('');
	let board = $state<ReturnType<typeof PinballBoard>>();

	const tickets = $derived(
		Array.from({ length: Math.max(2, Math.min(1000, ticketCount || 2)) }, (_, i) => i + 1)
	);
	const prizes = $derived(Math.max(1, prizeCount || 1));
	const mine = $derived(
		new Set(
			mineText
				.split(',')
				.map((part) => Number.parseInt(part.trim(), 10))
				.filter(Number.isFinite)
		)
	);
	const busy = $derived(phase === 'countdown' || phase === 'running');
	const winners = $derived(arrivals.slice(0, prizes));
	const pad4 = (n: number) => String(n).padStart(4, '0');

	$effect(() => {
		const text = seed;
		void sha256Hex(text).then((hash) => {
			if (text === seed) seedHash = hash;
		});
	});

	const handlePhase = (next: DrawPhase) => {
		phase = next;
		if (next !== 'done') {
			verification = null;
			winnersOpen = false;
		}
	};
</script>

<svelte:head><meta name="description" content="강의평가 응모권 핀볼 추첨" /></svelte:head>

<section class="page draw-page">
	<PageHeader
		title="응모권 추첨"
		description="먼저 결승선에 닿은 공부터 상품을 받습니다. 같은 시드로 돌리면 결과가 같습니다."
	/>

	<div class="draw-layout">
		<PinballBoard
			bind:this={board}
			{seed}
			{tickets}
			prizeCount={prizes}
			{mine}
			speed={Number(speed)}
			{follow}
			onphasechange={handlePhase}
			onarrive={(next) => (arrivals = next)}
			onfinish={(result) => {
				verification = result;
				winnersOpen = true;
			}}
		/>

		<div class="draw-side">
			<section class="module">
				<PanelHeader title="추첨 설정" description="시제품 확인용 입력입니다." />
				<div class="draw-fields">
					<FormField inputId="draw-seed" label="시드">
						<input id="draw-seed" bind:value={seed} disabled={busy} />
					</FormField>
					<p class="draw-hash">SHA-256 {seedHash || '-'}</p>
					<div class="draw-row">
						<FormField inputId="draw-count" label="응모권 수">
							<input
								id="draw-count"
								type="number"
								min="2"
								max="1000"
								bind:value={ticketCount}
								disabled={busy}
							/>
						</FormField>
						<FormField inputId="draw-prizes" label="상품 수">
							<input
								id="draw-prizes"
								type="number"
								min="1"
								max="50"
								bind:value={prizeCount}
								disabled={busy}
							/>
						</FormField>
					</div>
					<FormField inputId="draw-mine" label="내 응모권 번호 (쉼표로 구분)">
						<input id="draw-mine" bind:value={mineText} />
					</FormField>
					<button class="ui-button is-primary" disabled={busy} onclick={() => board?.start()}>
						{START_LABEL[phase]}
					</button>
					<div class="draw-option">
						<span>속도</span>
						<ChoiceTabs name="draw-speed" options={[...SPEED_OPTIONS]} bind:value={speed} />
					</div>
					<div class="draw-option">
						<span>화면</span>
						<ChoiceTabs name="draw-follow" options={[...FOLLOW_OPTIONS]} bind:value={follow} />
					</div>
				</div>
			</section>

			<section class="module">
				<PanelHeader title="도착 순서" />
				{#if arrivals.length}
					<ol class="arrival-list">
						{#each arrivals as arrival, index (arrival.ticket)}
							<li class:is-prize={index < prizes} class:is-mine={mine.has(arrival.ticket)}>
								<span>{index + 1}</span>
								<strong>#{pad4(arrival.ticket)}</strong>
								{#if index < prizes}
									<span class="status-badge">당첨</span>
								{:else if mine.has(arrival.ticket)}
									<span class="status-badge is-mine">내 공</span>
								{/if}
							</li>
						{/each}
					</ol>
				{:else}
					<p class="draw-empty">추첨을 시작하면 여기에 쌓입니다.</p>
				{/if}
				{#if verification}
					<p class={verification.verified ? 'success' : 'error'}>
						화면 결과 {verification.checksum} · 다시 계산 결과와 {verification.verified
							? '일치'
							: '불일치'}
					</p>
				{/if}
			</section>
		</div>
	</div>

	<Dialog
		title="당첨 응모권"
		description={`상품 ${prizes}개 · 응모권 ${tickets.length}장`}
		bind:open={winnersOpen}
	>
		<ol class="arrival-list">
			{#each winners as winner, index (winner.ticket)}
				<li class="is-prize" class:is-mine={mine.has(winner.ticket)}>
					<span>{index + 1}등</span>
					<strong>#{pad4(winner.ticket)}</strong>
					{#if mine.has(winner.ticket)}<span class="status-badge is-mine">내 응모권</span>{/if}
				</li>
			{/each}
		</ol>
	</Dialog>
</section>

<style lang="scss">
	@use '$style/media';

	.draw-page {
		max-width: 64rem;
	}
	.draw-layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 16rem;
		align-items: start;
		gap: 1rem;

		@include media.mobile {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	.draw-side {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	.draw-fields {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.draw-row {
		display: flex;
		gap: 0.4rem;
	}
	.draw-hash {
		margin-top: -0.4rem;
		padding-left: 0.2rem;
		color: var(--gray-text);
		font-size: 0.6rem;
		word-break: break-all;
	}
	.draw-option {
		display: flex;
		justify-content: space-between;
		align-items: center;
		color: var(--gray-text);
		font-size: 0.7rem;
	}
	.draw-empty {
		color: var(--gray-text);
		font-size: 0.7rem;
	}
	.arrival-list {
		max-height: 20rem;
		overflow: auto;
		font-variant-numeric: tabular-nums;
		list-style: none;
	}
	.arrival-list > li {
		display: grid;
		grid-template-columns: 2.4rem 1fr auto;
		align-items: center;
		border-bottom: var(--divider-border-width) solid var(--gray-border);
		padding: 0.2rem 0;
		font-size: 0.8rem;
	}
	.arrival-list > li > span:first-child {
		color: var(--gray-text);
	}
	.arrival-list > li > strong {
		font-weight: 500;
	}
	.arrival-list > li.is-prize > strong {
		color: var(--tertiary);
		font-weight: 700;
	}
	.arrival-list > li.is-mine > strong {
		color: var(--secondary);
	}
	.status-badge {
		background: var(--tertiary-bg);
		color: var(--tertiary);
	}
	.status-badge.is-mine {
		background: var(--secondary-bg);
		color: var(--secondary);
	}
	.draw-side > .module > .success,
	.draw-side > .module > .error {
		margin-top: 0.6rem;
	}
</style>
