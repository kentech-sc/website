import type { Profile, User, UserAdminOption, UserId, UserUpdate } from '$lib/types/user.type.js';

import * as UserRepository from '$lib/repositories/user.repository.js';
import * as UserRule from '$lib/rules/user.rule.js';
import { AppError, assertRule } from '$lib/server/errors.js';
import { isUserGender, isUserHouse } from '$lib/shared/laundry.js';
import { APP_ERROR } from '$lib/shared/rule.js';
import { createDisplayName } from '$lib/shared/utils.js';
import { WITHDRAWN_IDENTITY_RETENTION_MONTHS } from '$lib/shared/withdrawal.js';
import {
	AuthorNameMode,
	UserGroup,
	type UserGroup as UserGroupType
} from '$lib/types/user.type.js';

export async function findUserById(userId: UserId): Promise<User | null> {
	return await UserRepository.findUserById(userId);
}

export async function findUserByIdentity(issuer: string, subject: string): Promise<User | null> {
	return await UserRepository.findUserByIdentity(issuer, subject);
}

export async function findUserByNickname(nickname: string): Promise<User | null> {
	return await UserRepository.findUserByNickname(nickname);
}

async function getUserById(userId: UserId): Promise<User> {
	const user = await UserRepository.findUserById(userId);
	if (!user) throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 사용자입니다.');
	return user;
}

export async function findUserMapByIds(userIds: UserId[]): Promise<Map<string, User>> {
	const uniqueUserIds = Array.from(new Set(userIds.map((userId) => userId.toString())));
	if (uniqueUserIds.length === 0) return new Map();

	const users = await UserRepository.findUsersByIds(uniqueUserIds);
	const userIdToUser = new Map<string, User>();

	for (const user of users) {
		if (!user) continue;
		userIdToUser.set(user.id, user);
	}

	return userIdToUser;
}

export async function findUserAdminOptions(): Promise<UserAdminOption[]> {
	const users = await UserRepository.findActiveUsers();
	return users.map(({ id, email, realName, nickname, group, blockedUntil }) => ({
		id,
		email,
		realName,
		nickname,
		group,
		blockedUntil
	}));
}

export async function signupUser(profile: Profile): Promise<User> {
	const existingUser = await findUserByIdentity(profile.issuer, profile.subject);
	assertRule(UserRule.canSignup(existingUser));
	if (existingUser) await UserRepository.releaseIdentities(existingUser.id);

	const nicknameBase = profile.email.split('@')[0];
	const nickname =
		(await findUserByNickname(nicknameBase)) === null
			? nicknameBase
			: `${nicknameBase.slice(0, 13)}-${profile.subject.slice(-6)}`;

	return await UserRepository.createUser(
		{
			email: profile.email,
			realName: profile.name,
			nickname,
			group: UserGroup.User,
			points: 50
		},
		{
			issuer: profile.issuer,
			subject: profile.subject,
			emailAtLogin: profile.email
		}
	);
}

export async function syncUserProfile(user: User, profile: Profile): Promise<User> {
	if (user.deletedAt || (user.email === profile.email && user.realName === profile.name)) {
		return user;
	}

	const [updatedUser] = await Promise.all([
		updateUserById(user.id, { email: profile.email, realName: profile.name }),
		UserRepository.updateIdentityEmail(profile.issuer, profile.subject, profile.email)
	]);
	return updatedUser;
}

export async function updateUserById(userId: UserId, userUpdate: UserUpdate): Promise<User> {
	const updatedUser = await UserRepository.updateUserById(userId, userUpdate);
	if (!updatedUser) throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 사용자입니다.');
	return updatedUser;
}

export async function changeNicknameById(
	userId: UserId,
	newNickname: string,
	operator: User
): Promise<User> {
	const target = await getUserById(userId);
	const normalizedNickname = newNickname.trim();
	const isDuplicateNickname = (await findUserByNickname(normalizedNickname)) !== null;

	assertRule(UserRule.canChangeNickname(target, normalizedNickname, operator, isDuplicateNickname));

	return await updateUserById(target.id, { nickname: normalizedNickname });
}

