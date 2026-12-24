<script lang="ts">
	import '$style/nmu.scss';

	import Clock from '@lucide/svelte/icons/clock';
	import Eye from '@lucide/svelte/icons/eye';
	import Heart from '@lucide/svelte/icons/heart';
	import Message from '@lucide/svelte/icons/message-circle';
	import Pencil from '@lucide/svelte/icons/pencil';
	import DOMPurify from 'isomorphic-dompurify';

	import type { Post, PostPermissions } from '$lib/types/post.type.js';

	import ArticleHeader from '$components/ArticleHeader.svelte';
	import DeleteButton from '$components/DeleteButton.svelte';
	import InlineActionForm from '$components/InlineActionForm.svelte';
	import { boardEditPath, boardListPath } from '$lib/shared/paths.js';
	import { formatDate } from '$lib/shared/utils.js';

	let { post, permissions }: { post: Post; permissions: PostPermissions } = $props();

	const listHref = $derived(boardListPath(post.boardId));
	const editHref = $derived(boardEditPath(post.boardId, post.id.toString()));
</script>

{#snippet LikeButton()}
	{#if permissions.canLike || permissions.canUnlike}
		<InlineActionForm
			actionName={post.isLiked ? 'unlikePost' : 'likePost'}
			buttonClass="ui-button"
			hiddenFields={[{ name: 'post-id', value: post.id }]}
			policy={{ kind: 'detail', notFoundRedirectTo: listHref }}
		>
			<Heart size="1rem" color="red" fill={post.isLiked ? 'red' : 'transparent'} />
			<span>{post.likeCount}</span>
		</InlineActionForm>
	{:else}
		<div class="ui-button">
			<Heart size="1rem" color="red" fill="transparent" />
			<span>{post.likeCount}</span>
		</div>
	{/if}
{/snippet}

{#snippet actions()}
	{#if permissions.canEdit}
		<a class="ui-button is-icon is-primary" aria-label="수정" href={editHref}
			><Pencil size="1rem" /></a
		>
	{/if}
	{#if permissions.canDelete}
		<DeleteButton
			actionName="deletePost"
			hiddenFields={[{ name: 'post-id', value: post.id }]}
			policy={{ kind: 'detail', notFoundRedirectTo: listHref }}
		/>
	{/if}
{/snippet}

<article class="module">
	<ArticleHeader {actions}>
		{#snippet title()}{post.title}{/snippet}
		{#snippet metadata()}
			<span>{post.displayName}</span>
			<span
				><Clock size="0.8rem" />{post.lastEditedAt
					? `${formatDate(post.lastEditedAt)} 수정`
					: formatDate(post.createdAt)}</span
			>
			<span><Eye size="0.8rem" />{post.viewCount}</span>
			<span><Message size="0.8rem" />{post.commentCount}</span>
			<span><Heart size="0.8rem" />{post.likeCount}</span>
		{/snippet}
	</ArticleHeader>
	<!-- eslint-disable svelte/no-at-html-tags -->
	<pre class="nmu">{@html DOMPurify.sanitize(post.content)}</pre>
	<footer>{@render LikeButton()}</footer>
</article>

<style lang="scss">
	article {
		pre {
			line-height: 1.5;
		}
	}

	footer {
		display: flex;
		margin: 0.6rem 0 0.2rem;
	}
</style>
