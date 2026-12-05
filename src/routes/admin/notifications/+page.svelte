<script lang="ts">
	import PushBroadcastForm from '../_components/PushBroadcastForm.svelte';

	import PageHeader from '$components/PageHeader.svelte';
</script>

<section class="page">
	<PageHeader title="전체 알림" description="푸시 알림을 전송하고 테스트합니다." />
	<section class="module"><PushBroadcastForm /></section>
</section>
