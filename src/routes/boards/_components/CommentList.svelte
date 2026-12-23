<script lang="ts">
	import type { Comment, CommentPermissionMap } from '$lib/types/comment.type.js';

	import DeleteButton from '$components/DeleteButton.svelte';
	import { formatDate } from '$lib/shared/utils.js';

	let {
		comments,
		commentPermissions
	}: { comments: Comment[]; commentPermissions: CommentPermissionMap } = $props();
</script>

{#each comments as comment (comment.id)}
	<article class="module">
		<header>
			<strong class:is-author={comment.isPostAuthor}>{comment.displayName}</strong>
			<div>
				<time datetime={comment.createdAt}>{formatDate(comment.createdAt)}</time>
				{#if commentPermissions[comment.id]?.canDelete}
					<DeleteButton
						actionName="deleteComment"
						hiddenFields={[{ name: 'comment-id', value: comment.id }]}
						policy="reload"
						compact
					/>
				{/if}
			</div>
		</header>
		<p>{comment.content}</p>
	</article>
{/each}

<style lang="scss">
	article {
		padding: 0.8rem 1rem;
	}
	header,
	header > div {
		display: flex;
		align-items: center;
		gap: 0.2rem;
	}
	header {
		justify-content: space-between;
		margin-bottom: 0.4rem;
		border-bottom: 0.1rem solid var(--gray-border);
	}
	strong {
		font-weight: 600;
	}
	strong.is-author {
		color: var(--secondary);
		font-size: 0.9rem;
	}
	p {
		font-size: 0.9rem;
	}
	time {
		color: var(--gray);
		font-size: 0.7rem;
	}
</style>
