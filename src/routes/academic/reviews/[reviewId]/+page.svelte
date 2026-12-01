<script lang="ts">
	import ReviewArticle from '../_components/ReviewArticle.svelte';
	import ReviewHeader from '../_components/ReviewHeader.svelte';

	import type { Review } from '$lib/types/review.type.js';

	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Dialog from '$components/Dialog.svelte';

	let { data } = $props();
	const review = $derived<Review>(data.review);
	const permissions = $derived(data.permissions);

	// 평가를 저장하면서 이벤트 응모권이 나왔을 때만 안내 창을 띄운다.
	let ticketNoticeOpen = $state(page.url.searchParams.get('ticket') === 'issued');

	$effect(() => {
		if (ticketNoticeOpen || !page.url.searchParams.has('ticket')) return;
		// 창을 닫으면 주소에서 표시를 지워, 새로 고쳐도 다시 뜨지 않게 한다.
		replaceState(resolve('/academic/reviews/[reviewId]', { reviewId: review.id }), page.state);
	});
</script>

<section class="page">
	<ReviewHeader pageType="detail" />
	<ReviewArticle {review} {permissions} />

	<Dialog
		title="응모권 1장을 받았습니다"
		description="강의평가 이벤트에서 핀볼을 한 번 굴릴 수 있습니다."
		placement="center"
		bind:open={ticketNoticeOpen}
	>
		<div class="ticket-notice-actions">
			<button
				type="button"
				class="ui-button is-secondary"
				onclick={() => (ticketNoticeOpen = false)}
			>
				나중에
			</button>
			<a class="ui-button is-primary" href={resolve('/events/pinball')}>공 굴리러 가기</a>
		</div>
	</Dialog>
</section>

<style lang="scss">
	.ticket-notice-actions {
		display: flex;
		justify-content: flex-end;
		gap: 0.4rem;
	}
</style>
