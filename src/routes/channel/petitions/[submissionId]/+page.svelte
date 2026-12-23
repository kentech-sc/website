<script lang="ts">
	import SubmissionArticle from '../../_components/SubmissionArticle.svelte';
	import SubmissionHeader from '../../_components/SubmissionHeader.svelte';
	import SubmissionResponse from '../../_components/SubmissionResponse.svelte';
	import SubmissionWorkflow from '../../_components/SubmissionWorkflow.svelte';
	import SupportList from '../../_components/SupportList.svelte';
	import PetitionProgress from '../_components/PetitionProgress.svelte';

	import type { FileMeta } from '$lib/types/file-meta.type.js';

	import FileList from '$components/FileList.svelte';
	import { PETITION_SUPPORT_THRESHOLD } from '$lib/shared/petition.js';
	import { SubmissionStatus, type Submission } from '$lib/types/submission.type.js';

	let { data } = $props();
	const petition = $derived<Submission>(data.petition);
	const supporterNames = $derived<string[]>(data.supporterNames);
	const fileMetas = $derived<FileMeta[]>(data.files);
	const permissions = $derived(data.permissions);

	const supportHint = $derived.by(() => {
		if (permissions.canCancelSupport) {
			return `${PETITION_SUPPORT_THRESHOLD}명이 모이기 전까지 취소할 수 있습니다.`;
		}
		if (!permissions.canSupport) return undefined;

		// 이번 동의로 인원이 채워지거나 이미 채워졌다면 되돌릴 수 없다.
		const isFinal =
			petition.status !== SubmissionStatus.Ongoing ||
			petition.supportCount + 1 >= PETITION_SUPPORT_THRESHOLD;
		const cancelRule = isFinal
			? '지금 동의하면 취소할 수 없습니다.'
			: `${PETITION_SUPPORT_THRESHOLD}명이 모이기 전까지 취소할 수 있습니다.`;
		return `동의하면 이름과 일부를 가린 아이디가 이 글에 공개됩니다. ${cancelRule}`;
	});
</script>

<section class="page">
	<SubmissionHeader mode="petition" pageType="detail" />

	<SubmissionArticle submission={petition} {permissions} {supportHint} />
	<FileList {fileMetas} isEditing={false} />
	<PetitionProgress
		status={petition.status}
		createdAt={petition.createdAt}
		supportCount={petition.supportCount}
	/>
	<SubmissionWorkflow submission={petition} {permissions} />
	<SubmissionResponse submission={petition} {permissions} listHref="/channel/petitions" />
	<SupportList {supporterNames} />
</section>
