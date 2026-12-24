import type { ServerLoadEvent } from '@sveltejs/kit';

import { consumeServerFlash } from '$lib/server/flash.js';
import * as ClubService from '$lib/services/club.service.js';

export const load = async ({ locals, cookies }: ServerLoadEvent) => {
	return {
		user: locals.user,
		canManageClubsGlobally: await ClubService.canManageClubs(locals.user),
		flash: consumeServerFlash(cookies)
	};
};
