import type { Profile, User } from '$lib/types/user.type.js';

import { transaction } from '$lib/server/db.js';
import * as ThrottleService from '$lib/services/throttle.service.js';
import * as UserService from '$lib/services/user.service.js';
import { canRejoin } from '$lib/shared/withdrawal.js';

export async function getOrCreateUser(profile: Profile): Promise<User> {
	const user = await UserService.findUserByIdentity(profile.issuer, profile.subject);
	if (user?.deletedAt && !canRejoin(user.deletedAt)) return user;
	if (user && !user.deletedAt) {
		if (user.email === profile.email && user.realName === profile.name) {
			return user;
		}
		return await transaction(async () => await UserService.syncUserProfile(user, profile));
	}

	try {
		return await transaction(async () => {
			const createdUser = await UserService.signupUser(profile);
			await ThrottleService.createUserThrottles(createdUser.id);
			return createdUser;
		});
	} catch (error) {
		// 첫 로그인 요청이 겹치면 먼저 끝난 요청이 만든 계정을 쓴다.
		const existingUser = await UserService.findUserByIdentity(profile.issuer, profile.subject);
		if (existingUser && !existingUser.deletedAt) return existingUser;
		throw error;
	}
}
