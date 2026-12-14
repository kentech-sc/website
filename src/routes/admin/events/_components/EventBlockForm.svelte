<script lang="ts">
	import UserX from '@lucide/svelte/icons/user-x';

	import type { UserAdminOption } from '$lib/types/user.type.js';

	import ActionForm from '$components/ActionForm.svelte';
	import FormField from '$components/FormField.svelte';

	let { users }: { users: UserAdminOption[] } = $props();
</script>

<ActionForm actionName="block" formName="eventBlock" policy="reload">
	<div class="block-form">
		<FormField inputId="event-block-user-id" label="제한할 사용자">
			<select name="user-id" id="event-block-user-id" required>
				<option value="">사용자 선택</option>
				{#each users as user (user.id)}
					<option value={user.id}>{user.realName} · {user.email} · @{user.nickname}</option>
				{/each}
			</select>
		</FormField>

		<FormField inputId="event-block-reason" label="제한 사유">
			<input type="text" name="reason" id="event-block-reason" required />
		</FormField>

		<button type="submit" class="ui-button is-danger">
			<UserX size="0.8rem" />
			<span>응모 제한</span>
		</button>
	</div>
</ActionForm>

<style lang="scss">
	.block-form {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.6rem;
	}
</style>
