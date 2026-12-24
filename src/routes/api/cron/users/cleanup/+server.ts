import { json } from '@sveltejs/kit';

import { isAuthorizedCronRequest } from '$lib/server/cron.js';
import * as UserService from '$lib/services/user.service.js';

export const GET = async ({ request }) => {
	if (!isAuthorizedCronRequest(request)) {
		return json({ message: '허용되지 않은 요청입니다.' }, { status: 401 });
	}

	try {
		const deletedCount = await UserService.purgeWithdrawnIdentities();
		return json({ ok: true, deletedCount });
	} catch (error) {
		console.error('Scheduled withdrawn identity cleanup failed.', error);
		return json({ message: '탈퇴한 계정 정보 삭제에 실패했습니다.' }, { status: 500 });
	}
};
