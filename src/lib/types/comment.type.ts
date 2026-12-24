import type { PostId } from './post.type.js';
import type { UserId, AuthorNameMode } from './user.type.js';

export type CommentId = string;

export interface CommentCreate {
	postId: PostId;
	content: string;
	userId: UserId;
	authorNameMode: AuthorNameMode;
}

export interface CommentEntity extends CommentCreate {
	id: CommentId;
	createdAt: string;
}

/** 화면에 보내는 형태. 작성자 ID 대신 글쓴이의 댓글인지만 담는다. */
export type Comment = Omit<CommentEntity, 'userId'> & {
	displayName: string | null;
	isPostAuthor: boolean;
};

export interface CommentPermissions {
	canDelete: boolean;
}

export type CommentPermissionMap = Record<string, CommentPermissions>;
