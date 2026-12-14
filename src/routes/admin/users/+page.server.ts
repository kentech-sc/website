import type { UserGroup } from '$lib/types/user.type.js';

import {
	AppError,
	APP_ERROR,
	withActionErrorHandling,
	withLoadErrorHandling
} from '$lib/server/errors.js';
import { hasCapability } from '$lib/shared/permission.js';
import * as AdminUsecase from '$lib/usecase/admin.usecase.js';

export const load = withLoadErrorHandling(async ({ locals }) => {
	if (!hasCapability(locals.user, 'user.manage'))
		throw new AppError(APP_ERROR.FORBIDDEN, '사용자를 관리할 권한이 없습니다.');
	return { userAdminOptions: await AdminUsecase.getUserAdminOptions(locals.user) };
});
export const actions = {
	changeGroup: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const userId = String(data.get('user-id') ?? '');
		const group = String(data.get('group') ?? '') as UserGroup;
		await AdminUsecase.changeGroupById(userId, group, locals.user);
		return { userId, group };
	}),
	blockUser: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const userId = String(data.get('user-id') ?? '');
		await AdminUsecase.blockUserById(userId, locals.user, Number(data.get('duration')) * 60 * 1000);
		return { userId };
	}),
	unblockUser: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const userId = String(data.get('user-id') ?? '');
		await AdminUsecase.unblockUserById(userId, locals.user);
		return { userId };
	})
};
