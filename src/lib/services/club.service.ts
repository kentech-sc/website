import { and, asc, desc, eq, isNull, or, sql } from 'drizzle-orm';

import type { ClubEntity, ClubId, ClubSearchResult } from '$lib/types/club.type.js';
import type { FileId } from '$lib/types/file-meta.type.js';
import type { User } from '$lib/types/user.type.js';

import { containsHtmlText, containsText } from '$lib/repositories/repository.utils.js';
import { clubOfficers, clubs, userProfiles, users } from '$lib/server/database/schema.js';
import { getDatabase, transaction } from '$lib/server/db.js';
import { AppError, isDuplicateKeyError } from '$lib/server/errors.js';
import { assertUuid } from '$lib/server/id.js';
import * as ActivityLogService from '$lib/services/activity-log.service.js';
import * as FileMetaService from '$lib/services/file-meta.service.js';
import { canEditClub, canManageClub, isClubLeader } from '$lib/shared/club-permission.js';
import {
	CLUB_CONTENT_TEMPLATE,
	isClubCategory,
	MAX_CLUB_SUMMARY_LENGTH
} from '$lib/shared/club.js';
import { hasCapability } from '$lib/shared/permission.js';
import { APP_ERROR } from '$lib/shared/rule.js';
import { UserGroup } from '$lib/types/user.type.js';

export async function canManageClubs(user: User): Promise<boolean> {
	if (user.group === UserGroup.Guest) return false;
	const canManageUsers = hasCapability(user, 'user.manage');
	if (canManageUsers) return true;
	const [officer] = await getDatabase()
		.select({ userId: clubOfficers.userId })
		.from(clubOfficers)
		.where(eq(clubOfficers.role, 'president'));
	return canManageClub(user, officer?.userId ?? null, canManageUsers);
}

export async function assertClubManager(user: User): Promise<void> {
	if (!(await canManageClubs(user)))
		throw new AppError(APP_ERROR.FORBIDDEN, '동아리를 관리할 권한이 없습니다.');
}

async function findAccountByEmail(emailInput: string) {
	const email = emailInput.trim().toLowerCase();
	if (!email || email.length > 254)
		throw new AppError(APP_ERROR.BAD_REQUEST, '가입한 사용자의 이메일을 입력해 주세요.');
	const accounts = await getDatabase()
		.select({ id: users.id, realName: userProfiles.realName, email: userProfiles.email })
		.from(users)
		.innerJoin(userProfiles, eq(users.id, userProfiles.userId))
		.where(and(sql`lower(${userProfiles.email}) = ${email}`, isNull(users.deletedAt)))
		.limit(2);
	if (!accounts.length)
		throw new AppError(APP_ERROR.NOT_FOUND, '해당 이메일로 가입한 사용자를 찾을 수 없습니다.');
	if (accounts.length > 1)
		throw new AppError(
			APP_ERROR.CONFLICT,
			'같은 이메일을 사용하는 계정이 여러 개입니다. 사용자 관리에서 확인해 주세요.'
		);
	return accounts[0];
}

export async function getAssociationManager(user: User) {
	if (!hasCapability(user, 'user.manage'))
		throw new AppError(APP_ERROR.FORBIDDEN, '동아리연합회 계정을 관리할 권한이 없습니다.');
	const [account] = await getDatabase()
		.select({ email: userProfiles.email, nickname: users.nickname })
		.from(clubOfficers)
		.innerJoin(users, eq(clubOfficers.userId, users.id))
		.innerJoin(userProfiles, eq(users.id, userProfiles.userId))
		.where(and(eq(clubOfficers.role, 'president'), isNull(users.deletedAt)));
	return account ?? null;
}

export async function setAssociationManager(emailInput: string, user: User): Promise<void> {
	if (!hasCapability(user, 'user.manage'))
		throw new AppError(APP_ERROR.FORBIDDEN, '동아리연합회 계정을 관리할 권한이 없습니다.');
	const email = emailInput.trim().toLowerCase();
	if (!email) {
		await getDatabase().delete(clubOfficers).where(eq(clubOfficers.role, 'president'));
		return;
	}
	const account = await findAccountByEmail(email);
	await getDatabase()
		.insert(clubOfficers)
		.values({ role: 'president', userId: account.id })
		.onConflictDoUpdate({
			target: clubOfficers.role,
			set: { userId: account.id, updatedAt: sql`now()` }
		});
}

export async function listClubs(user: User) {
	await assertClubManager(user);
	return await getDatabase()
		.select({
			id: clubs.id,
			name: clubs.name,
			category: clubs.category,
			summary: clubs.summary,
			active: clubs.active,
			// 탈퇴한 동아리장은 없는 것으로 본다.
			leaderName: userProfiles.realName,
			leaderEmail: userProfiles.email
		})
		.from(clubs)
		.leftJoin(users, and(eq(users.id, clubs.leaderId), isNull(users.deletedAt)))
		.leftJoin(userProfiles, eq(userProfiles.userId, users.id))
		.orderBy(asc(sql`${clubs.name} collate "C"`), asc(clubs.id));
}

