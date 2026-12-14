<script lang="ts">
	import InlineActionForm from '$components/InlineActionForm.svelte';
	import {
		SubmissionKind,
		SubmissionStatus,
		type SubmissionPermissions
	} from '$lib/types/submission.type.js';

	let {
		submission,
		permissions
	}: {
		submission: { id: string; kind: SubmissionKind; status: SubmissionStatus };
		permissions: SubmissionPermissions;
	} = $props();

	const isPetition = $derived(submission.kind === SubmissionKind.Petition);
	const hiddenFields = $derived([{ name: 'submission-id', value: submission.id }]);
	const policy = $derived({
		kind: 'detail' as const,
		notFoundRedirectTo: isPetition ? '/channel/petitions' : '/channel/feedback'
	});
</script>

{#if permissions.canReview}
	<section class="module workflow-action">
		<InlineActionForm actionName="startReview" {hiddenFields} {policy}>검토 시작</InlineActionForm>
	</section>
{:else if permissions.canCancelReview}
	<section class="module workflow-action">
		<InlineActionForm actionName="cancelReview" {hiddenFields} {policy}>검토 취소</InlineActionForm>
	</section>
{:else if isPetition && submission.status === SubmissionStatus.Ongoing}
	<section class="module"><p>30일 안에 10명 이상이 동의하면 검토 대기 상태가 됩니다.</p></section>
{:else if isPetition && submission.status === SubmissionStatus.Expired}
	<section class="module"><p>청원 기간이 만료되었습니다.</p></section>
{/if}

<style lang="scss">
	.workflow-action {
		display: flex;
	}

	p {
		font-size: 0.9rem;
	}
</style>
