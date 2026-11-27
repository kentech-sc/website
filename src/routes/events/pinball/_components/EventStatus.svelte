<script lang="ts">
	import type { EventPhase } from '$lib/shared/event.js';
	import type { Snippet } from 'svelte';

	import { resolve } from '$app/paths';
	import { formatKst } from '$lib/shared/format-kst.js';

	type Props = {
		event: { startsAt: string; endsAt: string; phase: EventPhase; remainingPrizes: number };
		blocked: boolean;
		unusedTickets: number;
		activeWin: { playId: string; createdAt: string; claimedAt: string | null } | null;
		/** 기간 중이고 도전할 수 있을 때 그리는 도전 버튼 */
		playButton: Snippet;
	};

	let { event, blocked, unusedTickets, activeWin, playButton }: Props = $props();
</script>

{#snippet reviewLink()}
	<a class="ui-button is-secondary" href={resolve('/academic/reviews/new')}>강의평가 쓰기</a>
{/snippet}

{#snippet claimNotice(win: NonNullable<Props['activeWin']>)}
	<div class="success claim-notice" role="status">
		<p>
			<strong>당첨되었습니다.</strong>
			RC교육생활관 1층 스파크에서 당첨 확인·서명 후 커피 쿠폰(5,000원)을 받습니다.
		</p>
		<p class="claim-state">
			{win.claimedAt ? `${formatKst(win.claimedAt)} 수령 완료` : '아직 받지 않았습니다.'}
		</p>
	</div>
{/snippet}

<section class="module event-status">
	{#if event.phase === 'before'}
		<p class="info">
			{formatKst(event.startsAt)}에 시작합니다. 강의평가를 쓰면 응모권을 받습니다.
		</p>
		{@render reviewLink()}
	{:else}
		<dl class="event-stats">
			<div>
				<dt>남은 상품</dt>
				<dd>{event.remainingPrizes}개</dd>
			</div>
			<div>
				<dt>내 응모권</dt>
				<dd>{unusedTickets}장</dd>
			</div>
		</dl>
		{#if event.phase === 'closed'}
			<p class="info">이벤트가 종료되었습니다. 참여해 주셔서 감사합니다.</p>
		{/if}
		{#if activeWin}
			{@render claimNotice(activeWin)}
		{:else if event.phase === 'closed'}
			<!-- 종료 안내는 위에서 보여 줬다 -->
		{:else if blocked}
			<p class="warn">운영진 확인 결과 이번 이벤트 응모가 제한되었습니다.</p>
		{:else if unusedTickets > 0}
			{@render playButton()}
		{:else}
			<p class="info">응모권이 없습니다. 강의평가를 쓰면 응모권 1장을 받습니다.</p>
			{@render reviewLink()}
		{/if}
		{#if event.phase === 'open'}
			<p class="event-period">{formatKst(event.endsAt)}까지 · 상품이 모두 나가면 끝납니다.</p>
		{/if}
	{/if}
</section>

<style lang="scss">
	.event-status {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.event-stats {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
		margin: 0;
	}
	.event-stats div {
		border-radius: 0.8rem;
		background: var(--gray-bg);
		padding: 0.4rem 0.6rem;
	}
	dt {
		color: var(--gray-text);
		font-size: 0.7rem;
	}
	dd {
		margin: 0;
		font-weight: 700;
		font-size: 1.2rem;
		font-variant-numeric: tabular-nums;
	}
	.claim-notice {
		flex-direction: column;
		align-items: flex-start;
		gap: 0.2rem;
	}
	.claim-state,
	.event-period {
		font-size: 0.7rem;
	}
	.event-period {
		color: var(--gray-text);
	}
</style>