/** 누구나 보는 동아리 목록. 이름순으로 돌려준다. */
export async function listPublicClubs() {
	return await getDatabase()
		.select({
			id: clubs.id,
			name: clubs.name,
			category: clubs.category,
			summary: clubs.summary
		})
		.from(clubs)
		.where(eq(clubs.active, true))
		.orderBy(asc(sql`${clubs.name} collate "C"`), asc(clubs.id));
}

function readClubName(nameInput: string): string {
	const name = nameInput.trim();
	if (!name || name.length > 80)
		throw new AppError(APP_ERROR.BAD_REQUEST, '동아리 이름은 1~80자로 입력해 주세요.');
	return name;
}

function readClubCategory(category: string) {
	if (!isClubCategory(category))
		throw new AppError(APP_ERROR.BAD_REQUEST, '동아리 분야를 선택해 주세요.');
	return category;
}

function readClubSummary(summaryInput: string): string {
	const summary = summaryInput.trim();
	if (summary.length > MAX_CLUB_SUMMARY_LENGTH)
		throw new AppError(
			APP_ERROR.BAD_REQUEST,
			`한 줄 소개는 ${MAX_CLUB_SUMMARY_LENGTH}자까지 입력할 수 있습니다.`
		);
	return summary;
}

/** 비활성화한 동아리는 없는 것으로 본다. */
async function getActiveClub(clubId: ClubId): Promise<ClubEntity> {
	assertUuid(clubId, '존재하지 않는 동아리입니다.');
	const [club] = await getDatabase()
		.select()
		.from(clubs)
		.where(and(eq(clubs.id, clubId), eq(clubs.active, true)));
	if (!club) throw new AppError(APP_ERROR.NOT_FOUND, '존재하지 않는 동아리입니다.');
	return club;
}

async function getClubLogSnapshot(club: ClubEntity) {
	const files = await FileMetaService.getFileMetasByClubId(club.id);
	return { ...club, fileIds: files.map((file) => file.id) };
}

export async function getClubDetail(clubId: ClubId, viewer: User) {
	const club = await getActiveClub(clubId);
	const [files, lastEditedAtById, canManage] = await Promise.all([
		FileMetaService.getFileMetasByClubId(clubId),
		ActivityLogService.getLastEditedAtByIds('club', [clubId]),
		canManageClubs(viewer)
	]);
	return {
		club: {
			id: club.id,
			name: club.name,
			category: club.category,
			summary: club.summary,
			content: club.content,
			lastEditedAt: lastEditedAtById.get(clubId) ?? null
		},
		files,
		canEdit: canEditClub(club, viewer, canManage),
		canHandOver: isClubLeader(club, viewer)
	};
}

export async function assertClubEditor(clubId: ClubId, user: User): Promise<void> {
	if (!canEditClub(await getActiveClub(clubId), user, await canManageClubs(user)))
		throw new AppError(APP_ERROR.FORBIDDEN, '이 동아리 소개를 수정할 권한이 없습니다.');
}

export async function editClubIntroduction(
	clubId: ClubId,
	input: { category: string; summary: string; content: string; fileIds: FileId[] },
	user: User
): Promise<void> {
	const category = readClubCategory(input.category);
	const summary = readClubSummary(input.summary);
	await transaction(async () => {
		await assertClubEditor(clubId, user);
		const beforeSnapshot = await getClubLogSnapshot(await getActiveClub(clubId));
		const [club] = await getDatabase()
			.update(clubs)
			.set({ category, summary, content: input.content, updatedAt: sql`now()` })
			.where(eq(clubs.id, clubId))
			.returning();
		await FileMetaService.replaceClubFiles(clubId, input.fileIds);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'edit',
			targetType: 'club',
			targetId: clubId,
			cause: 'direct',
			beforeSnapshot,
			afterSnapshot: await getClubLogSnapshot(club)
		});
	});
}

function searchFilter(query: string) {
	return and(
		eq(clubs.active, true),
		or(
			containsText(clubs.name, query),
			containsText(clubs.summary, query),
			containsHtmlText(clubs.content, query)
		)
	);
}

export async function searchClubsByQuery(
	query: string,
	limit: number
): Promise<ClubSearchResult[]> {
	const rows = await getDatabase()
		.select({
			id: clubs.id,
			title: clubs.name,
			summary: clubs.summary,
			content: clubs.content,
			createdAt: clubs.createdAt
		})
		.from(clubs)
		.where(searchFilter(query))
		.orderBy(desc(clubs.createdAt))
		.limit(limit);
	return rows.map((row) => ({ ...row, kind: 'club', searchScore: 1 }));
}

