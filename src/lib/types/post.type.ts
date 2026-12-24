import type { BoardId } from './board.type.js';
import type { UserId, AuthorNameMode } from './user.type.js';

export type PostId = string;

export interface PostCreate {
	boardId: BoardId;
	title: string;
	content: string;
	userId: UserId;
	authorNameMode: AuthorNameMode;
}

export interface PostEntity extends PostCreate {
	id: PostId;
	createdAt: string;

	viewCount: number;
	commentCount: number;
	likedBy: UserId[];
}

export type PostPreview = Pick<PostEntity, 'id' | 'boardId' | 'title' | 'createdAt'>;

/** 화면에 보내는 형태. 작성자와 좋아요한 사람의 ID 대신 인원과 본인 여부만 담는다. */
export type Post = Omit<PostEntity, 'userId' | 'likedBy'> & {
	displayName: string | null;
	isAuthor: boolean;
	likeCount: number;
	isLiked: boolean;
	/** 한 글을 계속 고쳐 쓰는 게시판(회칙·세칙)의 글을 마지막으로 고친 때 */
	lastEditedAt: string | null;
};

export interface PostPermissions {
	canEdit: boolean;
	canDelete: boolean;
	canLike: boolean;
	canUnlike: boolean;
}

export type PostUpdate = Partial<
	Pick<PostEntity, 'title' | 'content' | 'viewCount' | 'commentCount' | 'authorNameMode'>
>;
