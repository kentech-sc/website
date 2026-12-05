import type { GameId } from '../types/game.type.js';

export const REACTION_ROUNDS = 5;
export const REACTION_WINDOW_MS = 2000;
export const REACTION_NETWORK_CAP_MS = 500;
export const REACTION_NETWORK_TOLERANCE_MS = 150;
export const COLOR_DURATION_MS = 30_000;
export const COLOR_MAX_ROUNDS = 200;
export const PITCH_DURATION_MS = 30_000;
export const PITCH_MAX_ROUNDS = 200;
export const PITCH_NAMES = [
	'도',
	'도♯',
	'레',
	'레♯',
	'미',
	'파',
	'파♯',
	'솔',
	'솔♯',
	'라',
	'라♯',
	'시'
] as const;
export const GAME_SESSION_MS = 5 * 60_000;

export const GAME_INFO = {
	reaction: {
		title: '순발력',
		description: '수강신청 연습',
		instruction: '수강신청 버튼이 활성화되면 빠르게 클릭하세요.',
		rule: '5회 평균 · 낮은 기록순',
		unit: 'ms'
	},
	color: {
		title: '절대색감',
		description: '색이 다른 타일 찾기',
		instruction: '색깔이 다른 타일 하나를 찾아 클릭하세요.',
		rule: '제한 시간 30초 · 높은 기록순',
		unit: '단계'
	},
	pitch: {
		title: '절대음감',
		description: '음이름·화음 맞히기',
		instruction: '들리는 음의 건반을 모두 클릭하세요.',
		rule: '제한 시간 30초 · 높은 기록순',
		unit: '점'
	},
	recycling: {
		title: '분리배출',
		description: '품목 종류 맞히기',
		instruction: '제시된 품목을 알맞게 분리배출하세요.',
		rule: '제한 시간 30초 · 높은 기록순',
		unit: '점'
	}
} as const;

export function isGameId(value: unknown): value is GameId {
	return typeof value === 'string' && Object.hasOwn(GAME_INFO, value);
}

/** 한국 시간 월요일 00:00을 주간 집계 경계로 사용한다. */
export function getGameWeek(now = new Date()): string {
	const kst = new Date(now.getTime() + 9 * 60 * 60_000);
	const mondayOffset = (kst.getUTCDay() + 6) % 7;
	kst.setUTCDate(kst.getUTCDate() - mondayOffset);
	return kst.toISOString().slice(0, 10);
}

export function getNextGameWeekStart(now = new Date()): string {
	const weekStart = Date.parse(`${getGameWeek(now)}T00:00:00+09:00`);
	return new Date(weekStart + 7 * 24 * 60 * 60_000).toISOString();
}

export function formatGameScore(game: GameId, score: number): string {
	const unit = GAME_INFO[game].unit;
	return game === 'reaction' ? `${score.toLocaleString('ko-KR')} ${unit}` : `${score}${unit}`;
}

export function getReactionDelay(seed: number, round: number): number {
	return 1500 + Math.floor(randomAt(seed, round, 7) * 2500);
}

/** Pitch classes of the white keys (C D E F G A B). */
export const PITCH_NATURALS = [0, 2, 4, 5, 7, 9, 11] as const;
export const PITCH_MAX_NOTES = 5;
/** Rounds spent on each difficulty step before the next one starts. */
const PITCH_ROUNDS_PER_STAGE = 3;

/**
 * Difficulty by cleared rounds: white keys only, then all twelve notes, then chords that grow from
 * two to PITCH_MAX_NOTES simultaneous notes.
 */
export function getPitchStage(round: number): { count: number; naturalOnly: boolean } {
	const step = Math.floor(round / PITCH_ROUNDS_PER_STAGE);
	if (step === 0) return { count: 1, naturalOnly: true };
	return { count: Math.min(PITCH_MAX_NOTES, step), naturalOnly: false };
}

/**
 * MIDI notes played together in a round, between C4 and B5. Each note has a different pitch class,
 * because the answer is the set of pitch classes and ignores octaves. All notes of a round fall
 * inside one octave window that starts on a random note, so chords stay close together.
 */
