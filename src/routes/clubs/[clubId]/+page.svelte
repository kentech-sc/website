<script lang="ts">
	import '$style/nmu.scss';

	import Clock from '@lucide/svelte/icons/clock';
	import Pencil from '@lucide/svelte/icons/pencil';
	import DOMPurify from 'isomorphic-dompurify';

	import ClubHandover from '../_components/ClubHandover.svelte';
	import ClubHeader from '../_components/ClubHeader.svelte';

	import { resolve } from '$app/paths';
	import ArticleHeader from '$components/ArticleHeader.svelte';
	import FileList from '$components/FileList.svelte';
	import { CLUB_CATEGORY_LABELS } from '$lib/shared/club.js';
	import { formatDate } from '$lib/shared/utils.js';

	let { data } = $props();

	const club = $derived(data.club);
</script>

{#snippet actions()}
	{#if data.canEdit}
		<a
			class="ui-button is-icon is-primary"
			aria-label="수정"
			href={resolve('/clubs/[clubId]/edit', { clubId: club.id })}><Pencil size="1rem" /></a
		>
	{/if}
{/snippet}

<section class="page">
	<ClubHeader />

	<article class="module">
		<ArticleHeader {actions}>
			{#snippet title()}{club.name}{/snippet}
			{#snippet metadata()}
				<span class="status-badge">{CLUB_CATEGORY_LABELS[club.category]}</span>
				{#if club.lastEditedAt}
					<span><Clock size="0.8rem" />{formatDate(club.lastEditedAt)} 수정</span>
				{/if}
			{/snippet}
		</ArticleHeader>
		{#if club.summary}
			<p class="lead">{club.summary}</p>
		{:else if data.canEdit}
			<p class="lead is-empty">한 줄 소개가 비어 있습니다. 수정 버튼을 눌러 적어 주세요.</p>
		{/if}
		<!-- eslint-disable svelte/no-at-html-tags -->
		<pre class="nmu">{@html DOMPurify.sanitize(club.content)}</pre>
	</article>
	<FileList fileMetas={data.files} isEditing={false} />
	<ClubHandover canHandOver={data.canHandOver} />
</section>

<style lang="scss">
	.status-badge {
		background: color-mix(in srgb, var(--secondary) 10%, var(--white));
		color: var(--secondary);
	}

	.lead {
		margin: 0.6rem 0;
		border-left: 0.2rem solid var(--secondary);
		padding-left: 0.6rem;
		font-weight: 600;
		word-break: keep-all;
		overflow-wrap: anywhere;
	}

	.lead.is-empty {
		border-color: var(--gray-border);
		color: var(--gray-text);
		font-weight: 400;
		font-size: 0.8rem;
	}

	pre {
		line-height: 1.5;
	}
</style>
