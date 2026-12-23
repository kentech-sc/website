import { env as privateEnv } from '$env/dynamic/private';

export function isAuthorizedCronRequest(request: Request): boolean {
	return (
		Boolean(privateEnv.CRON_SECRET) &&
		request.headers.get('authorization') === `Bearer ${privateEnv.CRON_SECRET}`
	);
}
