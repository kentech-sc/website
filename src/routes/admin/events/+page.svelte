<script lang="ts">
	import EventBlockForm from './_components/EventBlockForm.svelte';
	import TicketVoidForm from './_components/TicketVoidForm.svelte';
	import WinnerTable from './_components/WinnerTable.svelte';

	import { resolve } from '$app/paths';
	import FormField from '$components/FormField.svelte';
	import PageHeader from '$components/PageHeader.svelte';
	import PanelHeader from '$components/PanelHeader.svelte';
	import { formatKst } from '$lib/shared/format-kst.js';

	let { data } = $props();

	const PHASE_LABELS = { before: '시작 전', open: '진행 중', closed: '종료' } as const;
</script>

<svelte:head>
	<title>이벤트 관리</title>
</svelte:head>

<section class="page">
	<PageHeader title="이벤트 관리" description="강의평가 이벤트의 당첨자와 응모권을 관리합니다.">
		<a href={resolve('/admin')} class="ui-button is-secondary is-compact">관리로 돌아가기</a>
	</PageHeader>

	<section class="module">
		<PanelHeader title="현황">
			<span class="status-badge">{PHASE_LABELS[data.event.phase]}</span>
		</PanelHeader>
		<dl class="stats">
			<div>
				<dt>기간</dt>
				<dd>{formatKst(data.event.startsAt)} ~ {formatKst(data.event.endsAt)}</dd>
			</div>
			<div>
				<dt>당첨</dt>
				<dd>{data.event.winnerCount}/{data.event.prizeLimit}</dd>
			</div>
			<div>
				<dt>응모권</dt>
				<dd>발급 {data.ticketStats.issued} · 사용 {data.ticketStats.used}</dd>
			</div>
		</dl>
	</section>

	<section class="module">
		<PanelHeader
			title="당첨자"
			description="수령 완료된 당첨은 취소할 수 없습니다. 잘못 체크했다면 체크를 먼저 되돌리세요."
		/>
		<WinnerTable winners={data.winners} />
	</section>

	<section class="module">
		<PanelHeader
			title="응모 제한"
			description="제한하면 그 사용자의 미사용 응모권도 모두 무효가 됩니다."
		/>
		<EventBlockForm users={data.users} />
	</section>

	<section class="module">
		<PanelHeader title="사용자별 응모권" />
		<form method="get" class="user-picker">
			<FormField inputId="ticket-user-id" label="사용자">
				<select name="user" id="ticket-user-id" value={data.selectedUser?.id ?? ''} required>
					<option value="">사용자 선택</option>
					{#each data.users as user (user.id)}
						<option value={user.id}>{user.realName} · {user.email} · @{user.nickname}</option>
					{/each}
				</select>
			</FormField>
			<button type="submit" class="ui-button is-secondary">보기</button>
		</form>

		{#if data.selectedUser}
			{#if data.selectedUser.blockReason !== null}
				<p class="warn">응모 제한됨: {data.selectedUser.blockReason}</p>
			{/if}
			<TicketVoidForm tickets={data.selectedUser.tickets} />
		{/if}
	</section>
</section>

<style lang="scss">
	.stats {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr));
		gap: 0.8rem;

		dt {
			color: var(--gray-text);
			font-size: 0.7rem;
		}

		dd {
			font-weight: 600;
		}
	}
	.user-picker {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 0.6rem;
		margin-bottom: 0.6rem;
	}
</style>
