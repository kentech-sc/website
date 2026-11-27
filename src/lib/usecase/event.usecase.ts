import type { User } from '$lib/types/user.type.js';

import * as EventRepository from '$lib/repositories/event.repository.js';
import { transaction } from '$lib/server/db.js';
import * as EventService from '$lib/services/event.service.js';
import { getEventPhase, remainingPrizes } from '$lib/shared/event.js';
import { PINBALL_ENGINE_VERSION } from '$lib/shared/pinball/engine.js';

export async function getPinballPage(user: User) {
	const event = await EventService.getCurrentEvent();
	const [block, unusedTickets, activeWin, plays] = await Promise.all([
		EventRepository.findBlock(event.id, user.id),
		EventRepository.countUnusedTickets(event.id, user.id),
		EventRepository.findActiveWin(event.id, user.id),
		EventRepository.findPlaysByUser(event.id, user.id)
	]);
	return {
		event: {
			startsAt: event.startsAt,
			endsAt: event.endsAt,
			phase: getEventPhase(event, new Date().toISOString()),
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
