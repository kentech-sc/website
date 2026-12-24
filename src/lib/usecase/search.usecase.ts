import type { ClubSearchResult } from '$lib/types/club.type.js';
import type { Page } from '$lib/types/general.type.js';
import type { SearchItem } from '$lib/types/general.type.js';
import type { PostEntity } from '$lib/types/post.type.js';
import type { ReviewEntity } from '$lib/types/review.type.js';
import type { SubmissionEntity } from '$lib/types/submission.type.js';

import * as ClubService from '$lib/services/club.service.js';
import * as FeedbackService from '$lib/services/feedback.service.js';
import * as PetitionService from '$lib/services/petition.service.js';
import * as PostService from '$lib/services/post.service.js';
import * as ReviewService from '$lib/services/review.service.js';
import { createPage } from '$lib/shared/paginate.js';

type SearchEntity = PostEntity | ReviewEntity | SubmissionEntity | ClubSearchResult;

function toSearchItem(entity: SearchEntity): SearchItem {
	const { id, title } = entity;
	if ('boardId' in entity) return { id, title, boardId: entity.boardId, content: entity.content };
	if ('offeringId' in entity) {
		return { id, title, offeringId: entity.offeringId, comment: entity.comment };
	}
	return { id, title, kind: entity.kind, content: entity.content };
}

export async function search(
	query: string,
	page: number,
	limit: number
): Promise<Page<SearchItem>> {
	const skip = (page - 1) * limit;
	const normalizedQuery = query.trim();

	if (!normalizedQuery) return createPage<SearchItem>([], 0, limit, skip);

	const candidateLimit = skip + limit + 1;
	const [
		postResults,
		reviewResults,
		petitionResults,
		feedbackResults,
		clubResults,
		postCount,
		reviewCount,
		petitionCount,
		feedbackCount,
		clubCount
	] = await Promise.all([
		PostService.searchPostsByQuery(normalizedQuery, candidateLimit, 0),
		ReviewService.searchReviewsByQuery(normalizedQuery, candidateLimit, 0),
		PetitionService.searchPetitionsByQuery(normalizedQuery, candidateLimit, 0),
		FeedbackService.searchFeedbackByQuery(normalizedQuery, candidateLimit, 0),
		ClubService.searchClubsByQuery(normalizedQuery, candidateLimit),
		PostService.countPostsByQuery(normalizedQuery),
		ReviewService.countReviewsByQuery(normalizedQuery),
		PetitionService.countPetitionsByQuery(normalizedQuery),
		FeedbackService.countFeedbackByQuery(normalizedQuery),
		ClubService.countClubsByQuery(normalizedQuery)
	]);

	const mergedResults: Array<SearchEntity & { searchScore?: number }> = [
		...postResults,
		...reviewResults,
		...petitionResults,
		...feedbackResults,
		...clubResults
	];

	mergedResults.sort((a, b) => {
		const deltaScore = (b.searchScore ?? 0) - (a.searchScore ?? 0);
		if (deltaScore !== 0) return deltaScore;

		return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
	});

	const items = mergedResults.slice(skip, skip + limit).map(toSearchItem);
	const totalCount = postCount + reviewCount + petitionCount + feedbackCount + clubCount;

	return createPage<SearchItem>(items, totalCount, limit, skip);
}
