<script lang="ts">
	import CommentForm from './CommentForm.svelte';
	import CommentList from './CommentList.svelte';

	import type { Comment, CommentPermissionMap } from '$lib/types/comment.type.js';
	import type { User } from '$lib/types/user.type.js';

	let {
		comments,
		user,
		commentPermissions,
		canCreateComment
	}: {
		comments: Comment[];
		user: User;
		commentPermissions: CommentPermissionMap;
		canCreateComment: boolean;
	} = $props();
</script>

{#if canCreateComment}
	<CommentForm {user} />
{/if}
<CommentList {comments} {commentPermissions} />
