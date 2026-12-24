import { withLoadErrorHandling } from '$lib/server/errors.js';
import * as ClubService from '$lib/services/club.service.js';
import { CLUB_PAGE_DESCRIPTION, CLUB_PAGE_TITLE, isClubCategory } from '$lib/shared/club.js';

export const load = withLoadErrorHandling(async ({ url }) => {
	const category = url.searchParams.get('category') ?? '';
	const clubs = await ClubService.listPublicClubs();
	const selectedCategory = isClubCategory(category) ? category : '';

	return {
		clubs: selectedCategory ? clubs.filter((club) => club.category === selectedCategory) : clubs,
		selectedCategory,
		pageMeta: { title: CLUB_PAGE_TITLE, description: CLUB_PAGE_DESCRIPTION }
	};
});
