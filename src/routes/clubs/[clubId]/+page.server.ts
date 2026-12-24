import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import * as ClubService from '$lib/services/club.service.js';
import { CLUB_PAGE_DESCRIPTION } from '$lib/shared/club.js';

export const load = withLoadErrorHandling(async ({ params, locals }) => {
	const detail = await ClubService.getClubDetail(params.clubId ?? '', locals.user);
	return {
		...detail,
		pageMeta: {
			title: detail.club.name,
			description: detail.club.summary || CLUB_PAGE_DESCRIPTION
		}
	};
});

export const actions = {
	findNextLeader: withActionErrorHandling(async ({ request, locals, params }) => {
		const email = String((await request.formData()).get('email') ?? '');
		const nextLeader = await ClubService.findNextLeader(params.clubId ?? '', email, locals.user);
		return { nextLeader: { realName: nextLeader.realName, email: nextLeader.email } };
	}),
	handOverClub: withActionErrorHandling(async ({ request, locals, params }) => {
		const email = String((await request.formData()).get('email') ?? '');
		await ClubService.handOverClub(params.clubId ?? '', email, locals.user);
	})
};
