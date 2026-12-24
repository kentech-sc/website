import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import * as ClubService from '$lib/services/club.service.js';
import { hasCapability } from '$lib/shared/permission.js';

export const load = withLoadErrorHandling(async ({ locals }) => {
	await ClubService.assertClubManager(locals.user);
	const canAssignAssociation = hasCapability(locals.user, 'user.manage');
	const [clubs, associationManager] = await Promise.all([
		ClubService.listClubs(locals.user),
		canAssignAssociation ? ClubService.getAssociationManager(locals.user) : null
	]);
	return { clubs, canAssignAssociation, associationManager };
});
export const actions = {
	setAssociationManager: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		await ClubService.setAssociationManager(String(data.get('email') ?? ''), locals.user);
		return { success: true };
	}),
	createClub: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		await ClubService.createClub(
			{
				name: String(data.get('name') ?? ''),
				category: String(data.get('category') ?? ''),
				summary: String(data.get('summary') ?? ''),
				leaderEmail: String(data.get('leaderEmail') ?? '')
			},
			locals.user
		);
		return { success: true };
	}),
	setClubLeader: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		await ClubService.setClubLeader(
			String(data.get('clubId') ?? ''),
			String(data.get('email') ?? ''),
			locals.user
		);
		return { success: true };
	}),
	updateClub: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		await ClubService.updateClub(
			String(data.get('clubId') ?? ''),
			{
				name: String(data.get('name') ?? ''),
				category: String(data.get('category') ?? ''),
				summary: String(data.get('summary') ?? ''),
				active: data.get('active') === 'true'
			},
			locals.user
		);
		return { success: true };
	})
};
