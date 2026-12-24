<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	import type { PageData } from '../clubs/$types.js';

	import { resolve } from '$app/paths';
	import ActionForm from '$components/ActionForm.svelte';
	import FormField from '$components/FormField.svelte';
	import InlineActionForm from '$components/InlineActionForm.svelte';
	import { CLUB_CATEGORY_LABELS, MAX_CLUB_SUMMARY_LENGTH } from '$lib/shared/club.js';

	let { data }: { data: PageData } = $props();

	// 등록할 때마다 바뀌어, 다음 동아리를 바로 적을 수 있게 입력칸을 비운다.
	let createdCount = $state(0);
</script>

{#snippet categoryOptions()}
	{#each Object.entries(CLUB_CATEGORY_LABELS) as [value, label] (value)}
		<option {value}>{label}</option>
	{/each}
{/snippet}

<details class="module">
	<summary>
		<strong>동아리 등록</strong>
		<span class="disclosure-icon"><ChevronDown size="1rem" /></span>
	</summary>
	<div class="panel">
		{#key createdCount}
			<ActionForm
				actionName="createClub"
				policy="reload"
				afterSuccess={() => {
					createdCount += 1;
				}}
			>
				<div class="fields">
					<div class="field-row">
						<FormField inputId="club-name" label="동아리 이름">
							<input id="club-name" name="name" maxlength="80" required />
						</FormField>
						<FormField inputId="club-category" label="분야">
							<select id="club-category" name="category" required>
								<option value="">선택해 주세요</option>
								{@render categoryOptions()}
							</select>
						</FormField>
					</div>
					<FormField inputId="club-summary" label="한 줄 소개 (선택)">
						<input
							id="club-summary"
							name="summary"
							maxlength={MAX_CLUB_SUMMARY_LENGTH}
							placeholder="목록에 보이는 소개입니다. 나중에 쓸 수 있습니다."
						/>
					</FormField>
					<FormField inputId="club-leader" label="동아리장 이메일 (선택)">
						<input
							id="club-leader"
							type="email"
							name="leaderEmail"
							maxlength="254"
							placeholder="이 사이트에 가입한 학교 이메일"
						/>
					</FormField>
					<button class="ui-button is-primary" type="submit">등록</button>
				</div>
			</ActionForm>
		{/key}
	</div>
</details>

<section class="module is-flush">
	<h2>동아리 {data.clubs.length}개</h2>
	{#each data.clubs as club (club.id)}
		<details class="club">
			<summary>
				<span class="club-title">
					<strong>{club.name}</strong>
					<small>
						{CLUB_CATEGORY_LABELS[club.category]} · 동아리장 {club.leaderName ?? '없음'}
					</small>
				</span>
				{#if !club.active}<span class="status-badge">비공개</span>{/if}
				<span class="disclosure-icon"><ChevronDown size="1rem" /></span>
			</summary>
			<div class="panel">
				<ActionForm actionName="updateClub" policy="reload">
					<input type="hidden" name="clubId" value={club.id} />
					<div class="fields">
						<FormField inputId={'name-' + club.id} label="동아리 이름">
							<input id={'name-' + club.id} name="name" value={club.name} maxlength="80" required />
						</FormField>
						<FormField inputId={'summary-' + club.id} label="한 줄 소개">
							<input
								id={'summary-' + club.id}
								name="summary"
								value={club.summary}
								maxlength={MAX_CLUB_SUMMARY_LENGTH}
								placeholder="동아리 목록에 이름과 함께 보입니다."
							/>
						</FormField>
						<div class="field-row">
							<FormField inputId={'category-' + club.id} label="분야">
								<select id={'category-' + club.id} name="category" value={club.category}>
									{@render categoryOptions()}
								</select>
							</FormField>
							<FormField inputId={'active-' + club.id} label="공개 상태">
								<select id={'active-' + club.id} name="active" value={String(club.active)}>
									<option value="true">공개</option>
									<option value="false">비공개</option>
								</select>
							</FormField>
						</div>
						<div class="buttons">
							{#if club.active}
								<a
									class="ui-button is-secondary"
									href={resolve('/clubs/[clubId]/edit', { clubId: club.id })}>본문·첨부 수정</a
								>
							{/if}
							<button class="ui-button is-primary" type="submit">저장</button>
						</div>
					</div>
				</ActionForm>

				<div class="leader">
					<p>
						<strong>동아리장</strong>
						{club.leaderName ? `${club.leaderName} (${club.leaderEmail})` : '지정되지 않음'}
					</p>
					{#key club.leaderEmail}
						<ActionForm actionName="setClubLeader" policy="reload">
							<input type="hidden" name="clubId" value={club.id} />
							<div class="inline-field">
								<FormField inputId={'leader-' + club.id} label="새 동아리장 이메일">
									<input
										id={'leader-' + club.id}
										type="email"
										name="email"
										maxlength="254"
										placeholder="이 사이트에 가입한 학교 이메일"
										required
									/>
								</FormField>
								<button class="ui-button is-secondary" type="submit">지정</button>
							</div>
						</ActionForm>
					{/key}
					{#if club.leaderName}
						<div class="revoke">
							<InlineActionForm
								actionName="setClubLeader"
								policy="reload"
								hiddenFields={[{ name: 'clubId', value: club.id }]}
								buttonClass="ui-button is-danger-outline is-compact"
								confirmMessage={`${club.name}의 동아리장을 해제하시겠습니까?`}
							>
								동아리장 해제
							</InlineActionForm>
						</div>
					{/if}
				</div>
			</div>
		</details>
	{:else}
		<p class="empty">등록된 동아리가 없습니다.</p>
	{/each}
</section>

{#if data.canAssignAssociation}
	<details class="module">
		<summary>
			<span class="club-title">
				<strong>동아리연합회 계정</strong>
				<small>
					{data.associationManager
						? `${data.associationManager.nickname} (${data.associationManager.email})`
						: '지정되지 않음'}
				</small>
			</span>
			<span class="disclosure-icon"><ChevronDown size="1rem" /></span>
		</summary>
		<div class="panel">
			<ActionForm actionName="setAssociationManager" policy="reload">
				<div class="inline-field">
					<FormField inputId="association-email" label="동아리연합회 계정 이메일">
						<input
							id="association-email"
							type="email"
							name="email"
							placeholder="이 사이트에 가입한 학교 이메일"
							required
						/>
					</FormField>
					<button class="ui-button is-primary" type="submit">권한 부여</button>
				</div>
			</ActionForm>
			{#if data.associationManager}
				<div class="revoke">
					<InlineActionForm
						actionName="setAssociationManager"
						policy="reload"
						buttonClass="ui-button is-danger-outline is-compact"
						confirmMessage="동아리연합회 계정의 관리 권한을 회수하시겠습니까?"
					>
						권한 회수
					</InlineActionForm>
				</div>
			{/if}
		</div>
	</details>
{/if}

<style lang="scss">
	h2 {
		padding: 0.8rem 1.1rem;
		font-weight: 600;
		font-size: 0.9rem;
	}

	summary {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		cursor: pointer;
		list-style: none;

		&::-webkit-details-marker {
			display: none;
		}
	}

	summary > :first-child {
		flex: 1;
		min-width: 0;
	}

	summary strong {
		font-weight: 600;
		font-size: 0.9rem;
		overflow-wrap: anywhere;
	}

	.club {
		border-top: var(--divider-border-width) solid var(--gray-border);
	}

	.club > summary {
		padding: 0.6rem 1.1rem;

		&:hover {
			background: var(--gray-bg);
		}
	}

	.club > .panel {
		padding: 0.4rem 1.1rem 1.1rem;
	}

	.club-title {
		display: flex;
		flex-direction: column;
	}

	small {
		color: var(--gray-text);
		font-size: 0.7rem;
		overflow-wrap: anywhere;
	}

	.status-badge {
		flex: none;
		background: var(--gray-bg);
		color: var(--gray-text);
	}

	.panel,
	.fields,
	.leader {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.module > .panel {
		padding-top: 0.6rem;
	}

	.fields > button,
	.buttons {
		align-self: flex-end;
	}

	.buttons,
	.field-row {
		display: flex;
		gap: 0.6rem;
	}

	.field-row > :global(*) {
		flex: 1 1 0;
	}

	.inline-field {
		display: flex;
		align-items: flex-end;
		gap: 0.6rem;

		> button {
			flex: none;
		}
	}

	.leader {
		border-top: var(--divider-border-width) solid var(--gray-border);
		padding-top: 0.6rem;
		font-size: 0.8rem;
	}

	.leader strong {
		font-weight: 600;
	}

	.revoke :global(fieldset) {
		align-items: flex-end;
	}

	.empty {
		border-top: var(--divider-border-width) solid var(--gray-border);
		padding: 0.8rem 1.1rem;
	}
</style>
