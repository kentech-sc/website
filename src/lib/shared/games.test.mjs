import assert from 'node:assert/strict';
import test from 'node:test';

import {
	calculateReactionScore,
	getColorBoard,
	getGameWeek,
	getNextGameWeekStart,
	getPitchAnswer,
	getPitchClass,
	getPitchNotes,
	getPitchStage,
	getReactionDelay,
	isPitchChoice,
	isPitchChord,
	isSamePitchChord,
	PITCH_MAX_NOTES,
	PITCH_NATURALS,
	isSuspiciousReaction,
	isValidReactionElapsed
} from './games.ts';
import { createPitchAudio } from './pitch.ts';
import {
	getRecyclingAnswer,
	gradeRecyclingChoice,
	isRecyclingChoice,
	RECYCLING_BINS,
	RECYCLING_ITEMS
} from './recycling.ts';

const SEED = 190121;

test('절대음감 문제는 두 옥타브에서 고르고 같은 음이름으로 채점한다', () => {
	assert.equal(getPitchClass(60), getPitchClass(72));
	assert.equal(isPitchChoice(12), false);
	assert.equal(isPitchChoice(1.5), false);
	for (let seed = 1; seed < 40; seed++) {
		for (let round = 0; round < 24; round++) {
			const notes = getPitchNotes(seed, round);
			const classes = notes.map(getPitchClass);
			assert.ok(notes.every((note) => note >= 60 && note < 84));
			assert.equal(new Set(classes).size, notes.length, '같은 음이름은 겹치지 않음');
			assert.equal(notes.length, getPitchStage(round).count);
			assert.ok(isPitchChord(getPitchAnswer(seed, round)));
			assert.ok(notes.at(-1) - notes[0] < 12, '여러 음은 한 옥타브 안');
		}
	}
	const used = new Set();
	for (let seed = 1; seed < 3000; seed++) for (const note of getPitchNotes(seed, 4)) used.add(note);
	assert.equal(used.size, 24, '두 옥타브의 모든 음이 나올 수 있음');
});

test('절대음감은 흰 건반, 반음, 2음부터 5음까지 차례로 어려워진다', () => {
	const counts = Array.from({ length: 21 }, (_, round) => getPitchStage(round).count);
	assert.deepEqual(counts, [1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 5, 5]);
	assert.equal(getPitchStage(200).count, PITCH_MAX_NOTES);
	for (let seed = 1; seed < 200; seed++) {
		for (const round of [0, 1, 2]) {
			const [note] = getPitchNotes(seed, round);
			assert.ok(PITCH_NATURALS.includes(getPitchClass(note)), '처음에는 흰 건반만');
		}
	}
	const later = Array.from({ length: 300 }, (_, seed) => getPitchNotes(seed, 3)[0]);
	assert.ok(
		later.some((note) => !PITCH_NATURALS.includes(getPitchClass(note))),
		'이후 반음 포함'
	);
});

test('절대음감 화음은 순서와 관계없이 같은 음이름 집합이면 정답이다', () => {
	assert.ok(isSamePitchChord([7, 0, 4], [0, 4, 7]));
	assert.equal(isSamePitchChord([0, 4], [0, 4, 7]), false);
	assert.equal(isSamePitchChord([0, 5, 7], [0, 4, 7]), false);
	assert.equal(isPitchChord([0, 0]), false);
	assert.equal(isPitchChord([]), false);
	assert.equal(isPitchChord([0, 1, 2, 3, 4, 5]), false);
	assert.equal(isPitchChord('0'), false);
});

test('절대음감 오디오는 A4를 440Hz로 재생하는 PCM WAV다', () => {
	const wav = Buffer.from(createPitchAudio([69]), 'base64');
	assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
	assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
	assert.equal(wav.readUInt32LE(40), wav.length - 44);
	const sampleRate = wav.readUInt32LE(24);
	const sampleCount = Math.min((wav.length - 44) / 2, sampleRate / 2);
	// Goertzel power at one frequency over the first half second.
	const power = (frequency) => {
		const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / sampleRate);
		let previous = 0;
		let beforePrevious = 0;
		for (let i = 0; i < sampleCount; i++) {
			const current = wav.readInt16LE(44 + 2 * i) + coefficient * previous - beforePrevious;
			beforePrevious = previous;
			previous = current;
		}
		return previous ** 2 + beforePrevious ** 2 - coefficient * previous * beforePrevious;
	};
	const fundamental = power(440);
	for (const other of [220, 415.3, 466.16, 880]) {
		assert.ok(fundamental > power(other) * 2, `440Hz가 ${other}Hz보다 강해야 함`);
	}
});

