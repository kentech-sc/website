import type { ClubCategory } from '$lib/shared/club.js';
import type { FileId } from './file-meta.type.js';

export type ClubId = string;

export interface ClubEntity {
	id: ClubId;
	name: string;
	category: ClubCategory;
	/** 목록과 공유 미리보기에 쓰는 한 줄 소개. 비어 있을 수 있다. */
	summary: string;
	content: string;
	leaderId: string | null;
	active: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface ClubLogSnapshot extends ClubEntity {
	fileIds: FileId[];
}

export type ClubSearchResult = Pick<ClubEntity, 'id' | 'summary' | 'content' | 'createdAt'> & {
	kind: 'club';
	title: string;
	searchScore: number;
};
