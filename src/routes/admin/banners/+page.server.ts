import { editorActions } from '$lib/server/editor.js';
import {
	AppError,
	APP_ERROR,
	withActionErrorHandling,
	withLoadErrorHandling
} from '$lib/server/errors.js';
import { hasCapability } from '$lib/shared/permission.js';
import * as AdminUsecase from '$lib/usecase/admin.usecase.js';

function assertBannerManager(user: App.Locals['user']) {
	if (!hasCapability(user, 'banner.manage'))
		throw new AppError(APP_ERROR.FORBIDDEN, '배너를 관리할 권한이 없습니다.');
}
export const load = withLoadErrorHandling(async ({ locals }) => {
	assertBannerManager(locals.user);
	return { banners: await AdminUsecase.getManagedBanners(locals.user) };
});
export const actions = {
	presignFiles: withActionErrorHandling(async (event) => {
		assertBannerManager(event.locals.user);
		return await editorActions.presignFiles(event);
	}),
	completeFile: withActionErrorHandling(async (event) => {
		assertBannerManager(event.locals.user);
		return await editorActions.completeFile(event);
	}),
	addBanner: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const fileId = String(data.get('file-id') ?? '');
		await AdminUsecase.addBanner(fileId, String(data.get('link-url') ?? ''), locals.user);
		return { fileId };
	}),
	setBannerActive: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const bannerId = String(data.get('banner-id') ?? '');
		await AdminUsecase.setBannerActive(bannerId, data.get('is-active') === 'true', locals.user);
		return { bannerId };
	}),
	reorderBanners: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const bannerIds = String(data.get('banner-ids') ?? '')
			.split(',')
			.filter(Boolean);
		await AdminUsecase.reorderBanners(bannerIds, locals.user);
		return { bannerIds };
	}),
	removeBanner: withActionErrorHandling(async ({ request, locals }) => {
		const data = await request.formData();
		const bannerId = String(data.get('banner-id') ?? '');
		await AdminUsecase.removeBanner(bannerId, locals.user);
		return { bannerId };
	})
};
