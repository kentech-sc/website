import { and, desc, eq, exists, ilike, inArray, or, sql } from 'drizzle-orm';

import { asEntity, firstOrNull } from './repository.utils.js';

import type { OfferingId } from '$lib/types/academic.type.js';
import type {
	ReviewCreate,
	ReviewEntity,
	ReviewId,
	ReviewListFilters,
	ReviewPreview,
	ReviewUpdate
} from '$lib/types/review.type.js';
import type { UserId } from '$lib/types/user.type.js';

import {
	courseOfferingProfessors,
	courseOfferings,
	courses,
	professors,
	reviews
} from '$lib/server/database/schema.js';
import { getDatabase } from '$lib/server/db.js';

type ReviewRow = typeof reviews.$inferSelect;

function toReview(row: ReviewRow): ReviewEntity {
	return asEntity<ReviewEntity>({
		id: row.id,
		offeringId: row.offeringId,
		userId: row.userId,
		title: row.title,
		score: {
			assignment: row.assignmentScore,
			lecture: row.lectureScore,
			exam: row.examScore,
			satisfaction: row.satisfactionScore
		},
		comment: row.comment,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt
	});
}

function toReviewValues(review: ReviewCreate | ReviewUpdate) {
	const { score, ...values } = review;
	return {
		...values,
		assignmentScore: score?.assignment,
		lectureScore: score?.lecture,
		examScore: score?.exam,
		satisfactionScore: score?.satisfaction
	};
}

function filter({ professorId, courseId, query }: ReviewListFilters) {
	const conditions = [];
	if (professorId) {
		const offeringProfessorMatch = getDatabase()
			.select({ professorId: courseOfferingProfessors.professorId })
			.from(courseOfferingProfessors)
			.where(
				and(
					eq(courseOfferingProfessors.offeringId, reviews.offeringId),
					eq(courseOfferingProfessors.professorId, professorId)
				)
			);
		conditions.push(exists(offeringProfessorMatch));
	}
	if (courseId) conditions.push(eq(courseOfferings.courseId, courseId));
	if (query) {
		const pattern = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
		const matchingProfessor = getDatabase()
			.select({ id: professors.id })
			.from(courseOfferingProfessors)
			.innerJoin(professors, eq(professors.id, courseOfferingProfessors.professorId))
			.where(
				and(
					eq(courseOfferingProfessors.offeringId, reviews.offeringId),
					ilike(professors.name, pattern)
				)
			);
		conditions.push(
			or(
				ilike(reviews.title, pattern),
				ilike(courses.name, pattern),
				ilike(courseOfferings.courseId, pattern),
				ilike(courseOfferings.subtitle, pattern),
				exists(matchingProfessor)
			)!
		);
	}
	return and(...conditions);
}

function reviewTextMatches(pattern: string) {
	return or(ilike(reviews.title, pattern), ilike(reviews.comment, pattern))!;
}

export async function countReviews(filters: ReviewListFilters = {}): Promise<number> {
	const [result] = await getDatabase()
		.select({ count: sql<number>`count(*)::int` })
		.from(reviews)
		.leftJoin(courseOfferings, eq(reviews.offeringId, courseOfferings.id))
		.leftJoin(courses, eq(courseOfferings.courseId, courses.id))
		.where(filter(filters));
	return result.count;
}

export async function countReviewsByQuery(query: string): Promise<number> {
	const [result] = await getDatabase()
		.select({ count: sql<number>`count(*)::int` })
		.from(reviews)
		.where(reviewTextMatches(`%${query}%`));
	return result.count;
}

export async function createReview(review: ReviewCreate): Promise<ReviewEntity> {
	const [created] = await getDatabase()
		.insert(reviews)
		.values(toReviewValues(review) as typeof reviews.$inferInsert)
		.returning();
	return toReview(created);
}

export async function findReviewById(reviewId: ReviewId): Promise<ReviewEntity | null> {
	const rows = await getDatabase().select().from(reviews).where(eq(reviews.id, reviewId)).limit(1);
	const row = firstOrNull(rows);
	return row ? toReview(row) : null;
}