test('절대음감 오디오는 같은 음이어도 매번 다른 바이트로 만든다', () => {
	const samples = new Set(Array.from({ length: 5 }, () => createPitchAudio([60])));
	assert.equal(samples.size, 5);
});

test('절대음감 화음 오디오에는 각 음이 모두 들어 있다', () => {
	const wav = Buffer.from(createPitchAudio([60, 64, 67]), 'base64');
	const sampleRate = wav.readUInt32LE(24);
	const sampleCount = Math.min((wav.length - 44) / 2, sampleRate / 2);
	const power = (frequency) => {
		const coefficient = 2 * Math.cos((2 * Math.PI * frequency) / sampleRate);
		let previous = 0;
		let beforePrevious = 0;
		for (let i = 0; i < sampleCount; i++) {
			const current = wav.readInt16LE(44 + 2 * i) + coefficient * previous - beforePrevious;
			beforePrevious = previous;
			previous = current;
		}
		return previous ** 2 + beforePrevious ** 2 - coefficient * previous * beforePrevious;
	};
	const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
	const missing = Math.max(power(hz(62)), power(hz(65)), power(hz(69)));
	for (const note of [60, 64, 67]) assert.ok(power(hz(note)) > missing * 4, `${note} 포함`);
});

test('시간 초과 때 알려 주는 분리배출 정답은 실제 채점과 같은 분류다', () => {
	for (const item of RECYCLING_ITEMS) {
		const { bin, label } = getRecyclingAnswer(item);
		assert.equal(gradeRecyclingChoice(item, bin).scoreDelta, 1, item[0]);
		assert.ok(label.length > 0);
	}
	assert.deepEqual(getRecyclingAnswer(['우유팩', 'carton', '종이팩']), {
		bin: 'other',
		label: '종이팩'
	});
	assert.deepEqual(getRecyclingAnswer(['음료 캔', 'can']), { bin: 'can', label: '금속류' });
});

test('종이팩과 무색 페트병은 기타가 정답이고 각각의 대체 분류는 감점하지 않는다', () => {
	for (const [expected, fallback] of [
		['carton', 'paper'],
		['clearPet', 'plastic']
	]) {
		assert.ok(RECYCLING_BINS.every(({ id }) => id !== expected));
		const item = [expected, expected];
		for (const { id } of RECYCLING_BINS) {
			const scoreDelta = id === 'other' ? 1 : id === fallback ? 0 : -1;
			assert.deepEqual(gradeRecyclingChoice(item, id), { correctBin: 'other', scoreDelta });
		}
		assert.ok(isRecyclingChoice(expected));
		assert.deepEqual(gradeRecyclingChoice(item, expected), {
			correctBin: expected,
			scoreDelta: 1
		});
	}
	assert.deepEqual(gradeRecyclingChoice(['건전지', 'other'], 'paper'), {
		correctBin: 'other',
		scoreDelta: -1
	});
	assert.deepEqual(gradeRecyclingChoice(['PET 트레이', 'plastic'], 'other'), {
		correctBin: 'plastic',
		scoreDelta: -1
	});
});

test('대체 분류는 지정한 품목에서만 0점이고 일반 오답은 감점한다', () => {
	const riceContainer = RECYCLING_ITEMS.find(([name]) => name === '즉석밥 용기');
	assert.ok(riceContainer);
	const storedItem = JSON.parse(JSON.stringify(riceContainer));
	for (const { id } of RECYCLING_BINS) {
		const scoreDelta = id === 'plastic' ? 1 : id === 'trash' ? 0 : -1;
		assert.deepEqual(gradeRecyclingChoice(storedItem, id), { correctBin: 'plastic', scoreDelta });
	}
	const scissors = RECYCLING_ITEMS.find(([name]) => name === '전체가 금속인 가위');
	assert.ok(scissors);
	assert.deepEqual(gradeRecyclingChoice(scissors, 'other'), { correctBin: 'can', scoreDelta: -1 });
	assert.deepEqual(gradeRecyclingChoice(['스티로폼 상자', 'styrofoam'], 'other'), {
		correctBin: 'other',
		scoreDelta: 1
	});
});

test('수강신청 버튼 대기 시간은 판과 라운드에 따라 달라진다', () => {
	const delays = Array.from({ length: 5 }, (_, round) => getReactionDelay(SEED, round));
	assert.ok(delays.every((delay) => delay >= 1500 && delay < 4000));
	assert.ok(new Set(delays).size > 1);
	assert.notEqual(getReactionDelay(SEED + 1, 0), delays[0]);
});

