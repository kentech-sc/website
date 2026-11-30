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
			<strong>당첨을 축하합니다!</strong>
			12월 8일(화) 18:00~19:00에 RC교육생활관 1층 스파크(행사기획국 기말고사 응원이벤트)로 오시면, 당첨을
			확인하고 서명한 뒤 이디야 커피 쿠폰(5,000원)을 드립니다.
		</p>
		<p class="claim-state">
			{win.claimedAt
				? `${formatKst(win.claimedAt)}에 쿠폰을 받았습니다.`
				: '해당 시간에 수령하지 못한 당첨자에게는 정보국에서 개별 연락드립니다.'}
		</p>
	</div>
{/snippet}

<section class="module event-status">
	{#if event.phase === 'before'}
		<p class="info">
			{formatKst(event.startsAt)}부터 시작합니다. 그때부터 쓴 강의평가에 응모권이 나옵니다.
		</p>
		{@render reviewLink()}
	{:else}
		<dl class="event-stats">
			<div>
				<dt>남은 쿠폰</dt>
				<dd>{event.remainingPrizes}개</dd>
			</div>
			<div>
				<dt>내 응모권</dt>
				<dd>{unusedTickets}장</dd>
			</div>
		</dl>
		{#if event.phase === 'closed'}
			<p class="info">이벤트가 끝났습니다. 참여해 주셔서 감사합니다.</p>
		{/if}
		{#if activeWin}
			{@render claimNotice(activeWin)}
		{:else if event.phase === 'closed'}
			<!-- 종료 안내는 위에서 보여 줬다 -->
		{:else if blocked}
			<p class="warn">응모가 제한되었습니다. 궁금한 점은 총학생회 정보국에 문의해 주세요.</p>
		{:else if unusedTickets > 0}
			{@render playButton()}
		{:else}
			<p class="info">남은 응모권이 없습니다. 강의평가를 쓰면 한 장 더 받을 수 있습니다.</p>
			{@render reviewLink()}
		{/if}
		{#if event.phase === 'open'}
			<p class="event-period">
				{formatKst(event.endsAt)}까지 진행되며, 쿠폰이 모두 소진되면 조기 종료됩니다.
			</p>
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
