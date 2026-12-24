<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import FormField from '$components/FormField.svelte';
	import PageHeader from '$components/PageHeader.svelte';
	import {
		CLUB_CATEGORY_LABELS,
		CLUB_PAGE_DESCRIPTION,
		CLUB_PAGE_TITLE
	} from '$lib/shared/club.js';

	let { data } = $props();

	function changeCategory(category: string) {
		goto(resolve(category ? (`/clubs?category=${category}` as const) : '/clubs'), {
			keepFocus: true,
			noScroll: true
		});
	}
</script>

<section class="page">
	<PageHeader title={CLUB_PAGE_TITLE} description={CLUB_PAGE_DESCRIPTION}>
		{#if data.canManageClubsGlobally}
			<a href={resolve('/admin/clubs')} class="ui-button is-primary"><span>동아리 관리</span></a>
		{/if}
	</PageHeader>

	<FormField inputId="club-category" label="분야">
		<select
			id="club-category"
			value={data.selectedCategory}
			onchange={(event) => changeCategory(event.currentTarget.value)}
		>
			<option value="">전체</option>
			{#each Object.entries(CLUB_CATEGORY_LABELS) as [value, label] (value)}
				<option {value}>{label}</option>
			{/each}
		</select>
	</FormField>

	{#if data.clubs.length}
		<ul class="module is-flush content-list">
			{#each data.clubs as club (club.id)}
				<li>
					<a href={resolve('/clubs/[clubId]', { clubId: club.id })} class="content-list-item">
						<header>
							<strong>{club.name}</strong>
							<span class="status-badge">{CLUB_CATEGORY_LABELS[club.category]}</span>
						</header>
						<p class:empty={!club.summary}>{club.summary || '아직 한 줄 소개가 없습니다.'}</p>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="module">
			{data.selectedCategory ? '이 분야에 등록된 동아리가 없습니다.' : '등록된 동아리가 없습니다.'}
		</p>
	{/if}
</section>

<style lang="scss">
	.status-badge {
		flex: none;
		background: color-mix(in srgb, var(--secondary) 10%, var(--white));
		color: var(--secondary);
	}

	a p {
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
		-webkit-box-orient: vertical;
		font-size: 0.8rem;
		word-break: keep-all;
		overflow-wrap: anywhere;
	}

	a p.empty {
		color: var(--gray-text);
	}
</style>
