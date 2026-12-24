import type { ClubLogSnapshot } from './club.type.js';
import type { CommentEntity } from './comment.type.js';
import type { EventBlockEntity, EventPlayEntity, EventTicketEntity } from './event.type.js';
import type { FileId } from './file-meta.type.js';
import type { PostEntity } from './post.type.js';
import type { ReviewEntity } from './review.type.js';
import type { SubmissionEntity } from './submission.type.js';
import type { UserId } from './user.type.js';

type ActivityTarget =
	| 'post'
	| 'club'
	| 'comment'
	| 'review'
	| 'petition'
	| 'petition-response'
	| 'submission'
	| 'submission-response'
	| 'event-ticket'
	| 'event-play'
	| 'event-block';
type ActivityCause = 'direct' | 'post-delete-cascade';

interface PostLogSnapshot extends PostEntity {
	fileIds: FileId[];
}

interface SubmissionLogSnapshot extends SubmissionEntity {
	fileIds: FileId[];
}

type SubmissionResponseSnapshot = Pick<
	SubmissionEntity,
	'responderId' | 'response' | 'answeredAt' | 'status'
>;

interface ActivityLogCommon<TTarget extends ActivityTarget> {
	actorId: UserId;
	targetType: TTarget;
	targetId: string;
	cause: ActivityCause;
}

type CreateActivityLog<TTarget extends ActivityTarget, TSnapshot> = ActivityLogCommon<TTarget> & {
	action: 'create';
	beforeSnapshot: null;
	afterSnapshot: TSnapshot;
};

type EditActivityLog<TTarget extends ActivityTarget, TSnapshot> = ActivityLogCommon<TTarget> & {
	action: 'edit';
	beforeSnapshot: TSnapshot;
	afterSnapshot: TSnapshot;
};

type DeleteActivityLog<TTarget extends ActivityTarget, TSnapshot> = ActivityLogCommon<TTarget> & {
	action: 'delete';
	beforeSnapshot: TSnapshot;
	afterSnapshot: null;
};

export type ActivityLogCreate =
	| CreateActivityLog<'post', PostLogSnapshot>
	| EditActivityLog<'post', PostLogSnapshot>
	| DeleteActivityLog<'post', PostLogSnapshot>
	| CreateActivityLog<'club', ClubLogSnapshot>
	| EditActivityLog<'club', ClubLogSnapshot>
	| CreateActivityLog<'comment', CommentEntity>
	| EditActivityLog<'comment', CommentEntity>
	| DeleteActivityLog<'comment', CommentEntity>
	| CreateActivityLog<'review', ReviewEntity>
	| EditActivityLog<'review', ReviewEntity>
	| DeleteActivityLog<'review', ReviewEntity>
	| CreateActivityLog<'petition', SubmissionLogSnapshot>
	| EditActivityLog<'petition', SubmissionLogSnapshot>
	| DeleteActivityLog<'petition', SubmissionLogSnapshot>
	| CreateActivityLog<'petition-response', SubmissionResponseSnapshot>
	| EditActivityLog<'petition-response', SubmissionResponseSnapshot>
	| DeleteActivityLog<'petition-response', SubmissionResponseSnapshot>
	| CreateActivityLog<'submission', SubmissionLogSnapshot>
	| EditActivityLog<'submission', SubmissionLogSnapshot>
	| DeleteActivityLog<'submission', SubmissionLogSnapshot>
	| CreateActivityLog<'submission-response', SubmissionResponseSnapshot>
	| EditActivityLog<'submission-response', SubmissionResponseSnapshot>
	| DeleteActivityLog<'submission-response', SubmissionResponseSnapshot>
	| EditActivityLog<'event-ticket', EventTicketEntity>
	| EditActivityLog<'event-play', EventPlayEntity>
	| CreateActivityLog<'event-block', EventBlockEntity>;

export type ActivityLogEntity = ActivityLogCreate & {
	id: number;
	createdAt: string;
};
