<script lang="ts">
	import InlineActionForm from '$components/InlineActionForm.svelte';
	import { SubmissionKind, type SubmissionPermissions } from '$lib/types/submission.type.js';

	let {
		submission,
		permissions
	}: {
		submission: { id: string; kind: SubmissionKind };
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
{/if}

<style lang="scss">
	.workflow-action {
		display: flex;
	}
</style>
