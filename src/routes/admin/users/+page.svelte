<script lang="ts">
	import UserBlockForms from '../_components/UserBlockForms.svelte';
	import UserRoleForm from '../_components/UserRoleForm.svelte';

	import PageHeader from '$components/PageHeader.svelte';
	let { data } = $props();
</script>

<section class="page">
	<PageHeader title="사용자 관리" description="사용자 역할과 이용 제한을 관리합니다." />
	<section class="module">
		<UserRoleForm users={data.userAdminOptions} /><UserBlockForms users={data.userAdminOptions} />
	</section>
</section>
