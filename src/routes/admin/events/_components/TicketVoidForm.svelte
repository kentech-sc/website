<script lang="ts">
	import TicketX from '@lucide/svelte/icons/ticket-x';

	import { resolve } from '$app/paths';
	import ActionForm from '$components/ActionForm.svelte';
	import { formatKst } from '$lib/shared/format-kst.js';

	type Ticket = {
		id: string;
		reviewId: string | null;
		createdAt: string;
		usedAt: string | null;
		voidedAt: string | null;
		voidReason: string | null;
	};

	let { tickets }: { tickets: Ticket[] } = $props();
</script>

{#if tickets.length === 0}
	<p class="empty">받은 응모권이 없습니다.</p>
{:else}
	<ul class="ticket-list">
		{#each tickets as ticket (ticket.id)}
			<li>
				<div class="ticket-meta">
					<span>{formatKst(ticket.createdAt)} 발급</span>
					{#if ticket.reviewId}
						<a href={resolve('/academic/reviews/[reviewId]', { reviewId: ticket.reviewId })}>
							나온 평가 보기
						</a>
					{:else}
						<span class="hint">삭제됨</span>
					{/if}
					{#if ticket.voidedAt}
						<span class="hint">무효 · {ticket.voidReason}</span>
					{:else if ticket.usedAt}
						<span class="status-badge">{formatKst(ticket.usedAt)} 사용</span>
					{/if}
				</div>

				{#if !ticket.usedAt && !ticket.voidedAt}
					<ActionForm actionName="voidTicket" formName="voidTicket" policy="reload">
						<div class="void-form">
							<input type="hidden" name="ticket-id" value={ticket.id} />
							<input
								type="text"
								name="reason"
								placeholder="무효 사유"
								aria-label="무효 사유"
								required
							/>
							<button type="submit" class="ui-button is-danger is-compact">
								<TicketX size="0.8rem" />
								<span>무효</span>
							</button>
						</div>
					</ActionForm>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style lang="scss">
	.ticket-list {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;

		li {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			align-items: center;
			gap: 0.4rem;
			border: var(--control-border-width) solid var(--gray-border);
			border-radius: 0.4rem;
			padding: 0.4rem 0.6rem;
			font-size: 0.7rem;
		}
	}
	.ticket-meta,
	.void-form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem;
	}
	.hint,
	.empty {
		color: var(--gray-text);
		font-size: 0.7rem;
	}
</style>
