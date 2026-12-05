<script lang="ts">
	import BannerManager from '../_components/BannerManager.svelte';

	import PageHeader from '$components/PageHeader.svelte';
	let { data } = $props();
</script>

<section class="page">
	<PageHeader title="배너 관리" description="메인 화면에 표시할 배너를 관리합니다." />
	<section class="module"><BannerManager banners={data.banners} /></section>
</section>
