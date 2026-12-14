import type { ActivityLogCreate } from '$lib/types/activity-log.type.js';
import type { EventPlayId, EventTicketId } from '$lib/types/event.type.js';
import type { User, UserId } from '$lib/types/user.type.js';

import * as EventRepository from '$lib/repositories/event.repository.js';
import * as ReviewRepository from '$lib/repositories/review.repository.js';
import { transaction } from '$lib/server/db.js';
import * as ActivityLogService from '$lib/services/activity-log.service.js';
import * as EventService from '$lib/services/event.service.js';
import * as UserService from '$lib/services/user.service.js';
import { getEventPhase, getTicketIssuancePhase, remainingPrizes } from '$lib/shared/event.js';
import { PINBALL_ENGINE_VERSION } from '$lib/shared/pinball/engine.js';

export async function getPinballPage(user: User) {
	const event = await EventService.getCurrentEvent();
	const [block, unusedTickets, activeWin, plays] = await Promise.all([
		EventRepository.findBlock(event.id, user.id),
		EventRepository.countUnusedTickets(event.id, user.id),
		EventRepository.findActiveWin(event.id, user.id),
		EventRepository.findPlaysByUser(event.id, user.id)
	]);
	const nowIso = new Date().toISOString();
	return {
		event: {
			startsAt: event.startsAt,
			endsAt: event.endsAt,
			phase: getEventPhase(event, nowIso),
			ticketIssuanceOpen: getTicketIssuancePhase(event, nowIso) === 'open',
			remainingPrizes: remainingPrizes(event)
		},
		blocked: block !== null,
		unusedTickets,
		activeWin: activeWin
			? { playId: activeWin.id, createdAt: activeWin.createdAt, claimedAt: activeWin.claimedAt }
			: null,
		plays: plays.map((play) => ({
			id: play.id,
			createdAt: play.createdAt,
			outcome: play.outcome,
			// 엔진이 바뀐 기록은 같은 시드로 같은 칸에 떨어진다는 보장이 없어 다시 보기를 막는다.
			seed: play.engineVersion === PINBALL_ENGINE_VERSION ? play.seed : null,
			cancelled: play.cancelledAt !== null
		}))
	};
}

export async function playPinball(user: User) {
	const play = await transaction(() => EventService.play(user, new Date().toISOString()));
	return { playId: play.id, seed: play.seed, outcome: play.outcome };
}

/** `selectedUserId`가 사용자 목록에 없으면 선택하지 않은 것으로 본다. */
export async function getEventAdminPage(user: User, selectedUserId: string | null) {
	const event = await EventService.getManagedEvent(user);
	const [ticketStats, winners, users] = await Promise.all([
		EventRepository.getTicketStats(event.id),
		EventRepository.findWinners(event.id),
		UserService.findUserAdminOptions()
	]);
	const selectedUser = users.find((option) => option.id === selectedUserId) ?? null;
	const winnerUserIds = [...new Set(winners.map(({ play }) => play.userId))];
	const [selectedBlock, selectedTickets, winnerReviews] = await Promise.all([
		selectedUser ? EventRepository.findBlock(event.id, selectedUser.id) : null,
		selectedUser ? EventRepository.findTicketsByUser(event.id, selectedUser.id) : [],
		ReviewRepository.findReviewPreviewsByUsers(winnerUserIds)
	]);
	const userIdToReviews = Map.groupBy(winnerReviews, ({ userId }) => userId);

	return {
		event: {
			startsAt: event.startsAt,
			endsAt: event.endsAt,
			phase: getEventPhase(event, new Date().toISOString()),
			prizeLimit: event.prizeLimit,
			winnerCount: event.winnerCount
		},
		ticketStats,
		winners: winners.map(({ play, ...winner }) => ({
			...winner,
			playId: play.id,
			otherReviews: (userIdToReviews.get(play.userId) ?? [])
				.filter(({ review }) => review.id !== winner.winningReview?.id)
				.map(({ review }) => review),
			createdAt: play.createdAt,
			claimedAt: play.claimedAt,
			cancelledAt: play.cancelledAt,
			cancelReason: play.cancelReason
		})),
		users,
		selectedUser: selectedUser
			? {
					id: selectedUser.id,
					label: `${selectedUser.realName} · @${selectedUser.nickname}`,
					blockReason: selectedBlock?.reason ?? null,
					tickets: selectedTickets.map((ticket) => ({
						id: ticket.id,
						reviewId: ticket.reviewId,
						createdAt: ticket.createdAt,
						usedAt: ticket.usedAt,
						voidedAt: ticket.voidedAt,
						voidReason: ticket.voidReason
					}))
				}
			: null
	};
}

export async function setClaimed(user: User, playId: EventPlayId, claimed: boolean) {
	await transaction(async () => {
		const { before, after } = await EventService.setClaimed(user, playId, claimed);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'edit',
			targetType: 'event-play',
			targetId: after.id,
			cause: 'direct',
			beforeSnapshot: before,
			afterSnapshot: after
		});
	});
}

export async function cancelWin(user: User, playId: EventPlayId, reason: string) {
	await transaction(async () => {
		const { before, after } = await EventService.cancelWin(user, playId, reason);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'edit',
			targetType: 'event-play',
			targetId: after.id,
			cause: 'direct',
			beforeSnapshot: before,
			afterSnapshot: after
		});
	});
}

export async function voidTicket(user: User, ticketId: EventTicketId, reason: string) {
	await transaction(async () => {
		const { before, after } = await EventService.voidTicket(user, ticketId, reason);
		await ActivityLogService.create({
			actorId: user.id,
			action: 'edit',
			targetType: 'event-ticket',
			targetId: after.id,
			cause: 'direct',
			beforeSnapshot: before,
			afterSnapshot: after
		});
	});
}

export async function blockUser(user: User, targetUserId: UserId, reason: string) {
	return await transaction(async () => {
		const { block, voidedTickets } = await EventService.blockUser(user, targetUserId, reason);
		const activityLogs: ActivityLogCreate[] = voidedTickets.map((ticket) => ({
			actorId: user.id,
			action: 'edit',
			targetType: 'event-ticket',
			targetId: ticket.id,
			cause: 'direct',
			// 조건부 UPDATE가 무효 필드가 비어 있던 응모권만 바꿨으므로 이전 값은 비어 있다.
			beforeSnapshot: { ...ticket, voidedAt: null, voidedBy: null, voidReason: null },
			afterSnapshot: ticket
		}));
		if (block) {
			activityLogs.push({
				actorId: user.id,
				action: 'create',
				targetType: 'event-block',
				// 제한은 (이벤트, 사용자) 복합 키라, 이벤트는 스냅샷에 두고 대상은 사용자로 적는다.
				targetId: block.userId,
				cause: 'direct',
				beforeSnapshot: null,
				afterSnapshot: block
			});
		}
		if (activityLogs.length > 0) await ActivityLogService.createMany(activityLogs);
		return { alreadyBlocked: block === null, voidedCount: voidedTickets.length };
	});
}
