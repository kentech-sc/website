<script lang="ts">
	import Trash from '@lucide/svelte/icons/trash-2';

	import type { ActionFormPolicy } from '$lib/types/general.type.js';

	import InlineActionForm from '$components/InlineActionForm.svelte';
	import { DELETE_CONFIRM_MESSAGE } from '$lib/shared/view.js';

	let {
		actionName,
		hiddenFields,
		label = '삭제',
		policy = 'inline',
		compact = false
	}: {
		actionName: string;
		hiddenFields: Array<{ name: string; value: string | number }>;
		label?: string;
		policy?: ActionFormPolicy;
		compact?: boolean;
	} = $props();
</script>

<InlineActionForm
	{actionName}
	{hiddenFields}
	{policy}
	buttonLabel={label}
	buttonClass={`ui-button is-icon is-danger${compact ? ' is-compact' : ''}`}
	confirmMessage={DELETE_CONFIRM_MESSAGE}
>
	<Trash size={compact ? '0.8rem' : '1rem'} />
</InlineActionForm>
