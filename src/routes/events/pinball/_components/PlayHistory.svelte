<script module lang="ts">
	import type { PinballOutcome } from '$lib/shared/pinball/engine.js';

	export type PlayRecord = {
		id: string;
		createdAt: string;
		outcome: PinballOutcome;
		seed: string | null;
		cancelled: boolean;
	};
</script>

<script lang="ts">
	import PanelHeader from '$components/PanelHeader.svelte';
	import { formatKst } from '$lib/shared/format-kst.js';

	type Props = {
		plays: PlayRecord[];
		disabled: boolean;
		onreplay: (play: PlayRecord & { seed: string }) => void;
	};

	let { plays, disabled, onreplay }: Props = $props();

	const badgeLabel = (play: PlayRecord) =>
		play.cancelled ? '취소됨' : play.outcome === 'win' ? '당첨' : '꽝';
</script>

<section class="module play-history">
	<PanelHeader title="내 기록" description="다시 보기를 누르면 그때 굴린 공을 볼 수 있습니다." />
	{#if plays.length}
		<ul>
			{#each plays as play (play.id)}
				<li>
					<time datetime={play.createdAt}>{formatKst(play.createdAt)}</time>
					<span
						class="status-badge"
						class:is-lose={play.outcome === 'lose'}
						class:is-cancelled={play.cancelled}>{badgeLabel(play)}</span
					>
					{#if play.seed}
						{@const seed = play.seed}
						<button
							type="button"
							class="ui-button is-secondary is-compact"
							{disabled}
							onclick={() => onreplay({ ...play, seed })}>다시 보기</button
						>
					{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="empty">아직 굴린 공이 없습니다.</p>
	{/if}
</section>

<style lang="scss">
	ul {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.4rem 0;
	}
	li + li {
		border-top: var(--divider-border-width) solid var(--gray-border);
	}
	time {
		flex: 1;
		min-width: 0;
		font-size: 0.8rem;
		font-variant-numeric: tabular-nums;
	}
	.status-badge.is-lose,
	.status-badge.is-cancelled {
		background: var(--gray-bg);
		color: var(--gray-text);
	}
	.empty {
		color: var(--gray-text);
		font-size: 0.8rem;
	}
</style>
