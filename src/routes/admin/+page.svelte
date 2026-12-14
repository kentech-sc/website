<script lang="ts">
	import PageHeader from '$components/PageHeader.svelte';
	import { getAdminNavigation } from '$lib/shared/navigation.js';
	let { data } = $props();
	const links = $derived(getAdminNavigation(data.permissions));
</script>

<section class="page">
	<PageHeader title="관리" description="관리할 항목을 선택하세요." />
	<section class="module">
		{#each links as link (link.href)}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href comes from resolved admin navigation -->
			<a id={link.href.split('/').at(-1)} class="content-list-item" href={link.href}
				><strong>{link.label}</strong></a
			>
		{/each}
	</section>
</section>
