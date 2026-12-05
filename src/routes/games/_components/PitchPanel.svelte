<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Music2 from '@lucide/svelte/icons/music-2';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import Volume2 from '@lucide/svelte/icons/volume-2';
	import { onDestroy, tick } from 'svelte';

	import { postGame } from './game-api.js';
	import GameFeedback from './GameFeedback.svelte';

	import type { GameSession, PitchPrompt } from '$lib/types/game.type.js';

	import { resolve } from '$app/paths';
	import {
		GAME_INFO,
		getPitchAnswer,
		getPitchNotes,
		getPitchStage,
		isSamePitchChord,
		PITCH_DURATION_MS,
		PITCH_NAMES,
		PITCH_MAX_ROUNDS
	} from '$lib/shared/games.js';
	import { createPitchAudio } from '$lib/shared/pitch.js';

	let {
		canRank,
		personalScore,
		onSaved
	}: {
		canRank: boolean;
		personalScore: number | null;
		onSaved: () => Promise<void>;
	} = $props();

	let phase = $state<'idle' | 'loading' | 'playing' | 'done' | 'stopped'>('idle');
	let wantsPractice = $state(false);
	const practice = $derived(!canRank || wantsPractice);
	const keyCenters = [0.5, 1, 1.5, 2, 2.5, 3.5, 4, 4.5, 5, 5.5, 6, 6.5];
	const previewStartNote = 60; // C4, middle C.
	const resultMessages = [
		'방금 건 볼륨 탓',
		'검은 건반에서 잠깐 멈칫',
		'두 음은 통과',
		'세 음도 통과',
		'네 음까지 통과',
		'완벽한 음감!'
	];
	type FinishReason = 'mistake' | 'timeout' | 'complete';
	let score = $state(0);
	const resultMessage = $derived.by(() => {
		const { count, naturalOnly } = getPitchStage(Math.max(0, score - 1));
		return resultMessages[naturalOnly ? 0 : count];
	});
	let endReason = $state<FinishReason>('timeout');
	let remaining = $state(PITCH_DURATION_MS);
	const playing = $derived(phase === 'playing');
	const timerRemaining = $derived(playing ? remaining : PITCH_DURATION_MS);
	let pending = $state(false);
	let message = $state('');
	let mistake = $state<{ guessed: number[]; correct: number[] }>();
	/** Answer to the question left unanswered when time ran out. */
	let missed = $state<number[]>();
	/** Waiting for the server to reveal the last answer; saving starts right after. */
	let revealing = $state(false);
	/** Keys to pick for the current prompt, and the ones picked so far. */
	let noteCount = $state(1);
	let selected = $state<number[]>([]);
	let saveFeedback = $state<{ tone: 'info' | 'success' | 'error' | 'warn'; title: string }>();
	let piano = $state<HTMLElement>();
	let resultHeading = $state<HTMLHeadingElement>();
	let startButton = $state<HTMLButtonElement>();
	let runId: string | null = null;
	let seed = 0;
	let prompt: PitchPrompt;

	function setPrompt(next: PitchPrompt) {
		prompt = next;
		noteCount = next.count;
		selected = [];
	}

	const noteNames = (classes: number[]) =>
		[...classes]
			.sort((a, b) => a - b)
			.map((index) => PITCH_NAMES[index])
			.join(' ');
	let audioContext: AudioContext | undefined;
	let sound: AudioBuffer | undefined;
	let audio: AudioBufferSourceNode | undefined;
	let previewRequest = 0;
	let previewError = $state('');
	let startedAt = 0;
	let frame = 0;
	let destroyed = false;

	function stopAudio() {
		audio?.stop();
		audio = undefined;
	}

	async function decodeSound(context: AudioContext, encoded: string) {
		const bytes = Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0));
		return await context.decodeAudioData(bytes.buffer);
	}

	function playSound(buffer = sound) {
		if (!audioContext || !buffer) return;
		stopAudio();
		const source = audioContext.createBufferSource();
		source.buffer = buffer;
		source.connect(audioContext.destination);
		source.onended = () => {
			source.disconnect();
			if (audio === source) audio = undefined;
		};
		source.start();
		audio = source;
	}

	async function previewKey(index: number) {
		const request = ++previewRequest;
		const isCurrent = () => !destroyed && phase === 'idle' && request === previewRequest;
		previewError = '';
		try {
			const context = (audioContext ??= new AudioContext());
			if (context.state !== 'running') await context.resume();
			if (!isCurrent()) return;
			const buffer = await decodeSound(context, createPitchAudio([previewStartNote + index]));
			if (isCurrent()) playSound(buffer);
		} catch {
			if (isCurrent()) previewError = '건반 소리를 재생하지 못했습니다.';
		}
	}

	const timeLeft = () => Math.max(0, PITCH_DURATION_MS - (performance.now() - startedAt));

	function updateTimer() {
		if (phase !== 'playing') return;
		remaining = timeLeft();
		if (remaining > 0) frame = requestAnimationFrame(updateTimer);
		else if (!pending) finish('timeout');
	}

	function cancelRun(id = runId) {
		if (id) void postGame({ action: 'cancel', runId: id }, true).catch(() => {});
	}

	onDestroy(() => {
		destroyed = true;
		if (frame) cancelAnimationFrame(frame);
		stopAudio();
		void audioContext?.close().catch(() => {});
		if (phase === 'loading' || phase === 'playing') cancelRun();
	});

	async function stop(reason: string) {
		cancelAnimationFrame(frame);
		stopAudio();
		cancelRun();
		message = reason;
		phase = 'stopped';
		await tick();
		resultHeading?.focus({ preventScroll: true });
	}

	function finish(reason: FinishReason) {
		cancelAnimationFrame(frame);
		stopAudio();
		endReason = reason;
		phase = 'done';
		if (reason === 'timeout') void revealThenSave();
		else if (runId && score > 0) void save();
		void tick().then(() => resultHeading?.focus({ preventScroll: true }));
	}

	async function revealThenSave() {
		const currentRun = runId;
		if (!currentRun) {
			missed = getPitchAnswer(seed, score);
			return;
		}
		revealing = true;
		try {
			// The server stops the run before answering, so this must come before saving.
			const { answer }: { answer: { notes: number[] } | null } = await postGame({
				action: 'reveal',
				runId: currentRun
			});
			if (!destroyed && runId === currentRun && answer) missed = answer.notes;
		} catch {
			// The answer is a courtesy; saving the score matters more.
		} finally {
			revealing = false;
		}
		if (!destroyed && runId === currentRun && score > 0) void save();
	}

	function preparePracticePrompt(): PitchPrompt {
		return {
			token: '',
			count: getPitchStage(score).count,
			audio: createPitchAudio(getPitchNotes(seed, score))
		};
	}

	async function start() {
		if (phase === 'loading' || phase === 'playing' || revealing || saveFeedback?.tone === 'info')
			return;
		phase = 'loading';
		previewRequest++;
		previewError = '';
		stopAudio();
		runId = null;
		score = 0;
		remaining = PITCH_DURATION_MS;
		pending = false;
		message = '';
		mistake = undefined;
		missed = undefined;
		saveFeedback = undefined;
		try {
			const context = (audioContext ??= new AudioContext());
			await context.resume();
			if (destroyed) return;
			if (practice) {
				seed = crypto.getRandomValues(new Uint32Array(1))[0];
				setPrompt(preparePracticePrompt());
			} else {
				const { session }: { session: GameSession } = await postGame({
					action: 'start',
					game: 'pitch'
				});
				if (destroyed) {
					cancelRun(session.id);
					return;
				}
				runId = session.id;
				if (!session.pitch) throw new Error('문제를 불러오지 못했습니다.');
				setPrompt(session.pitch);
			}
			sound = await decodeSound(context, prompt.audio);
			if (destroyed) return;
			playSound();
			startedAt = performance.now();
			phase = 'playing';
			frame = requestAnimationFrame(updateTimer);
			await tick();
			piano?.querySelector('button')?.focus({ preventScroll: true });
		} catch (error) {
			if (!destroyed) await stop(error instanceof Error ? error.message : '게임 시작 실패');
		}
	}

	async function listen() {
		const context = audioContext;
		if (!context || phase !== 'playing' || pending || timeLeft() <= 0) return;
		try {
			if (context.state !== 'running') await context.resume();
			if (!destroyed && phase === 'playing' && !pending && timeLeft() > 0) playSound();
		} catch {
			if (!destroyed && phase === 'playing') await stop('음을 다시 재생하지 못했습니다.');
		}
	}

	async function save() {
		if (!runId || saveFeedback?.tone === 'info') return;
		const currentRun = runId;
		saveFeedback = { tone: 'info', title: '기록 저장 중' };
		try {
			const result = await postGame({ action: 'finish', runId: currentRun });
			if (destroyed) return;
			score = result.score;
			saveFeedback = {
				tone: 'success',
				title: result.improved ? '주간 최고 기록 갱신' : '기록 저장 완료'
			};
		} catch (error) {
			if (!destroyed)
				saveFeedback = {
					tone: 'error',
					title: error instanceof Error ? error.message : '기록 저장 실패'
				};
			return;
		}
		try {
			await onSaved();
		} catch {
			if (!destroyed && phase === 'done' && runId === currentRun) {
				saveFeedback = { tone: 'warn', title: '기록 저장 완료 · 순위 새로고침 필요' };
			}
		}
	}

	function toggleKey(index: number) {
		if (phase !== 'playing' || pending) return;
		selected = selected.includes(index)
			? selected.filter((value) => value !== index)
			: [...selected, index];
		if (selected.length === noteCount) void submit(selected);
	}

	async function submit(chord: number[]) {
		const context = audioContext;
		if (phase !== 'playing' || pending || !context) return;
		if (timeLeft() <= 0) {
			finish('timeout');
			return;
		}
		stopAudio();
		const currentRun = runId;
		pending = true;
		try {
			if (currentRun) {
				const result: {
					cleared: number;
					outcome: 'playing' | FinishReason;
					pitch?: PitchPrompt;
					answer?: number[];
				} = await postGame({
					action: 'pitch-choice',
					runId: currentRun,
					token: prompt.token,
					notes: chord
				});
				if (destroyed || phase !== 'playing' || runId !== currentRun) return;
				score = result.cleared;
				if (result.outcome !== 'playing' || !result.pitch) {
					if (result.answer) mistake = { guessed: chord, correct: result.answer };
					finish(result.outcome === 'playing' ? 'complete' : result.outcome);
					return;
				}
				setPrompt(result.pitch);
			} else {
				const correct = getPitchAnswer(seed, score);
				if (!isSamePitchChord(chord, correct)) {
					mistake = { guessed: chord, correct };
					finish('mistake');
					return;
				}
				if (++score === PITCH_MAX_ROUNDS) {
					finish('complete');
					return;
				}
				setPrompt(preparePracticePrompt());
			}
			if (timeLeft() <= 0) {
				finish('timeout');
				return;
			}
			const nextSound = await decodeSound(context, prompt.audio);
			if (destroyed || phase !== 'playing' || runId !== currentRun) return;
			if (timeLeft() <= 0) finish('timeout');
			else {
				sound = nextSound;
				playSound();
			}
		} catch (error) {
			if (!destroyed && phase === 'playing' && runId === currentRun) {
				await stop(error instanceof Error ? error.message : '선택 처리 실패');
			}
			return;
		} finally {
			if (runId === currentRun) pending = false;
		}
	}

	async function reset() {
		phase = 'idle';
		await tick();
		startButton?.focus({ preventScroll: true });
	}
