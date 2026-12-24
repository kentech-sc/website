import { AppError, APP_ERROR, withLoadErrorHandling } from '$lib/server/errors.js';
import * as ClubService from '$lib/services/club.service.js';
import { canAccessAdmin } from '$lib/shared/admin-access.js';
import * as AdminUsecase from '$lib/usecase/admin.usecase.js';

export const load = withLoadErrorHandling(async ({ locals }) => {
	const permissions = {
		...AdminUsecase.getAdminPermissions(locals.user),
		canManageClubs: await ClubService.canManageClubs(locals.user)
	};
	if (!canAccessAdmin(permissions))
		throw new AppError(APP_ERROR.FORBIDDEN, '사이트를 관리할 권한이 없습니다.');
	return { permissions };
});
