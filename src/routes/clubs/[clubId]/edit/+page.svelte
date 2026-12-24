<script lang="ts">
	import ClubForm from '../../_components/ClubForm.svelte';
	import ClubHeader from '../../_components/ClubHeader.svelte';

	let { data } = $props();
</script>

<section class="page">
	<ClubHeader />
	{#key data.club.id}
		<ClubForm club={data.club} fileMetas={data.files} />
	{/key}
</section>
