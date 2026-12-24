import type { ActivityLogCreate } from '$lib/types/activity-log.type.js';
import type { BoardId } from '$lib/types/board.type.js';
import type {
	Comment,
	CommentCreate,
	CommentEntity,
	CommentId,
	CommentPermissionMap
} from '$lib/types/comment.type.js';
import type { FileId, FileMeta } from '$lib/types/file-meta.type.js';
import type { FilePresence, Page } from '$lib/types/general.type.js';
import type {
	Post,
	PostCreate,
	PostEntity,
	PostId,
	PostPermissions
} from '$lib/types/post.type.js';
import type { AuthorNameMode, User } from '$lib/types/user.type.js';

import * as PostRule from '$lib/rules/post.rule.js';
import { transaction } from '$lib/server/db.js';
import { AppError } from '$lib/server/errors.js';
import * as ActivityLogService from '$lib/services/activity-log.service.js';
import * as CommentService from '$lib/services/comment.service.js';
import * as FileMetaService from '$lib/services/file-meta.service.js';
import * as PointService from '$lib/services/point.service.js';
import * as PostService from '$lib/services/post.service.js';
import * as ThrottleService from '$lib/services/throttle.service.js';
import * as UserService from '$lib/services/user.service.js';
import { BOARD_DEFINITIONS } from '$lib/shared/board.js';
import { hasCapability, isOwner } from '$lib/shared/permission.js';
import { APP_ERROR } from '$lib/shared/rule.js';

async function getPostLogSnapshot(post: PostEntity) {
	const files = await FileMetaService.getFileMetasByArticleId(post.id);
	return {
		...post,
		fileIds: files.map((file) => file.id)
	};
}

function toPostView(
	{ userId, likedBy, ...post }: PostEntity & { displayName: string | null },
	viewer: User,
	lastEditedAt: string | null = null
): Post {
	return {
		...post,
		isAuthor: isOwner(viewer, userId),
		likeCount: likedBy.length,
		isLiked: likedBy.includes(viewer.id),
		lastEditedAt
	};
}

function toCommentView(
	{ userId, ...comment }: CommentEntity & { displayName: string | null },
	post: PostEntity
): Comment {
	return {
		...comment,
		// 표시 방식이 다르면 익명으로 쓴 쪽이 누구인지 드러나므로 글쓴이로 표시하지 않는다.
		isPostAuthor: userId === post.userId && comment.authorNameMode === post.authorNameMode
	};
}

export async function getBoardPage(boardId: BoardId, page: number, user: User) {
	const limit = 10;
	const skip = (page - 1) * limit;

	const postResult = await PostService.getPostPageByBoardId(boardId, limit, skip);
	const [userIdToUser, filePresence, lastEditedAtByPostId] = await Promise.all([
		UserService.findUserMapByIds(postResult.items.map((post) => post.userId)),
		FileMetaService.getFilePresenceByArticleIds(postResult.items.map((post) => post.id)),
		BOARD_DEFINITIONS[boardId].keepsEditHistory
			? ActivityLogService.getLastEditedAtByIds(
					'post',
					postResult.items.map((post) => post.id)
				)
			: null
	]);
	const posts = UserService.attachDisplayNames(postResult.items, userIdToUser, {
		noIdxForAnon: true
	});

	const canCreatePost = PostRule.canCreatePost(boardId, user).ok;

	return {
		postPage: {
			...postResult,
			items: posts.map((post) => toPostView(post, user, lastEditedAtByPostId?.get(post.id) ?? null))
		} as Page<Post>,
		filePresence: filePresence as FilePresence,
		canCreatePost
	};
}

export async function getPostDetailByPostId(
	boardId: BoardId,
	postId: PostId,
	user: User,
	options?: { incrementView?: boolean }
): Promise<{
	post: Post;
	comments: Comment[];
	files: FileMeta[];
	postPermissions: PostPermissions;
	commentPermissions: CommentPermissionMap;
	canCreateComment: boolean;
}> {
	const existingPost = await PostService.getPostById(postId);
	if (existingPost.boardId !== boardId) {
		throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 게시글입니다.');
	}
	const postRaw =
		options?.incrementView === true ? await PostService.viewPostById(postId) : existingPost;
	const [commentsNewestFirst, files, lastEditedAtByPostId] = await Promise.all([
		CommentService.getCommentsByPostId(postId),
		FileMetaService.getFileMetasByArticleId(postId),
		BOARD_DEFINITIONS[boardId].keepsEditHistory
			? ActivityLogService.getLastEditedAtByIds('post', [postId])
			: null
	]);
	const commentsRaw = commentsNewestFirst.toReversed();

	// 익명 번호를 글과 댓글이 함께 쓰도록, 먼저 쓴 순서로 한 번에 이름을 붙인다.
	const [filledPost, ...filledComments] = await UserService.fillDisplayNames<
		PostEntity | CommentEntity
	>([postRaw, ...commentsRaw]);

	return {
		post: toPostView(
			filledPost as PostEntity & { displayName: string | null },
			user,
			lastEditedAtByPostId?.get(postId) ?? null
		),
		comments: filledComments.map((comment) =>
			toCommentView(comment as CommentEntity & { displayName: string | null }, postRaw)
		),
		files,
		postPermissions: PostService.getPostPermissions(postRaw, user),
		commentPermissions: Object.fromEntries(
			commentsRaw.map((comment) => [
				comment.id,
				CommentService.getCommentPermissions(comment, user)
			])
		),
		canCreateComment: hasCapability(user, 'comment.write')
	};
}