</script>

<section class="game-panel module" aria-labelledby="pitch-title">
	<header class="game-heading-title">
		<span class="game-symbol"><Music2 size="1.2rem" aria-hidden="true" /></span>
		<div>
			<h2 id="pitch-title">{GAME_INFO.pitch.title}</h2>
			<p>{GAME_INFO.pitch.rule}</p>
		</div>
	</header>

	{#if phase === 'done' || phase === 'stopped'}
		<div class="pitch-result">
			<h3 bind:this={resultHeading} tabindex="-1">
				{phase === 'done' ? `${score}점` : '게임 중단'}
			</h3>
			{#if phase === 'stopped'}
				<GameFeedback tone="warn" title={message} />
			{:else}
				<p><strong>{resultMessage}</strong></p>
				<p class="game-instruction">
					{endReason === 'mistake'
						? '오답 선택으로 종료'
						: endReason === 'timeout'
							? '제한 시간 종료'
							: '전 단계 완료'}
				</p>
				{#if mistake}<p class="game-instruction">
						정답 <strong>{noteNames(mistake.correct)}</strong> · 선택
						{noteNames(mistake.guessed)}
					</p>{/if}
				{#if missed}<p class="game-instruction">
						마지막 문제 정답 <strong>{noteNames(missed)}</strong>
					</p>{/if}
				{#if personalScore !== null}<p class="game-instruction">
						내 역대 최고 {personalScore}점
					</p>{/if}
				{#if saveFeedback}
					{#snippet retry()}
						<button class="ui-button is-secondary is-compact" onclick={save}>기록 다시 저장</button>
					{/snippet}
					<GameFeedback
						tone={saveFeedback.tone}
						title={saveFeedback.title}
						busy={saveFeedback.tone === 'info'}
						actions={saveFeedback.tone === 'error' ? retry : undefined}
					/>
				{:else if practice || score === 0}
					<GameFeedback
						tone="info"
						title={practice ? '연습 기록' : '0점 기록'}
						description="순위 미반영"
					/>
				{/if}
			{/if}
			<div class="result-actions">
				<button
					class="ui-button is-secondary"
					onclick={reset}
					disabled={revealing || saveFeedback?.tone === 'info'}>돌아가기</button
				>
				<button
					class="ui-button is-primary"
					onclick={start}
					disabled={revealing || saveFeedback?.tone === 'info'}
				>
					<RotateCcw size="0.9rem" aria-hidden="true" />다시 도전
				</button>
			</div>
		</div>
	{:else}
		<div class="play-timer">
			<div class="play-meta">
				<span aria-live="polite"
					>{playing ? score : 0}점{playing && noteCount > 1
						? ` · ${noteCount}음 중 ${selected.length}개 선택`
						: ''}</span
				>
				<strong>{(timerRemaining / 1000).toFixed(1)}초</strong>
			</div>
			<div
				class="game-progress"
				role="progressbar"
				aria-label="남은 시간"
				aria-valuenow={Math.ceil(timerRemaining / 1000)}
				aria-valuemin={0}
				aria-valuemax={PITCH_DURATION_MS / 1000}
			>
				<span style:width={`${(timerRemaining / PITCH_DURATION_MS) * 100}%`}></span>
			</div>
		</div>
		{#if phase === 'idle'}
			<p class="game-instruction">시작 전에 건반을 눌러 각 음을 들어보세요.</p>
		{/if}
		<div bind:this={piano} class="pitch-piano" role="group" aria-label="피아노 건반">
			{#each PITCH_NAMES as name, index (name)}
				<button
					class="pitch-key"
					class:sharp={name.endsWith('♯')}
					class:selected={playing && selected.includes(index)}
					style:left={`${(keyCenters[index] / 7) * 100}%`}
					type="button"
					aria-disabled={phase === 'loading' || (playing && (pending || remaining === 0))}
					aria-pressed={playing && noteCount > 1 ? selected.includes(index) : undefined}
					onclick={(event) => {
						if (!event.isTrusted) return;
						if (phase === 'idle') void previewKey(index);
						else toggleKey(index);
					}}
				>
					{name}
				</button>
			{/each}
		</div>
		{#if phase === 'idle' && previewError}
			<GameFeedback tone="warn" title={previewError} />
		{/if}
		{#if playing}
			<div class="pitch-actions">
				<button
					class="ui-button is-secondary"
					onclick={listen}
					disabled={pending || remaining === 0}
				>
					<Volume2 size="1rem" aria-hidden="true" />다시 듣기
				</button>
				<button
					class="ui-button cancel-game"
					onclick={() => stop('이번 기록은 저장되지 않았습니다.')}>중단</button
				>
			</div>
		{:else}
			<div class="pitch-controls">
				{#if canRank}
					<label class="practice-option">
						<input type="checkbox" bind:checked={wantsPractice} disabled={phase === 'loading'} />
						연습 모드 (기록 미등록)
					</label>
				{:else}
					<p class="signin-note">기록 등록은 <a href={resolve('/signin')}>로그인</a> 후 가능</p>
				{/if}
				<button
					bind:this={startButton}
					class="ui-button is-primary game-start"
					onclick={start}
					disabled={phase === 'loading'}
				>
					{phase === 'loading' ? '준비 중…' : '시작'}<ArrowRight size="0.9rem" aria-hidden="true" />
				</button>
			</div>
		{/if}
	{/if}
	{#if phase === 'idle' || phase === 'loading'}
		<p class="game-instruction">{GAME_INFO.pitch.instruction}</p>
	{/if}
</section>

<style lang="scss">
	@use './game-panel-common.scss';

	.pitch-piano {
		--white-key-width: calc(100% / 7);
		position: relative;
		height: clamp(9rem, 26vw, 13rem);
		user-select: none;
	}
	.pitch-key {
		display: flex;
		position: absolute;
		top: 0;
		justify-content: center;
		align-items: flex-end;
		translate: -50% 0;
		transition:
			background-color 120ms,
			border-color 120ms,
			color 120ms,
			box-shadow 120ms;
		cursor: pointer;
		box-shadow: inset 0 -0.4rem 0 oklch(0 0 0 / 6%);
		border: var(--control-border-width) solid var(--gray-border);
		border-radius: 0 0 0.55rem 0.55rem;
		background: var(--white);
		padding: 0 0 0.8rem;
		width: calc(var(--white-key-width) + var(--control-border-width));
		height: 100%;
		touch-action: manipulation;
		color: var(--gray-text);
		font-weight: 600;
		font-size: clamp(0.72rem, 2.6vw, 0.9rem);
		white-space: nowrap;
	}
	.pitch-key.sharp {
		z-index: 1;
		box-shadow: inset 0 -0.3rem 0 oklch(1 0 0 / 14%);
		border-color: var(--text);
		border-radius: 0 0 0.35rem 0.35rem;
		background: var(--text);
		padding-bottom: 0.55rem;
		width: calc(var(--white-key-width) * 0.62);
		height: 62%;
		color: var(--white);
		font-size: clamp(0.58rem, 2.1vw, 0.76rem);
		letter-spacing: -0.03em;
	}
	@media (hover: hover) {
		/* White keys overlap their neighbours by one border width, so only fill colours change. */
		.pitch-key:not([aria-disabled='true']):not(.selected):hover {
			background: var(--secondary-bg);
			color: var(--secondary);
		}
		.pitch-key.sharp:not([aria-disabled='true']):not(.selected):hover {
			border-color: var(--secondary);
			background: var(--secondary);
			color: var(--white);
		}
	}
	.pitch-key:not([aria-disabled='true']):active {
		box-shadow: none;
		background: var(--secondary);
		color: var(--white);
	}
	.pitch-key.sharp:not([aria-disabled='true']):active {
		border-color: var(--tertiary);
		background: var(--tertiary);
	}
	.pitch-key.selected,
	.pitch-key.selected:hover {
		box-shadow: none;
		background: var(--secondary);
		color: var(--white);
	}
	.pitch-key.sharp.selected,
	.pitch-key.sharp.selected:hover {
		border-color: var(--tertiary);
		background: var(--tertiary);
	}
	.pitch-key:focus-visible {
		outline: 2px solid var(--secondary);
		outline-offset: -4px;
	}
	.pitch-key[aria-disabled='true'],
	.pitch-key[aria-disabled='true']:hover {
		cursor: default;
		background: var(--white);
	}
	.pitch-key.sharp[aria-disabled='true'],
	.pitch-key.sharp[aria-disabled='true']:hover {
		background: var(--text);
	}
	.pitch-actions {
		display: flex;
		justify-content: space-between;
		gap: 0.6rem;
	}
	.pitch-controls {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 0.6rem;
	}
	.pitch-result {
		display: grid;
		justify-items: center;
		gap: 0.8rem;
		padding-block: 1.5rem;
		text-align: center;
	}
	.game-instruction {
		font-size: 0.8rem;
	}
</style>
