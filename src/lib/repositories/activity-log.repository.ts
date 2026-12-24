import { and, desc, eq, inArray } from 'drizzle-orm';

import { asEntity } from './repository.utils.js';

import type { ActivityLogCreate, ActivityLogEntity } from '$lib/types/activity-log.type.js';

import { activityLogs } from '$lib/server/database/schema.js';
import { getDatabase } from '$lib/server/db.js';

export async function createActivityLog(
	activityLog: ActivityLogCreate
): Promise<ActivityLogEntity> {
	const [created] = await getDatabase().insert(activityLogs).values(activityLog).returning();
	return asEntity<ActivityLogEntity>(created);
}

export async function createActivityLogs(logs: ActivityLogCreate[]): Promise<ActivityLogEntity[]> {
	if (logs.length === 0) return [];
	return asEntity<ActivityLogEntity[]>(
		await getDatabase().insert(activityLogs).values(logs).returning()
	);
}

export async function findLastEditedAtByIds(
	targetType: ActivityLogEntity['targetType'],
	targetIds: string[]
): Promise<Map<string, string>> {
	if (targetIds.length === 0) return new Map();
	const rows = await getDatabase()
		.selectDistinctOn([activityLogs.targetId], {
			targetId: activityLogs.targetId,
			editedAt: activityLogs.createdAt
		})
		.from(activityLogs)
		.where(
			and(
				eq(activityLogs.targetType, targetType),
				eq(activityLogs.action, 'edit'),
				inArray(activityLogs.targetId, targetIds)
			)
		)
		.orderBy(activityLogs.targetId, desc(activityLogs.createdAt));
	return new Map(rows.map(({ targetId, editedAt }) => [targetId, editedAt]));
}
