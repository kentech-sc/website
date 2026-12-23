<script lang="ts">
	import {
		getPetitionDeadline,
		PETITION_DURATION_DAYS,
		PETITION_SUPPORT_THRESHOLD
	} from '$lib/shared/petition.js';
	import { SubmissionStatus } from '$lib/types/submission.type.js';

	let {
		status,
		createdAt,
		supportCount
	}: { status: SubmissionStatus; createdAt: string; supportCount: number } = $props();

	// 서버와 브라우저의 시간대가 달라도 같은 마감 시각을 보여 준다.
	const deadline = $derived(
		new Intl.DateTimeFormat('ko-KR', {
			timeZone: 'Asia/Seoul',
			month: 'long',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23'
		}).format(new Date(getPetitionDeadline(createdAt)))
	);
	const percent = $derived(Math.min(100, (supportCount / PETITION_SUPPORT_THRESHOLD) * 100));
</script>

{#if status !== SubmissionStatus.Answered}
	<section class="module" aria-label="청원 진행 상황">
		{#if status === SubmissionStatus.Ongoing}
			<p>
				<strong>동의 {supportCount}/{PETITION_SUPPORT_THRESHOLD}명</strong>
				<span>{deadline}까지</span>
			</p>
			<span class="progress-track" aria-hidden="true">
				<span class="progress-fill" style:width={`${percent}%`}></span>
			</span>
			<p>
				{PETITION_DURATION_DAYS}일 안에 {PETITION_SUPPORT_THRESHOLD}명이 모이면 총학생회가 검토한 뒤
				답변합니다.
			</p>
		{:else if status === SubmissionStatus.Pending}
			<p>
				필요한 동의가 모여 총학생회의 검토를 기다리고 있습니다. 답변이 등록되기 전까지 계속 동의할
				수 있습니다.
			</p>
		{:else if status === SubmissionStatus.Reviewing}
			<p>총학생회가 검토하고 있습니다. 답변이 등록되기 전까지 계속 동의할 수 있습니다.</p>
		{:else}
			<p>
				{PETITION_DURATION_DAYS}일 안에 {PETITION_SUPPORT_THRESHOLD}명이 모이지 않아 종료된
				청원입니다.
			</p>
		{/if}
	</section>
{/if}

<style lang="scss">
	section {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		word-break: keep-all;
	}

	p {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 0.4rem;
		font-size: 0.8rem;
	}

	p > span {
		color: var(--gray-text);
	}

	.progress-track {
		height: 0.4rem;
	}
</style>