test('주간 기록은 한국 시간 월요일 자정에 전환한다', () => {
	assert.equal(getGameWeek(new Date('2026-11-01T14:59:59Z')), '2026-10-26');
	assert.equal(getGameWeek(new Date('2026-11-01T15:00:00Z')), '2026-11-02');
	assert.equal(getGameWeek(new Date('2026-11-03T01:00:00Z')), '2026-11-02');
	assert.equal(getGameWeek(new Date('2027-01-01T00:00:00Z')), '2026-12-28');
});

test('다음 초기화 시각은 한국 시간 월요일 00:00이다', () => {
	assert.equal(getNextGameWeekStart(new Date('2026-11-01T14:59:59Z')), '2026-11-01T15:00:00.000Z');
	assert.equal(getNextGameWeekStart(new Date('2026-11-01T15:00:00Z')), '2026-11-08T15:00:00.000Z');
	assert.equal(getNextGameWeekStart(new Date('2026-11-03T01:00:00Z')), '2026-11-08T15:00:00.000Z');
	assert.equal(getNextGameWeekStart(new Date('2027-01-01T00:00:00Z')), '2027-01-03T15:00:00.000Z');
});

test('순발력은 80ms 미만도 집계하고 5회가 아니거나 범위를 벗어난 측정은 거부한다', () => {
	assert.equal(calculateReactionScore([180, 220, 250, 280, 300]), 246);
	assert.equal(calculateReactionScore([0, 42, 79, 80, 99]), 60);
	assert.equal(calculateReactionScore([0, 0, 0, 0, 0]), 0);
	assert.equal(calculateReactionScore([180, 220]), null);
	assert.equal(calculateReactionScore([-1, 220, 250, 280, 300]), null);
	assert.equal(calculateReactionScore([180, 220, 250, 280, 2001]), null);
});

test('타일 위치는 범위 안에서 달라지고 서버와 클라이언트에 같은 보드가 만들어진다', () => {
	const targets = new Set();
	for (let round = 0; round < 100; round++) {
		const board = getColorBoard(SEED, round);
		assert.deepEqual(board, getColorBoard(SEED, round));
		assert.ok(board.target >= 0 && board.target < board.side ** 2);
		assert.ok(board.side >= 2 && board.side <= 6);
		assert.notEqual(board.base, board.accent);
		targets.add(board.target);
	}
	assert.ok(targets.size > 10);
});

test('정답 타일은 무작위로 밝거나 어둡고, 같은 단계에서 명도 차이의 크기는 일정하다', () => {
	const lightnessDeltaAt = (seed, round) => {
		const { base, accent } = getColorBoard(seed, round);
		const pattern = /^oklch\(([\d.]+)% 0\.08 (\d+)\)$/;
		const baseMatch = base.match(pattern);
		const accentMatch = accent.match(pattern);
		assert.ok(baseMatch && accentMatch);
		assert.equal(baseMatch[2], accentMatch[2]);
		return Math.round((Number(accentMatch[1]) - Number(baseMatch[1])) * 100) / 100;
	};
	for (const round of [0, 5, 19, 20, 100]) {
		const difference = Math.abs(lightnessDeltaAt(0, round));
		const deltas = new Set(Array.from({ length: 100 }, (_, seed) => lightnessDeltaAt(seed, round)));
		assert.deepEqual(deltas, new Set([-difference, difference]));
	}
	const differenceAt = (round) => Math.abs(lightnessDeltaAt(0, round));
	assert.ok(differenceAt(0) > differenceAt(5));
	assert.ok(differenceAt(5) > differenceAt(20));
	assert.equal(differenceAt(20), differenceAt(100));
});

test('순발력에서 한 번의 빠른 입력은 허용하고 반복되는 초고속 입력을 감지한다', () => {
	assert.equal(isSuspiciousReaction([16, 220, 250, 280, 300]), false);
	assert.equal(isSuspiciousReaction([60, 65, 72, 75, 79]), false);
	assert.equal(isSuspiciousReaction([16, 7, 3, 4, 200]), true);
});

test('반응 시간은 통신 지연을 빼고 서버 시간과 유효 범위로 검증한다', () => {
	assert.equal(isValidReactionElapsed(200, 260, 40), true);
	assert.equal(isValidReactionElapsed(200, 391, 40), false);
	assert.equal(isValidReactionElapsed(200, 850, 5000), true);
	assert.equal(isValidReactionElapsed(200, 851, 5000), false);
	assert.equal(isValidReactionElapsed(2000, 2000, 40), true);
	assert.equal(isValidReactionElapsed(201, 198, 40), false);
	assert.equal(isValidReactionElapsed(200, 220, -1), false);
	for (const invalid of [-1, 2001, 1.5, NaN, Infinity]) {
		assert.equal(isValidReactionElapsed(invalid, 3000, 40), false);
	}
});