export async function changeResidence(
	gender: string,
	house: string,
	operator: User
): Promise<User> {
	if (operator.group === UserGroup.Guest || operator.deletedAt) {
		throw new AppError(APP_ERROR.UNAUTHORIZED, '로그인이 필요합니다.');
	}
	if (!isUserGender(gender) || !isUserHouse(house)) {
		throw new AppError(APP_ERROR.BAD_REQUEST, '성별과 하우스를 선택해 주세요.');
	}
	return await updateUserById(operator.id, { gender, house });
}

export async function changeGroupById(
	userId: UserId,
	group: UserGroupType,
	operator: User
): Promise<User> {
	const target = await getUserById(userId);
	assertRule(UserRule.canChangeGroup(target, group, operator));
	return await updateUserById(target.id, { group });
}

export async function blockUserById(
	userId: UserId,
	operator: User,
	duration = 7 * 24 * 60 * 60 * 1000
): Promise<User> {
	const target = await getUserById(userId);
	assertRule(UserRule.canBlockOrUnblockUser(target, operator));
	return await updateUserById(target.id, {
		blockedUntil: new Date(Date.now() + duration).toISOString()
	});
}

export async function unblockUserById(userId: UserId, operator: User): Promise<User> {
	const target = await getUserById(userId);
	assertRule(UserRule.canBlockOrUnblockUser(target, operator));
	return await updateUserById(target.id, { blockedUntil: null });
}

export async function deleteUser(operator: User): Promise<void> {
	const target = await getUserById(operator.id);
	assertRule(UserRule.canDeleteUser(target, operator));

	const isDeleted = await UserRepository.deleteUserById(target.id);
	if (!isDeleted) throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 사용자입니다.');
}

export async function purgeWithdrawnIdentities(): Promise<number> {
	return await UserRepository.deleteWithdrawnIdentities(WITHDRAWN_IDENTITY_RETENTION_MONTHS);
}

/** 익명으로 쓴 항목에만 받은 순서대로 번호를 매긴다. 다른 표시 방식으로 쓴 사람은 번호에서 드러나지 않는다. */
function createUserIdToIdx<T extends { userId: UserId; authorNameMode: AuthorNameMode }>(
	items: T[],
	userIdToUser: Map<string, User>
): Map<string, number> {
	const userIdToIdx = new Map<string, number>();
	let idx = 1;

	for (const item of items) {
		if (item.authorNameMode !== AuthorNameMode.Anonymous) continue;
		const userId = item.userId.toString();
		if (!userIdToUser.has(userId)) continue;
		if (userIdToIdx.has(userId)) continue;
		userIdToIdx.set(userId, idx++);
	}

	return userIdToIdx;
}

export function attachDisplayNames<T extends { userId: UserId; authorNameMode: AuthorNameMode }>(
	items: T[],
	userIdToUser: Map<string, User>,
	options: { noIdxForAnon?: boolean } = {}
): Array<T & { displayName: string | null }> {
	const userIdToIdx = options.noIdxForAnon ? undefined : createUserIdToIdx(items, userIdToUser);

	return items.map((item) => {
		const user = userIdToUser.get(item.userId.toString());
		if (!user) return { ...item, displayName: null };

		return {
			...item,
			displayName: createDisplayName(user, item.authorNameMode, userIdToIdx)
		};
	});
}

export async function fillDisplayNames<
	T extends { userId: UserId; authorNameMode: AuthorNameMode }
>(items: T[], noIdxForAnon = false): Promise<Array<T & { displayName: string | null }>> {
	const userIdToUser = await findUserMapByIds(items.map((item) => item.userId));
	return attachDisplayNames(items, userIdToUser, { noIdxForAnon });
}
