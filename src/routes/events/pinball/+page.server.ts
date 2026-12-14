import { withActionErrorHandling, withLoadErrorHandling } from '$lib/server/errors.js';
import * as EventUsecase from '$lib/usecase/event.usecase.js';

export const load = withLoadErrorHandling(async ({ locals }) => {
	return await EventUsecase.getPinballPage(locals.user);
});

export const actions = {
	// 결과는 서버가 정하므로 폼 값을 읽지 않는다.
	play: withActionErrorHandling(async ({ locals }) => {
		return await EventUsecase.playPinball(locals.user);
	})
};
