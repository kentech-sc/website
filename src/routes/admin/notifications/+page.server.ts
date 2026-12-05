import {
	AppError,
	APP_ERROR,
	withActionErrorHandling,
	withLoadErrorHandling
} from '$lib/server/errors.js';
import { hasCapability } from '$lib/shared/permission.js';
import * as AdminUsecase from '$lib/usecase/admin.usecase.js';

export const load = withLoadErrorHandling(async ({ locals }) => {
	if (!hasCapability(locals.user, 'push.send'))
		throw new AppError(APP_ERROR.FORBIDDEN, '알림을 관리할 권한이 없습니다.');
	return {};
});
export const actions = {
	sendPush: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const result = await AdminUsecase.sendPushNotification(
			String(data.get('title') ?? ''),
			String(data.get('body') ?? ''),
			locals.user
		);
		return { pushResult: result };
	})
};
