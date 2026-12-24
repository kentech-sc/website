<script lang="ts">
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import UserRoundX from '@lucide/svelte/icons/user-round-x';

	import ActionForm from '$components/ActionForm.svelte';
	import { REJOIN_WAIT_DAYS, WITHDRAWN_IDENTITY_RETENTION_MONTHS } from '$lib/shared/withdrawal.js';

	let submitBtn: HTMLButtonElement;
	let loading = $state(false);

	function handleSubmit() {
		if (loading) return;

		const confirmed = confirm('정말로 탈퇴하시겠습니까?');
		if (confirmed) {
			submitBtn?.click();
		}
	}

	function handleSuccess() {
		alert('탈퇴가 완료되었습니다.');
	}
</script>

<ActionForm
	actionName="deleteUser"
	formName="deleteUser"
	policy="reload"
	afterSuccess={handleSuccess}
	bind:loading
>
	<div class="settings-form">
		<h4>
			<UserRoundX size="0.8rem" />
			<span>계정 탈퇴</span>
		</h4>
		<div class="error container-col">
			<h5>탈퇴 전 주의사항</h5>
			<ul>
				<li>
					계정 탈퇴는 되돌릴 수 없습니다. {REJOIN_WAIT_DAYS}일 동안 다시 가입할 수 없으며, 이후에는
					새 계정으로 가입됩니다.
				</li>
				<li>
					부정 이용 방지를 위해 구글 계정 식별번호와 이메일은 {WITHDRAWN_IDENTITY_RETENTION_MONTHS}개월간
					보관한 뒤 파기합니다.
				</li>
				<li>
					게시글과 댓글은 "탈퇴한 사용자"로 표시되며, 다시 가입해도 새 계정과 연결되지 않습니다.
				</li>
				<li>중요한 첨부파일은 탈퇴 전에 직접 삭제해 주세요.</li>
			</ul>
		</div>

		<button type="button" class="ui-button is-danger" onclick={handleSubmit} disabled={loading}>
			<Trash2 size="0.8rem" />
			<span>탈퇴하기</span>
		</button>
	</div>
	<button hidden type="submit" bind:this={submitBtn} disabled={loading}>submit</button>
</ActionForm>

<style lang="scss">
	h4 {
		color: var(--error);
	}

	.error {
		align-items: flex-start;
		margin-top: 0.4rem;

		h5 {
			margin: 0.4rem 0;
			width: stretch;
			font-weight: 600;
			font-size: 0.9rem;
			text-align: center;
		}

		ul {
			margin-bottom: 0.4rem;
			margin-left: 1rem;
			font-size: 0.7rem;
		}

		li + li {
			margin-top: 0.4rem;
		}
	}
</style>
