import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import * as EventUsecase from '$lib/usecase/event.usecase.js';

export const load = withLoadErrorHandling(async ({ locals, url }) => {
	// 권한이 없으면 usecase가 FORBIDDEN을 던진다.
	return await EventUsecase.getEventAdminPage(locals.user, url.searchParams.get('user'));
});

export const actions = {
	claim: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const playId = String(formData.get('play-id') ?? '');
		await EventUsecase.setClaimed(locals.user, playId, formData.get('claimed') === 'true');
		return { playId };
	}),
	cancelWin: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const playId = String(formData.get('play-id') ?? '');
		await EventUsecase.cancelWin(locals.user, playId, String(formData.get('reason') ?? ''));
		return { playId };
	}),
	voidTicket: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const ticketId = String(formData.get('ticket-id') ?? '');
		await EventUsecase.voidTicket(locals.user, ticketId, String(formData.get('reason') ?? ''));
		return { ticketId };
	}),
	block: withActionErrorHandling(async ({ request, locals }) => {
		const formData = await request.formData();
		const userId = String(formData.get('user-id') ?? '');
		return await EventUsecase.blockUser(locals.user, userId, String(formData.get('reason') ?? ''));
	})
};
