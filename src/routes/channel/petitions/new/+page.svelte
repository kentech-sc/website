<script lang="ts">
	import SubmissionForm from '../../_components/SubmissionForm.svelte';
	import SubmissionHeader from '../../_components/SubmissionHeader.svelte';
	import PetitionGuide from '../_components/PetitionGuide.svelte';

	const { data } = $props();

	const user = $derived(data.user);
</script>

<section class="page">
	<SubmissionHeader mode="petition" pageType="new" />
	<PetitionGuide audience="author" />
	<SubmissionForm {user} mode="petition" />
</section>
