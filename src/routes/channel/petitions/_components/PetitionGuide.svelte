<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	import { resolve } from '$app/paths';
	import { PETITION_DURATION_DAYS, PETITION_SUPPORT_THRESHOLD } from '$lib/shared/petition.js';

	let { audience }: { audience: 'all' | 'author' } = $props();

	const steps = [
		{ title: '작성', description: '실명으로 청원을 올립니다' },
		{
			title: '동의',
			description: `${PETITION_DURATION_DAYS}일 안에 ${PETITION_SUPPORT_THRESHOLD}명이 동의하면`
		},
		{ title: '검토', description: '총학생회가 내용을 검토하고' },
		{ title: '답변', description: '청원 글에 답변을 남깁니다' }
	];
</script>

{#snippet AuthorRules()}
	<ul>
		<li>작성자의 이름과 일부를 가린 아이디가 청원 글에 공개됩니다.</li>
		<li>
			작성자는 본인 청원에 동의할 수 없어, 다른 {PETITION_SUPPORT_THRESHOLD}명의 동의가 필요합니다.
		</li>
		<li>동의한 사람이 있으면 수정하거나 삭제할 수 없으니, 올리기 전에 내용을 확인해 주세요.</li>
		<li>
			{PETITION_DURATION_DAYS}일 안에 {PETITION_SUPPORT_THRESHOLD}명이 모이지 않으면 청원이
			종료됩니다.
		</li>
	</ul>
{/snippet}

{#snippet Scope()}
	<p>
		청원은 총학생회에 답변을 요청하는 절차입니다. 학생총회 소집처럼 회칙에서 연서를 요구하는 일에는
		별도의 연서가 필요합니다. <a href={resolve('/bylaws')}>회칙·세칙 보기</a>
	</p>
{/snippet}

<section class="module petition-guide" aria-label="청원 안내">
	{#if audience === 'author'}
		<h2>작성하기 전에 확인해 주세요</h2>
		{@render AuthorRules()}
		{@render Scope()}
	{:else}
		<ol>
			{#each steps as step, index (step.title)}
				<li>
					<strong>{index + 1}. {step.title}</strong>
					<span>{step.description}</span>
				</li>
			{/each}
		</ol>
		<details>
			<summary>
				작성·동의 규칙 자세히 보기
				<span class="disclosure-icon"><ChevronDown size="0.9rem" /></span>
			</summary>
			<h3>청원을 작성할 때</h3>
			{@render AuthorRules()}
			<h3>청원에 동의할 때</h3>
			<ul>
				<li>동의한 사람의 이름과 일부를 가린 아이디가 청원 글에 공개됩니다.</li>
				<li>
					{PETITION_SUPPORT_THRESHOLD}명이 모이기 전까지는 동의를 취소할 수 있고, 모인 뒤에는 취소할
					수 없습니다.
				</li>
				<li>
					{PETITION_SUPPORT_THRESHOLD}명이 모인 뒤에도 답변이 등록되기 전까지 동의할 수 있습니다.
				</li>
			</ul>
			{@render Scope()}
		</details>
	{/if}
</section>

<style lang="scss">
	@use '$style/media';

	.petition-guide {
		word-break: keep-all;
	}

	h2 {
		margin-bottom: 0.4rem;
		font-size: 0.9rem;
	}

	h3 {
		margin: 0.8rem 0 0.2rem;
		font-size: 0.8rem;
	}

	ol {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.8rem;
		list-style: none;

		@include media.mobile {
			grid-template-columns: repeat(2, 1fr);
		}

		strong {
			display: block;
			color: var(--secondary);
			font-size: 0.9rem;
		}
	}

	ol span,
	ul,
	p {
		font-size: 0.7rem;
	}

	ul {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		padding-left: 1rem;
	}

	p {
		margin-top: 0.8rem;
		color: var(--gray-text);
	}

	details {
		margin-top: 0.6rem;
		border-top: var(--divider-border-width) solid var(--gray-border);
		padding-top: 0.6rem;
	}

	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		cursor: pointer;
		font-size: 0.7rem;
	}
</style>
