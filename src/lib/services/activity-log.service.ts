import type { ActivityLogCreate, ActivityLogEntity } from '$lib/types/activity-log.type.js';

import * as ActivityLogRepository from '$lib/repositories/activity-log.repository.js';

export async function create(activityLog: ActivityLogCreate) {
	return await ActivityLogRepository.createActivityLog(activityLog);
}

export async function createMany(activityLogs: ActivityLogCreate[]) {
	return await ActivityLogRepository.createActivityLogs(activityLogs);
}

export async function getLastEditedAtByIds(
	targetType: ActivityLogEntity['targetType'],
	targetIds: string[]
): Promise<Map<string, string>> {
	return await ActivityLogRepository.findLastEditedAtByIds(targetType, targetIds);
}
