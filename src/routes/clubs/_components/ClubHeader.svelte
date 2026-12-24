<script lang="ts">
	import List from '@lucide/svelte/icons/text';

	import { resolve } from '$app/paths';
	import PageHeader from '$components/PageHeader.svelte';
	import { CLUB_PAGE_DESCRIPTION, CLUB_PAGE_TITLE } from '$lib/shared/club.js';
</script>

<PageHeader title={CLUB_PAGE_TITLE} description={CLUB_PAGE_DESCRIPTION}>
	<a href={resolve('/clubs')} class="ui-button is-primary">
		<List size="0.8rem" />
		<span>목록</span>
	</a>
</PageHeader>
