<script lang="ts">
	import ClubManager from '../_components/ClubManager.svelte';

	import { resolve } from '$app/paths';
	import PageHeader from '$components/PageHeader.svelte';

	let { data } = $props();
</script>

<section class="page">
	<PageHeader title="동아리 관리" description="동아리와 동아리장을 관리합니다.">
		<a href={resolve('/clubs')} class="ui-button is-primary"><span>동아리 소개</span></a>
	</PageHeader>
	<ClubManager {data} />
</section>