export async function createPost(
	boardId: BoardId,
	title: string,
	content: string,
	user: User,
	authorNameMode: AuthorNameMode,
	fileIds: FileId[]
): Promise<PostEntity> {
	return await transaction(async () => {
		await ThrottleService.reserve(user.id, 'article');

		const postCreate: PostCreate = {
			boardId,
			title,
			content,
			userId: user.id,
			authorNameMode
		};

		const post = await PostService.createPostByBoardId(postCreate, user);
		await FileMetaService.linkArticleToFiles(fileIds, post.id);

		const postSnapshot = await getPostLogSnapshot(post);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'create',
			targetType: 'post',
			targetId: post.id,
			cause: 'direct',
			beforeSnapshot: null,
			afterSnapshot: postSnapshot
		});
		await PointService.awardPostCreate(user.id, post.id);
		return post;
	});
}

export async function editPost(
	postId: PostId,
	title: string,
	content: string,
	user: User,
	authorNameMode: AuthorNameMode | null,
	fileIds: FileId[]
): Promise<PostEntity> {
	return await transaction(async () => {
		const beforePost = await PostService.getPostById(postId);
		const beforeSnapshot = await getPostLogSnapshot(beforePost);

		const post = await PostService.editPostById(
			postId,
			{
				title,
				content,
				// 운영진이 남의 글을 고쳐도 작성자가 고른 표시 방식은 바꾸지 않는다.
				authorNameMode: isOwner(user, beforePost.userId)
					? (authorNameMode ?? beforePost.authorNameMode)
					: beforePost.authorNameMode
			},
			user
		);
		await FileMetaService.linkArticleToFiles(fileIds, postId);
		const afterSnapshot = await getPostLogSnapshot(post);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'edit',
			targetType: 'post',
			targetId: post.id,
			cause: 'direct',
			beforeSnapshot,
			afterSnapshot
		});
		return post;
	});
}

export async function deletePostById(postId: PostId, user: User) {
	return await transaction(async () => {
		const comments = await CommentService.getCommentsByPostId(postId);
		const beforePost = await PostService.getPostById(postId);
		const postSnapshot = await getPostLogSnapshot(beforePost);
		const deletedPost = await PostService.deletePostById(postId, user);
		await FileMetaService.unlinkArticleFromAllFiles(postId);
		await CommentService.deleteCommentsByPostId(postId);

		const activityLogs: ActivityLogCreate[] = [
			{
				actorId: user.id,
				action: 'delete',
				targetType: 'post',
				targetId: deletedPost.id,
				cause: 'direct',
				beforeSnapshot: postSnapshot,
				afterSnapshot: null
			},
			...comments.map((comment) => ({
				actorId: user.id,
				action: 'delete' as const,
				targetType: 'comment' as const,
				targetId: comment.id,
				cause: 'post-delete-cascade' as const,
				beforeSnapshot: comment,
				afterSnapshot: null
			}))
		];
		await ActivityLogService.createMany(activityLogs);
	});
}

export async function likePost(postId: PostId, user: User) {
	return await transaction(async () => {
		const post = await PostService.likePostById(postId, user);
		await PointService.applyPostLikeDelta(post.userId, postId, user.id, 1);
		return post;
	});
}

export async function unlikePost(postId: PostId, user: User) {
	return await transaction(async () => {
		const post = await PostService.unlikePostById(postId, user);
		await PointService.applyPostLikeDelta(post.userId, postId, user.id, -1);
		return post;
	});
}

export async function createCommentAndUpdatePost(
	postId: PostId,
	content: string,
	user: User,
	authorNameMode: AuthorNameMode
) {
	return await transaction(async () => {
		await ThrottleService.reserve(user.id, 'comment');
		await PostService.incrementCommentCountByPostId(postId, 1);
		const commentCreate: CommentCreate = {
			postId,
			content,
			userId: user.id,
			authorNameMode
		};
		const comment = await CommentService.createCommentByPostId(commentCreate, user);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'create',
			targetType: 'comment',
			targetId: comment.id,
			cause: 'direct',
			beforeSnapshot: null,
			afterSnapshot: comment
		});
		await PointService.awardCommentCreate(user.id, comment.id);
		return comment;
	});
}

export async function deleteCommentAndUpdatePost(commentId: CommentId, user: User) {
	return await transaction(async () => {
		const deletedComment = await CommentService.deleteCommentById(commentId, user);
		await PostService.incrementCommentCountByPostId(deletedComment.postId, -1);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'delete',
			targetType: 'comment',
			targetId: deletedComment.id,
			cause: 'direct',
			beforeSnapshot: deletedComment,
			afterSnapshot: null
		});
	});
}
