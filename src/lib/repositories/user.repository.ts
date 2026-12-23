import { and, asc, eq, inArray, isNull, lte, sql } from 'drizzle-orm';

import { asEntity, firstOrNull } from './repository.utils.js';

import type {
	IdentityCreate,
	UserCreate,
	UserEntity,
	UserId,
	UserUpdate
} from '$lib/types/user.type.js';

import {
	pointAccounts,
	pointLedgerEntries,
	userIdentities,
	userProfiles,
	users
} from '$lib/server/database/schema.js';
import { getDatabase } from '$lib/server/db.js';

const userSelection = {
	id: users.id,
	email: userProfiles.email,
	realName: userProfiles.realName,
	nickname: users.nickname,
	gender: users.gender,
	house: users.house,
	group: users.group,
	blockedUntil: users.blockedUntil,
	deletedAt: users.deletedAt,
	points: pointAccounts.balance,
	createdAt: users.createdAt,
	updatedAt: users.updatedAt
};

async function findUsers(userIds?: UserId[]): Promise<UserEntity[]> {
	let query = getDatabase()
		.select(userSelection)
		.from(users)
		.innerJoin(userProfiles, eq(userProfiles.userId, users.id))
		.innerJoin(pointAccounts, eq(pointAccounts.userId, users.id));

	if (userIds) query = query.where(inArray(users.id, userIds)) as typeof query;
	return asEntity<UserEntity[]>(await query);
}

export async function createUser(
	userCreate: UserCreate,
	identityCreate: IdentityCreate
): Promise<UserEntity> {
	const [user] = await getDatabase()
		.insert(users)
		.values({ nickname: userCreate.nickname, group: userCreate.group })
		.returning();

	await getDatabase().insert(userProfiles).values({
		userId: user.id,
		email: userCreate.email,
		realName: userCreate.realName
	});
	await getDatabase()
		.insert(userIdentities)
		.values({ ...identityCreate, userId: user.id });
	await getDatabase()
		.insert(pointAccounts)
		.values({
			userId: user.id,
			balance: userCreate.points,
			lifetimeEarned: Math.max(userCreate.points, 0),
			lifetimeSpent: Math.max(-userCreate.points, 0)
		});
	if (userCreate.points !== 0) {
		await getDatabase()
			.insert(pointLedgerEntries)
			.values({
				userId: user.id,
				eventType: 'account.signup',
				amount: userCreate.points,
				sourceType: 'user',
				sourceId: user.id,
				idempotencyKey: `account.signup:${user.id}`
			});
	}

	return (await findUserById(user.id))!;
}

export async function findUserByIdentity(
	issuer: string,
	subject: string
): Promise<UserEntity | null> {
	const rows = await getDatabase()
		.select(userSelection)
		.from(userIdentities)
		.innerJoin(users, eq(userIdentities.userId, users.id))
		.innerJoin(userProfiles, eq(userProfiles.userId, users.id))
		.innerJoin(pointAccounts, eq(pointAccounts.userId, users.id))
		.where(and(eq(userIdentities.issuer, issuer), eq(userIdentities.subject, subject)))
		.limit(1);
	return asEntity<UserEntity | null>(firstOrNull(rows));
}

export async function findUserById(userId: UserId): Promise<UserEntity | null> {
	const rows = await findUsers([userId]);
	return rows[0] ?? null;
}

export async function findActiveUsers(): Promise<UserEntity[]> {
	const rows = await getDatabase()
		.select(userSelection)
		.from(users)
		.innerJoin(userProfiles, eq(userProfiles.userId, users.id))
		.innerJoin(pointAccounts, eq(pointAccounts.userId, users.id))
		.where(isNull(users.deletedAt))
		.orderBy(asc(userProfiles.email), asc(users.createdAt));
	return asEntity<UserEntity[]>(rows);
}

export async function findUserByNickname(nickname: string): Promise<UserEntity | null> {
	const rows = await getDatabase()
		.select(userSelection)
		.from(users)
		.innerJoin(userProfiles, eq(userProfiles.userId, users.id))
		.innerJoin(pointAccounts, eq(pointAccounts.userId, users.id))
		.where(eq(users.nickname, nickname))
		.limit(1);
	return asEntity<UserEntity | null>(firstOrNull(rows));
}

export async function findUsersByIds(userIds: UserId[]): Promise<Array<UserEntity | null>> {
	if (userIds.length === 0) return [];
	const rows = await findUsers(userIds);
	const userIdToUser = new Map(rows.map((user) => [user.id, user]));
	return userIds.map((userId) => userIdToUser.get(userId) ?? null);
}

export async function updateUserById(
	userId: UserId,
	userUpdate: UserUpdate
): Promise<UserEntity | null> {
	const { email, realName, ...userFields } = userUpdate;
	if (Object.keys(userFields).length > 0) {
		await getDatabase()
			.update(users)
			.set({ ...userFields, updatedAt: sql`now()` })
			.where(eq(users.id, userId));
	}
	if (email !== undefined || realName !== undefined) {
		await getDatabase()
			.update(userProfiles)
			.set({
				...(email === undefined ? {} : { email }),
				...(realName === undefined ? {} : { realName }),
				updatedAt: sql`now()`
			})
			.where(eq(userProfiles.userId, userId));
	}
	return await findUserById(userId);
}

export async function updateIdentityEmail(
	issuer: string,
	subject: string,
	emailAtLogin: string
): Promise<void> {
	await getDatabase()
		.update(userIdentities)
		.set({ emailAtLogin, updatedAt: sql`now()` })
		.where(and(eq(userIdentities.issuer, issuer), eq(userIdentities.subject, subject)));
}

/**
 * 탈퇴한 계정의 로그인 정보에 탈퇴 표시를 붙여, 같은 구글 계정으로 새로 가입할 수 있게 한다.
 * 부정 이용을 확인할 수 있도록 보관 기간이 끝날 때까지 지우지는 않는다.
 */
export async function releaseIdentities(userId: UserId): Promise<void> {
	await getDatabase()
		.update(userIdentities)
		.set({ issuer: `withdrawn:${userId}`, updatedAt: sql`now()` })
		.where(eq(userIdentities.userId, userId));
}

/** 탈퇴한 지 보관 기간이 지난 계정의 로그인 정보(구글 식별번호, 이메일)를 영구 삭제한다. */
export async function deleteWithdrawnIdentities(retentionMonths: number): Promise<number> {
	const expiredUserIds = getDatabase()
		.select({ id: users.id })
		.from(users)
		.where(lte(users.deletedAt, sql`now() - make_interval(months => ${retentionMonths}::int)`));
	const rows = await getDatabase()
		.delete(userIdentities)
		.where(inArray(userIdentities.userId, expiredUserIds))
		.returning({ id: userIdentities.id });
	return rows.length;
}

export async function deleteUserById(userId: UserId): Promise<boolean> {
	const rows = await getDatabase()
		.update(users)
		.set({
			nickname: `deleted_${userId}`,
			gender: null,
			house: null,
			deletedAt: sql`now()`,
			blockedUntil: null,
			updatedAt: sql`now()`
		})
		.where(eq(users.id, userId))
		.returning({ id: users.id });
	if (rows.length === 0) return false;

	await getDatabase()
		.update(userProfiles)
		.set({
			email: `deleted_${userId}@deleted.invalid`,
			realName: '탈퇴한 사용자',
			updatedAt: sql`now()`
		})
		.where(eq(userProfiles.userId, userId));
	return true;
}
