<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	import type { ActionResult } from '@sveltejs/kit';

	import ActionForm from '$components/ActionForm.svelte';
	import FormField from '$components/FormField.svelte';
	import InlineActionForm from '$components/InlineActionForm.svelte';

	let { canHandOver }: { canHandOver: boolean } = $props();

	let lookupResult = $state<ActionResult | null>(null);
	let handedOverTo = $state('');

	const nextLeader = $derived(
		lookupResult?.type === 'success'
			? (lookupResult.data?.nextLeader as { realName: string; email: string })
			: null
	);
</script>

{#if handedOverTo}
	<p class="module" role="status">{handedOverTo} 님에게 동아리장을 넘겼습니다.</p>
{:else if canHandOver}
	<details class="module">
		<summary>
			동아리장 넘기기
			<span class="disclosure-icon"><ChevronDown size="1rem" /></span>
		</summary>
		<div class="panel">
			<ActionForm actionName="findNextLeader" bind:formResult={lookupResult}>
				<div class="inline-field">
					<FormField inputId="next-leader-email" label="다음 동아리장 이메일">
						<input
							id="next-leader-email"
							type="email"
							name="email"
							maxlength="254"
							placeholder="이 사이트에 가입한 학교 이메일"
							required
						/>
					</FormField>
					<button class="ui-button is-secondary" type="submit">이름 확인</button>
				</div>
			</ActionForm>
			{#if nextLeader}
				<p>
					<strong>{nextLeader.realName}</strong> ({nextLeader.email}) 님에게 넘기면 바로 적용되며,
					더 이상 이 소개를 수정할 수 없습니다.
				</p>
				<InlineActionForm
					actionName="handOverClub"
					policy="reload"
					hiddenFields={[{ name: 'email', value: nextLeader.email }]}
					buttonClass="ui-button is-primary"
					confirmMessage={`${nextLeader.realName} 님에게 동아리장을 넘기시겠습니까?`}
					afterSuccess={() => {
						handedOverTo = nextLeader.realName;
					}}
				>
					동아리장 넘기기
				</InlineActionForm>
			{/if}
		</div>
	</details>
{/if}

<style lang="scss">
	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		cursor: pointer;
		font-weight: 600;
		font-size: 0.9rem;
		list-style: none;

		&::-webkit-details-marker {
			display: none;
		}
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		margin-top: 0.7rem;
	}

	.panel p {
		font-size: 0.8rem;
	}

	.inline-field {
		display: flex;
		align-items: flex-end;
		gap: 0.6rem;

		> button {
			flex: none;
		}
	}
</style>