export async function findReviewByUserAndOffering(
	userId: UserId,
	offeringId: OfferingId
): Promise<ReviewEntity | null> {
	const rows = await getDatabase()
		.select()
		.from(reviews)
		.where(and(eq(reviews.userId, userId), eq(reviews.offeringId, offeringId)))
		.limit(1);
	const row = firstOrNull(rows);
	return row ? toReview(row) : null;
}

export async function findReviewedOfferingIds(userId: UserId): Promise<Set<OfferingId>> {
	const rows = await getDatabase()
		.select({ offeringId: reviews.offeringId })
		.from(reviews)
		.where(eq(reviews.userId, userId));
	return new Set(rows.map((row) => row.offeringId));
}

export async function findOfferingIdsWithReviews(
	offeringIds: OfferingId[]
): Promise<Set<OfferingId>> {
	const uniqueIds = [...new Set(offeringIds)];
	if (!uniqueIds.length) return new Set();
	const rows = await getDatabase()
		.selectDistinct({ offeringId: reviews.offeringId })
		.from(reviews)
		.where(inArray(reviews.offeringId, uniqueIds));
	return new Set(rows.map(({ offeringId }) => offeringId));
}

export async function findRecentReviews(
	limit = 10,
	skip = 0,
	filters: ReviewListFilters = {}
): Promise<ReviewEntity[]> {
	const rows = await getDatabase()
		.select({ review: reviews })
		.from(reviews)
		.leftJoin(courseOfferings, eq(reviews.offeringId, courseOfferings.id))
		.leftJoin(courses, eq(courseOfferings.courseId, courses.id))
		.where(filter(filters))
		.orderBy(desc(reviews.createdAt))
		.offset(skip)
		.limit(limit);
	return rows.map(({ review }) => toReview(review));
}

export async function findRecentReviewPreviews(limit: number): Promise<ReviewPreview[]> {
	return await getDatabase()
		.select({ id: reviews.id, title: reviews.title, createdAt: reviews.createdAt })
		.from(reviews)
		.orderBy(desc(reviews.createdAt))
		.limit(limit);
}

export async function findReviewPreviewsByUsers(userIds: UserId[]) {
	if (userIds.length === 0) return [];
	return await getDatabase()
		.select({
			userId: reviews.userId,
			review: {
				id: reviews.id,
				title: reviews.title,
				createdAt: reviews.createdAt,
				courseName: courses.name,
				courseId: courseOfferings.courseId
			}
		})
		.from(reviews)
		.innerJoin(courseOfferings, eq(courseOfferings.id, reviews.offeringId))
		.innerJoin(courses, eq(courses.id, courseOfferings.courseId))
		.where(inArray(reviews.userId, userIds))
		.orderBy(desc(reviews.createdAt), desc(reviews.id));
}

export async function updateReviewById(
	reviewId: ReviewId,
	reviewUpdate: ReviewUpdate
): Promise<ReviewEntity | null> {
	const rows = await getDatabase()
		.update(reviews)
		.set({ ...toReviewValues(reviewUpdate), updatedAt: sql`now()` })
		.where(eq(reviews.id, reviewId))
		.returning();
	const row = firstOrNull(rows);
	return row ? toReview(row) : null;
}

export async function deleteReviewById(reviewId: ReviewId): Promise<boolean> {
	const rows = await getDatabase()
		.delete(reviews)
		.where(eq(reviews.id, reviewId))
		.returning({ id: reviews.id });
	return rows.length > 0;
}

export async function searchReviewsByQuery(
	query: string,
	limit = 10,
	skip = 0
): Promise<Array<ReviewEntity & { searchScore?: number }>> {
	const rows = await getDatabase()
		.select()
		.from(reviews)
		.where(reviewTextMatches(`%${query}%`))
		.orderBy(desc(reviews.createdAt))
		.offset(skip)
		.limit(limit);
	return rows.map((row) => ({ ...toReview(row), searchScore: 1 }));
}
