<script lang="ts">
	import Pencil from '@lucide/svelte/icons/pencil';
	import X from '@lucide/svelte/icons/x';
	import { untrack } from 'svelte';

	import type { ClubEntity } from '$lib/types/club.type.js';
	import type { FileId, FileMeta } from '$lib/types/file-meta.type.js';

	import { resolve } from '$app/paths';
	import ActionForm from '$components/ActionForm.svelte';
	import Editor from '$components/Editor.svelte';
	import FileList from '$components/FileList.svelte';
	import FormField from '$components/FormField.svelte';
	import { CLUB_CATEGORY_LABELS, MAX_CLUB_SUMMARY_LENGTH } from '$lib/shared/club.js';
	import { MAX_FILE_SIZE_LABEL } from '$lib/shared/file-policy.js';

	let {
		club,
		fileMetas
	}: {
		club: Pick<ClubEntity, 'id' | 'name' | 'category' | 'summary' | 'content'>;
		fileMetas: FileMeta[];
	} = $props();

	const isImage = (fileMeta: FileMeta) => fileMeta.mime.startsWith('image/');

	let loading = $state(false);
	let editorHtml = $state(untrack(() => club.content));
	let attachments = $state(untrack(() => fileMetas.filter((fileMeta) => !isImage(fileMeta))));
	let imageIds = $state<FileId[]>(
		untrack(() => fileMetas.filter(isImage).map((fileMeta) => fileMeta.id))
	);

	let summary = $state(untrack(() => club.summary));

	const fileIds = $derived([...attachments.map((fileMeta) => fileMeta.id), ...imageIds]);
</script>

<section class="content-form" data-loading={loading ? 'true' : 'false'}>
	<ActionForm actionName="editClub" formName="editClub" bind:loading>
		<div class="content-form">
			<div class="module">
				<h2>{club.name}</h2>
				<FormField inputId="category" label="분야">
					<select id="category" name="category" value={club.category}>
						{#each Object.entries(CLUB_CATEGORY_LABELS) as [value, label] (value)}
							<option {value}>{label}</option>
						{/each}
					</select>
				</FormField>
				<FormField
					inputId="summary"
					label={`한 줄 소개 (${summary.length}/${MAX_CLUB_SUMMARY_LENGTH}자)`}
				>
					<input
						id="summary"
						type="text"
						name="summary"
						bind:value={summary}
						maxlength={MAX_CLUB_SUMMARY_LENGTH}
						placeholder="동아리 목록에 이름과 함께 보입니다."
					/>
				</FormField>
			</div>

			<input type="hidden" name="content" value={editorHtml} />
			{#each fileIds as fileId (fileId)}
				<input type="hidden" name="fileIds" value={fileId} />
			{/each}
			<Editor
				initialHtml={club.content}
				bind:attachments
				onChangeHtml={(html: string) => (editorHtml = html)}
				onChangeImageIds={(ids: FileId[]) => (imageIds = ids)}
				disabled={loading}
			/>
		</div>
	</ActionForm>

	<FileList bind:fileMetas={attachments} isEditing={true} disabled={loading} />

	<p>
		업로드는 {MAX_FILE_SIZE_LABEL} 이하의 파일만 가능합니다.<br />
		지원 확장자는 PNG, JPG(JPEG), WEBP, PDF, DOCX, XLSX 등 입니다.
	</p>

	<footer>
		<a class="ui-button is-secondary" href={resolve('/clubs/[clubId]', { clubId: club.id })}>
			<X size="0.8rem" />
			취소
		</a>
		<button type="submit" class="ui-button is-primary" form="editClub" disabled={loading}>
			<Pencil size="0.8rem" />
			수정
		</button>
	</footer>
</section>