export async function countClubsByQuery(query: string): Promise<number> {
	return await getDatabase().$count(clubs, searchFilter(query));
}

/** 넘기기 전에 이름을 확인할 수 있도록, 동아리장에게만 다음 동아리장의 계정을 찾아 준다. */
export async function findNextLeader(clubId: ClubId, email: string, user: User) {
	if (!isClubLeader(await getActiveClub(clubId), user))
		throw new AppError(APP_ERROR.FORBIDDEN, '동아리장만 동아리를 넘길 수 있습니다.');
	const account = await findAccountByEmail(email);
	if (account.id === user.id)
		throw new AppError(APP_ERROR.BAD_REQUEST, '다른 사람의 이메일을 입력해 주세요.');
	return account;
}

export async function handOverClub(clubId: ClubId, email: string, user: User): Promise<void> {
	const nextLeader = await findNextLeader(clubId, email, user);
	// 그사이 동아리연합회가 동아리장을 바꿨다면 덮어쓰지 않는다.
	const updated = await getDatabase()
		.update(clubs)
		.set({ leaderId: nextLeader.id, updatedAt: sql`now()` })
		.where(and(eq(clubs.id, clubId), eq(clubs.leaderId, user.id)))
		.returning({ id: clubs.id });
	if (!updated.length)
		throw new AppError(APP_ERROR.FORBIDDEN, '동아리장만 동아리를 넘길 수 있습니다.');
}

/** 이메일이 비어 있으면 동아리장을 해제한다. */
export async function setClubLeader(clubId: string, email: string, user: User): Promise<void> {
	await assertClubManager(user);
	assertUuid(clubId, '동아리를 찾을 수 없습니다.');
	const leaderId = email.trim() ? (await findAccountByEmail(email)).id : null;
	const updated = await getDatabase()
		.update(clubs)
		.set({ leaderId, updatedAt: sql`now()` })
		.where(eq(clubs.id, clubId))
		.returning({ id: clubs.id });
	if (!updated.length) throw new AppError(APP_ERROR.NOT_FOUND, '동아리를 찾을 수 없습니다.');
}

export async function createClub(
	input: { name: string; category: string; summary: string; leaderEmail: string },
	user: User
) {
	await assertClubManager(user);
	const name = readClubName(input.name);
	const category = readClubCategory(input.category);
	const summary = readClubSummary(input.summary);
	const leaderId = input.leaderEmail.trim()
		? (await findAccountByEmail(input.leaderEmail)).id
		: null;
	try {
		await transaction(async () => {
			const [club] = await getDatabase()
				.insert(clubs)
				.values({ name, category, summary, content: CLUB_CONTENT_TEMPLATE, leaderId })
				.returning();
			await ActivityLogService.create({
				actorId: user.id,
				action: 'create',
				targetType: 'club',
				targetId: club.id,
				cause: 'direct',
				beforeSnapshot: null,
				afterSnapshot: { ...club, fileIds: [] }
			});
		});
	} catch (error) {
		if (isDuplicateKeyError(error))
			throw new AppError(APP_ERROR.CONFLICT, '이미 등록된 동아리 이름입니다.');
		throw error;
	}
}

export async function updateClub(
	clubId: string,
	input: { name: string; category: string; summary: string; active: boolean },
	user: User
) {
	await assertClubManager(user);
	assertUuid(clubId, '동아리를 찾을 수 없습니다.');
	const name = readClubName(input.name);
	const category = readClubCategory(input.category);
	const summary = readClubSummary(input.summary);
	try {
		await transaction(async () => {
			const [before] = await getDatabase()
				.select()
				.from(clubs)
				.where(eq(clubs.id, clubId))
				.for('update');
			if (!before) throw new AppError(APP_ERROR.NOT_FOUND, '동아리를 찾을 수 없습니다.');
			const beforeSnapshot = await getClubLogSnapshot(before);
			const [club] = await getDatabase()
				.update(clubs)
				.set({ name, category, summary, active: input.active, updatedAt: sql`now()` })
				.where(eq(clubs.id, clubId))
				.returning();
			// 공개 상태만 바꾼 것은 소개를 수정한 것으로 치지 않는다.
			if (before.name === name && before.category === category && before.summary === summary)
				return;
			await ActivityLogService.create({
				actorId: user.id,
				action: 'edit',
				targetType: 'club',
				targetId: clubId,
				cause: 'direct',
				beforeSnapshot,
				afterSnapshot: { ...club, fileIds: beforeSnapshot.fileIds }
			});
		});
	} catch (error) {
		if (isDuplicateKeyError(error))
			throw new AppError(APP_ERROR.CONFLICT, '이미 등록된 동아리 이름입니다.');
		throw error;
	}
}
