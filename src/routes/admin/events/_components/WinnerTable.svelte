<script lang="ts">
	import CircleX from '@lucide/svelte/icons/circle-x';
	import Square from '@lucide/svelte/icons/square';
	import SquareCheck from '@lucide/svelte/icons/square-check';

	import type { ReviewPreview } from '$lib/types/review.type.js';
	import type { PageData } from '../$types.js';

	import { resolve } from '$app/paths';
	import ActionForm from '$components/ActionForm.svelte';
	import Dialog from '$components/Dialog.svelte';
	import FormField from '$components/FormField.svelte';
	import InlineActionForm from '$components/InlineActionForm.svelte';
	import { formatKst } from '$lib/shared/format-kst.js';

	type Winner = PageData['winners'][number];

	let { winners }: { winners: Winner[] } = $props();

	let cancelTarget = $state<Winner | null>(null);
	let dialogOpen = $state(false);

	const openCancel = (winner: Winner) => {
		cancelTarget = winner;
		dialogOpen = true;
	};

	const closeCancel = () => {
		dialogOpen = false;
	};
</script>

{#snippet reviewLink(review: ReviewPreview, courseName: string, courseId: string)}
	<a href={resolve('/academic/reviews/[reviewId]', { reviewId: review.id })}>
		{review.title || '(제목 없음)'}
	</a>
	<p class="review-meta">{courseName} ({courseId}) · {formatKst(review.createdAt)}</p>
{/snippet}

{#if winners.length === 0}
	<p class="empty">아직 당첨자가 없습니다.</p>
{:else}
	<div class="table-scroll">
		<table>
			<thead>
				<tr>
					<th>실명</th>
					<th>닉네임</th>
					<th>이메일</th>
					<th>당첨 시각</th>
					<th>강의평가</th>
					<th>수령 완료</th>
					<th>취소</th>
				</tr>
			</thead>
			<tbody>
				{#each winners as winner (winner.playId)}
					<tr class:is-cancelled={winner.cancelledAt !== null}>
						<td>{winner.realName}</td>
						<td>@{winner.nickname}</td>
						<td>{winner.email}</td>
						<td>{formatKst(winner.createdAt)}</td>
						<td class="reviews">
							<span class="status-badge">당첨에 사용</span>
							{#if winner.winningReview}
								<div class="winning-review">
									{@render reviewLink(
										winner.winningReview,
										winner.winningCourseName,
										winner.winningCourseId
									)}
								</div>
							{:else}
								<p class="review-meta">{winner.winningCourseName} ({winner.winningCourseId})</p>
								{#if winner.deletedReview}
									<details class="deleted-review">
										<summary>{winner.deletedReview.title || '(제목 없음)'} · 삭제됨</summary>
										<p>{winner.deletedReview.comment || '(내용 없음)'}</p>
									</details>
								{:else}
									<p class="review-meta">삭제된 강의평가 · 내용 기록 없음</p>
								{/if}
							{/if}
							{#if winner.otherReviews.length > 0}
								<details class="other-reviews">
									<summary>다른 강의평가 {winner.otherReviews.length}건</summary>
									<ul>
										{#each winner.otherReviews as review (review.id)}
											<li>{@render reviewLink(review, review.courseName, review.courseId)}</li>
										{/each}
									</ul>
								</details>
							{/if}
						</td>
						{#if winner.cancelledAt !== null}
							<td colspan="2" class="cancelled-note">
								{formatKst(winner.cancelledAt)} 취소 · {winner.cancelReason}
							</td>
						{:else}
							<td>
								<InlineActionForm
									actionName="claim"
									policy="reload"
									buttonClass="ui-button is-compact"
									buttonLabel={winner.claimedAt ? '수령 완료 되돌리기' : '수령 완료로 표시'}
									hiddenFields={[
										{ name: 'play-id', value: winner.playId },
										{ name: 'claimed', value: String(winner.claimedAt === null) }
									]}
								>
									{#if winner.claimedAt}
										<SquareCheck size="0.8rem" />
										<span>{formatKst(winner.claimedAt)}</span>
									{:else}
										<Square size="0.8rem" />
										<span>미수령</span>
									{/if}
								</InlineActionForm>
							</td>
							<td>
								<button
									type="button"
									class="ui-button is-danger is-compact"
									disabled={winner.claimedAt !== null}
									title={winner.claimedAt ? '수령 완료된 당첨은 취소할 수 없습니다.' : undefined}
									onclick={() => openCancel(winner)}
								>
									<CircleX size="0.8rem" />
									<span>당첨 취소</span>
								</button>
							</td>
						{/if}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}

<Dialog
	title="당첨 취소"
	description="취소하면 상품이 하나 다시 생깁니다. 되돌릴 수 없습니다."
	bind:open={dialogOpen}
>
	{#if cancelTarget}
		{#key cancelTarget.playId}
			<ActionForm
				actionName="cancelWin"
				formName="cancelWin"
				policy="reload"
				afterSuccess={closeCancel}
			>
				<input type="hidden" name="play-id" value={cancelTarget.playId} />
				<p class="target">{cancelTarget.realName} · @{cancelTarget.nickname}</p>
				<FormField inputId="cancel-reason" label="취소 사유">
					<textarea name="reason" id="cancel-reason" rows="3" required></textarea>
				</FormField>
				<button type="submit" class="ui-button is-danger">
					<CircleX size="0.8rem" />
					<span>당첨 취소</span>
				</button>
			</ActionForm>
		{/key}
	{/if}
</Dialog>

<style lang="scss">
	.table-scroll {
		overflow-x: auto;
	}
	table {
		width: 100%;
		font-size: 0.7rem;
	}
	th,
	td {
		padding: 0.4rem 0.6rem;
		text-align: left;
		white-space: nowrap;
	}
	tr.is-cancelled td {
		color: var(--gray-text);
	}
	.cancelled-note {
		white-space: normal;
	}
	.reviews {
		min-width: 12rem;
		max-width: 20rem;
		white-space: normal;
		overflow-wrap: anywhere;
	}
	.winning-review,
	.deleted-review,
	.other-reviews {
		margin-top: 0.3rem;
	}
	.review-meta {
		color: var(--gray-text);
		font-size: inherit;
	}
	.reviews summary {
		cursor: pointer;
	}
	.deleted-review p {
		margin-top: 0.2rem;
		font-size: inherit;
		white-space: pre-wrap;
	}
	.other-reviews ul {
		margin-top: 0.3rem;
		padding-inline-start: 1rem;
	}
	.other-reviews li + li {
		margin-top: 0.3rem;
	}
	.target {
		margin-bottom: 0.6rem;
		font-weight: 600;
	}
	.empty {
		color: var(--gray-text);
		font-size: 0.7rem;
	}
</style>