export function getPitchNotes(seed: number, round: number): number[] {
	const { count, naturalOnly } = getPitchStage(round);
	const classes: number[] = naturalOnly
		? [...PITCH_NATURALS]
		: Array.from(PITCH_NAMES, (_, index) => index);
	const octave = PITCH_NAMES.length;
	// The window [low, low + 11] must fit in C4 (60) .. B5 (83).
	const low = 60 + Math.floor(randomAt(seed, round, 31) * (octave + 1));
	const notes: number[] = [];
	for (let i = 0; i < count; i++) {
		const pick = i + Math.floor(randomAt(seed, round, 11 + i) * (classes.length - i));
		[classes[i], classes[pick]] = [classes[pick], classes[i]];
		notes.push(low + ((classes[i] - low + 120) % octave));
	}
	return notes.sort((a, b) => a - b);
}

export function isPitchChoice(value: unknown): value is number {
	return (
		typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < PITCH_NAMES.length
	);
}

/** A set of distinct pitch classes, as a player selects them on the keyboard. */
export function isPitchChord(value: unknown): value is number[] {
	return (
		Array.isArray(value) &&
		value.length >= 1 &&
		value.length <= PITCH_MAX_NOTES &&
		value.every(isPitchChoice) &&
		new Set(value).size === value.length
	);
}

export function getPitchClass(midiNote: number): number {
	return midiNote % PITCH_NAMES.length;
}

/** Sorted pitch classes of a round's notes: the answer to compare a chord with. */
export function getPitchAnswer(seed: number, round: number): number[] {
	return getPitchNotes(seed, round)
		.map(getPitchClass)
		.sort((a, b) => a - b);
}

export function isSamePitchChord(chosen: readonly number[], answer: readonly number[]): boolean {
	return (
		chosen.length === answer.length &&
		[...chosen].sort((a, b) => a - b).every((value, index) => value === answer[index])
	);
}

function randomAt(seed: number, round: number, salt: number): number {
	let value = (seed ^ Math.imul(round + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>> 0;
	value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
	value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
	return ((value ^ (value >>> 15)) >>> 0) / 4294967296;
}

export function getColorBoard(seed: number, round: number) {
	const side = Math.min(6, 2 + Math.floor(round / 3));
	const hue = Math.floor(randomAt(seed, round, 1) * 360);
	// Fixed lightness and chroma keep the OKLab distance consistent across hues.
	// These values also keep every generated color within the sRGB gamut.
	const lightness = 65;
	const difference = Math.max(2.5, 15 - round * 0.65);
	const direction = randomAt(seed, round, 5) < 0.5 ? -1 : 1;
	return {
		side,
		target: Math.floor(randomAt(seed, round, 4) * side * side),
		base: `oklch(${lightness}% 0.08 ${hue})`,
		accent: `oklch(${(lightness + direction * difference).toFixed(2)}% 0.08 ${hue})`
	};
}

export function isGameRunId(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)
	);
}

export function calculateReactionScore(times: number[]): number | null {
	if (
		times.length !== REACTION_ROUNDS ||
		times.some((time) => !Number.isInteger(time) || time < 0 || time > REACTION_WINDOW_MS)
	)
		return null;
	return Math.round(times.reduce((total, time) => total + time, 0) / REACTION_ROUNDS);
}

export function isSuspiciousReaction(times: number[]): boolean {
	return times.filter((time) => time < 50).length >= REACTION_ROUNDS - 1;
}

/** The server limits how much of its elapsed time can be attributed to network delay. */
export function isValidReactionElapsed(
	measured: number,
	serverElapsed: number,
	roundTrip: number
): boolean {
	return (
		Number.isInteger(measured) &&
		measured >= 0 &&
		measured <= REACTION_WINDOW_MS &&
		measured <= serverElapsed + 2 &&
		Number.isFinite(roundTrip) &&
		roundTrip >= 0 &&
		serverElapsed - measured <=
			Math.min(roundTrip, REACTION_NETWORK_CAP_MS) + REACTION_NETWORK_TOLERANCE_MS
	);
}
