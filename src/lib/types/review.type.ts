import type { OfferingId } from './academic.type.js';
import type { CourseId } from './course.type.js';
import type { Professor, ProfessorId } from './professor.type.js';
import type { UserId } from './user.type.js';

export type ReviewId = string;

export interface ReviewListFilters {
	courseId?: CourseId;
	professorId?: ProfessorId;
	query?: string;
}

export interface ReviewScore {
	assignment: number;
	lecture: number;
	exam: number;
	satisfaction: number;
}

export interface ReviewCreate {
	offeringId: OfferingId;
	userId: UserId;
	title: string;
	score: ReviewScore;
	comment: string;
}

export interface ReviewEntity extends ReviewCreate {
	id: ReviewId;
	createdAt: string;
	updatedAt: string;
}

export type ReviewPreview = Pick<ReviewEntity, 'id' | 'title' | 'createdAt'>;

/** 화면에 보내는 형태. 강의평가는 익명이므로 작성자 ID를 담지 않는다. */
export interface Review extends Omit<ReviewEntity, 'userId'> {
	courseId: CourseId;
	year: number;
	term: number;
	section: string | null;
	courseName: string;
	subtitle: string | null;
	professors: Professor[];
}

export interface ReviewPermissions {
	canEdit: boolean;
	canDelete: boolean;
}

export type ReviewUpdate = Partial<Pick<ReviewEntity, 'title' | 'score' | 'comment'>>;
