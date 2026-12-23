import type { AuthorNameMode, UserId } from './user.type.js';

export const SubmissionKind = {
	Petition: 'petition',
	Feedback: 'feedback'
} as const;

export type SubmissionKind = (typeof SubmissionKind)[keyof typeof SubmissionKind];

export const SubmissionCategory = {
	Executive: 'executive',
	Education: 'education',
	Clubs: 'clubs',
	Audit: 'audit',
	Election: 'election',
	Website: 'website',
	Other: 'other'
} as const;

export type SubmissionCategory = (typeof SubmissionCategory)[keyof typeof SubmissionCategory];

export const SubmissionStatus = {
	Ongoing: 'ongoing',
	Pending: 'pending',
	Reviewing: 'reviewing',
	Answered: 'answered',
	Expired: 'expired'
} as const;

export type SubmissionStatus = (typeof SubmissionStatus)[keyof typeof SubmissionStatus];
export type SubmissionId = string;

export interface SubmissionCreate {
	kind: SubmissionKind;
	category: SubmissionCategory | null;
	authorNameMode: AuthorNameMode;
	title: string;
	content: string;
	authorId: UserId;
}

export interface SubmissionEntity extends SubmissionCreate {
	id: SubmissionId;
	createdAt: string;
	updatedAt: string;
	status: SubmissionStatus;
	viewCount: number;
	supporterIds: UserId[];
	responderId: UserId | null;
	response: string | null;
	answeredAt: string | null;
}

export type SubmissionUpdate = Partial<
	Pick<SubmissionEntity, 'kind' | 'category' | 'authorNameMode' | 'title' | 'content'>
>;

export type SubmissionPreview = Pick<
	SubmissionEntity,
	'id' | 'kind' | 'category' | 'title' | 'status' | 'createdAt'
> & { supportCount: number };

/** 화면에 보내는 형태. 작성자·답변자·참여자의 ID 대신 표시 이름, 인원, 본인 참여 여부만 담는다. */
export type Submission = Omit<SubmissionEntity, 'authorId' | 'responderId' | 'supporterIds'> & {
	authorName: string | null;
	responderName: string | null;
	supportCount: number;
	isSupported: boolean;
};

export interface SubmissionPermissions {
	canEdit: boolean;
	canDelete: boolean;
	canSupport: boolean;
	canCancelSupport: boolean;
	canReview: boolean;
	canCancelReview: boolean;
	canRespond: boolean;
	canEditResponse: boolean;
	canDeleteResponse: boolean;
}
