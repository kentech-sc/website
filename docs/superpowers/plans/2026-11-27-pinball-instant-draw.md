# 핀볼 즉석 당첨 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 강의평가 1건 → 응모권 1장 → 핀볼 1회 도전으로 즉시 50% 당첨/꽝을 정하는 학기말 이벤트를 사이트에 붙인다.

**Architecture:** 결과는 서버가 `node:crypto`로 먼저 정하고, 미리 찾아 둔 시드 목록에서 그 결과의 시드를 골라 내려준다. 브라우저는 같은 결정적 엔진으로 공 하나를 재생만 한다. 응모권 발급은 `ReviewUsecase.createReview` 트랜잭션 안에서, 도전은 `EventUsecase.playPinball` 트랜잭션 하나에서 처리하고, 동시성은 조건부 `UPDATE … RETURNING`과 부분 unique 인덱스로 막는다.

**Tech Stack:** SvelteKit 2, Svelte 5 runes, TypeScript, Drizzle ORM + Postgres(`app` schema), `node --test`, SCSS.

**Spec:** [`docs/superpowers/specs/2026-11-27-pinball-instant-draw-design.md`](../specs/2026-11-27-pinball-instant-draw-design.md). 물리 규칙·시각 방향 중 스펙이 바꾸지 않은 것은 [`2026-11-22-pinball-draw-design.md`](../specs/2026-11-22-pinball-draw-design.md)를 따른다.

## Global Constraints

- 기간: `2026-12-01T00:00:00+09:00` 이상, `2026-12-08T18:00:00+09:00` 미만. 상품 `prize_limit = 20`. 이벤트 slug `'2026-fall-review'`.
- 당첨 확률 정확히 50%: `crypto.randomInt(2)`. 시드 선택도 `crypto.randomInt`. 엔진 안에서는 `Math.random`을 쓰지 않는다(렌더러의 꽃가루 연출만 예외).
- 결승 칸 5개, 같은 폭, 칸 번호 0부터. `0·2·4 = 'win'`, `1·3 = 'lose'`(화면의 1·3·5번 칸이 당첨).
- 시드 목록: 결과별 `SEED_POOL_SIZE = 10`. 당첨 시드는 칸 0·2·4에 4·3·3개, 꽝 시드는 칸 1·3에 5·5개.
- 결정적 물리: `+ − × ÷`와 `Math.sqrt`만, `DT = 1/120`, mulberry32 + FNV-1a 시드. 공 하나의 도착 시간은 중간값 약 10초, 95%가 20초(2,400 step) 안. 시간 상한 `MAX_STEPS = 120 * 30`.
- 클라이언트 → 서버 도전 요청에는 결과·시드·칸 필드가 없다. 서버는 formData를 읽지 않는다.
- 계층: server entry → `usecase` → `services` → `repositories`. `rules`는 `RuleResult`만 반환. 트랜잭션은 usecase만 연다.
- 동시성은 unique 제약과 조건부 `UPDATE … RETURNING`으로 막는다. 날짜는 경계 밖으로 ISO string(`isoTimestamp`)으로 내보낸다.
- 관리 권한 `event.manage`는 `UserGroup.Dev`에만 준다.
- 색은 `var(--…)` 토큰만, 단위는 rem, 간격 0.2rem 단위, 글자 크기·radius 0.1rem 단위. 당첨 칸 `--tertiary-bg`, 꽝 칸 `--gray-bg`. `prefers-reduced-motion`이면 꽃가루를 끈다.
- 테스트가 import하는 `.ts`는 `$lib/...`를 `import type`으로만 쓴다. 새 `*.test.mjs`는 `package.json` `test` 스크립트에 경로를 공백으로 구분해 추가한다.
- `npm run db:migrate`는 사용자 확인 없이 실행하지 않는다(운영 DB일 수 있음).
- 커밋: 한국어 메시지, `feat:`·`fix:`·`design:`·`refactor:`·`chore:` 접두어. `Co-Authored-By` 트레일러를 붙이지 않고, `--no-verify`를 쓰지 않는다.
- 각 Task 마무리: `npm run check` → `npm test` → `npm run lint`가 모두 통과해야 한다(PowerShell에서 실행).

## Review Focus

1. **같은 사람이 두 탭에서 동시에 도전**(응모권 2장): 둘 다 당첨으로 정해지면 하나는 부분 unique 인덱스 위반이 난다. 사용자는 500이 아니라 "이미 당첨되었습니다"를 봐야 하고, 응모권은 되돌아가야 한다 → Task 6 "unique 위반 변환" 단계, Task 9 수동 확인.
2. **20번째 당첨 경쟁**: `winner_count = 19`에서 두 사람이 동시에 당첨으로 정해지면, 하나는 "선착순이 마감되었습니다"를 보고 응모권이 그대로 남아야 한다 → Task 9 수동 확인.
3. **기간 경계**: 11/30 23:59:59 KST에 쓴 평가에는 응모권이 없고, 12/8 18:00:00 정각의 도전은 거부된다 → Task 4 테스트.
4. **재생 중 새로 고침·뒤로 가기**: 결과는 이미 저장됐으므로, 다시 들어오면 내 도전 기록에 그 결과가 있고 응모권 수는 줄어 있어야 한다 → Task 7 브라우저 확인.
5. **브라우저가 다른 칸에 떨어뜨림**(Safari 등의 부동소수점 차이): 화면은 서버 결과를 보여 주고 Sentry에 남긴다 → Task 7 `handleLand` 단계, Task 9 Safari 확인.

---

### Task 0: 작업 브랜치

- [ ] **Step 1:** `git fetch`를 한다. 현재 브랜치 `feat/when2meet`에는 커밋하지 않은 핀볼 파일이 있다:
  - `src/lib/shared/pinball/`, `src/lib/shared/hash*`, `src/lib/client/css-color.ts`, `src/routes/events/`, `docs/superpowers/`
  - `README.md`·`package.json`·`src/hooks.server.ts`의 변경

  사용자에게 기준 브랜치를 확인한 뒤(기본 제안: `origin/dev`), `git switch -c feat/review-event-pinball <기준>`으로 작업 트리를 그대로 가져간다. 충돌하면 멈추고 사용자에게 알린다.

---

### Task 1: 공 하나·5칸 엔진

**Files:**

- Modify: `src/lib/shared/pinball/engine.ts` (공 여러 개·순위·checksum 제거, 짧은 맵, 결승 칸)
- Modify: `src/lib/shared/pinball/engine.test.mjs` (전부 다시 씀)

**Interfaces:**

- Produces:
  - `export type PinballOutcome = 'win' | 'lose'`
  - `export const DT = 1 / 120`, `WORLD_W = 480`, `FINISH_Y: number`, `SLOT_COUNT = 5`, `MAX_STEPS = 120 * 30`, `PINBALL_ENGINE_VERSION = 1`
  - `export type Ball = { x: number; y: number; vx: number; vy: number; r: number; still: number }`
  - `export type PinballSim = { seed: string; t: number; ball: Ball; map: PinballMap; over: boolean; slot: number | null; timeout: boolean }` (`Peg`·`Segment`·`Paddle`·`PinballMap`는 지금 형태 유지)
  - `export function createSim(seed: string): PinballSim`
  - `export function step(sim: PinballSim): void`
  - `export function slotAt(x: number): number` → `0..4`. `x`를 `[0, WORLD_W)`로 자른 뒤 `Math.floor(x / (WORLD_W / SLOT_COUNT))`.
  - `export function slotOutcome(slot: number): PinballOutcome` → 짝수면 `'win'`
  - `export function runHeadless(seed: string): { slot: number | null; steps: number; timeout: boolean }`
  - `export function paddleEnds(p: Paddle)` (그대로)

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`engine.test.mjs`)

```js
test('칸 번호를 결과로 바꾼다', () => {
	assert.deepEqual([0, 1, 2, 3, 4].map(slotOutcome), ['win', 'lose', 'win', 'lose', 'win']);
	assert.equal(slotAt(0), 0);
	assert.equal(slotAt(WORLD_W / 5 - 0.01), 0);
	assert.equal(slotAt(WORLD_W / 5), 1);
	assert.equal(slotAt(WORLD_W), 4);
	assert.equal(slotAt(-3), 0);
});

test('같은 시드면 같은 칸·같은 스텝', () => {
	assert.deepEqual(runHeadless('kentech-2026-fall'), runHeadless('kentech-2026-fall'));
});

test('한 단계씩 재생해도 한 번에 계산한 결과와 같다', () => {
	const sim = createSim('replay');
	while (!sim.over) step(sim);
	assert.deepEqual({ slot: sim.slot, steps: sim.t, timeout: sim.timeout }, runHeadless('replay'));
});

test('무작위 시드 200개가 모두 시간 상한 안에 결승에 닿고 중간값이 8~12초, 95%가 20초 안이다', () => {
	const runs = Array.from({ length: 200 }, (_, i) => runHeadless(`s${i}`));
	assert.ok(runs.every((r) => !r.timeout && r.slot !== null));
	const secs = runs.map((r) => r.steps * DT).toSorted((a, b) => a - b);
	assert.ok(secs[100] >= 8 && secs[100] <= 12, `median ${secs[100]}`);
	assert.ok(secs[189] <= 20, `p95 ${secs[189]}`);
});

test('어느 칸도 자연 도착 비율이 10% 미만이 아니다', () => {
	const counts = [0, 0, 0, 0, 0];
	for (let i = 0; i < 500; i++) counts[runHeadless(`d${i}`).slot]++;
	assert.ok(
		counts.every((c) => c >= 50),
		counts.join(',')
	);
});
```

- [ ] **Step 2:** `node --test src/lib/shared/pinball/engine.test.mjs` → import 오류 또는 실패로 FAIL.

- [ ] **Step 3: 엔진을 고친다.**
  - `createSim(seed)`: 공 하나, 반지름 9.
    - 출발 위치: `x = 40 + rand() * (WORLD_W - 80)`, `y`는 게이트 위, `vx = (rand() - 0.5) * 20`.
    - 지운다: 응모권 섞기, 공끼리 충돌(`collideBalls`), `finished`, `checksum`, `minSpawnY`.
  - `buildMap()`: 이전 부품(풍차 `paddle`, `pegField`, 범퍼, 지그재그 경사로)으로 짧게 다시 짠다.
    - 출구 깔때기와 큰 회전 막대 2개는 지운다. 가운데 한 구멍으로 모으면 칸이 의미가 없다.
    - 맵은 좌우 대칭으로 둔다.
  - 결승 칸: `x = WORLD_W / 5 * k`(k = 1..4) 위치에 칸막이 선분을 둔다. 선분은 `FINISH_Y - 40`부터 `FINISH_Y + 80`까지.
  - `step`:
    - 공이 처음 `FINISH_Y`를 넘는 step에서 `sim.slot = slotAt(ball.x)`, `sim.over = true`.
    - `sim.t >= MAX_STEPS`가 되면 `sim.timeout = true`, `sim.slot = null`, `sim.over = true`.
    - 멈춤 방지 규칙은 공 하나 기준으로 유지한다. 미는 방향은 `sim.t`의 짝홀로 정한다.
  - 맵 수치는 Step 1의 시간·분포 테스트가 통과할 때까지 조정한다.

- [ ] **Step 4: 고정값 테스트를 더한다.** 조정이 끝나면 `runHeadless('kentech-2026-fall')`와 `runHeadless('seed-b')`의 실제 `{slot, steps}`를 찍어 아래처럼 고정한다. 물리 규칙이 바뀌면 깨지게 하는 지문이다.

```js
// 물리를 바꾸면 이 값과 PINBALL_ENGINE_VERSION, seed-pool.ts 를 함께 바꾼다.
test('고정 시드의 결과 지문', () => {
	assert.deepEqual(runHeadless('kentech-2026-fall'), { slot: /*찍은 값*/, steps: /*찍은 값*/, timeout: false });
	assert.deepEqual(runHeadless('seed-b'), { slot: /*찍은 값*/, steps: /*찍은 값*/, timeout: false });
});
```

- [ ] **Step 5:** `node --test src/lib/shared/pinball/engine.test.mjs` → PASS.
  - 렌더러·보드가 옛 API를 쓰므로 `npm run check`는 Task 3까지 깨질 수 있다.
  - 커밋은 Task 3에서 함께 한다.

---

### Task 2: 시드 목록

**Files:**

- Create: `scripts/find-pinball-seeds.mjs`
- Create: `src/lib/shared/pinball/seed-pool.ts`
- Create: `src/lib/shared/pinball/seed-pool.test.mjs`
- Modify: `package.json`
  - `test`에 `src/lib/shared/pinball/seed-pool.test.mjs`를 추가한다.
  - 스크립트 `"pinball:seeds": "node scripts/find-pinball-seeds.mjs"`를 추가한다.

**Interfaces:**

- Consumes: `runHeadless`, `slotOutcome`, `PinballOutcome`, `PINBALL_ENGINE_VERSION`, `DT` (Task 1)
- Produces:
  - `export const SEED_POOL_SIZE = 10`
  - `export const SEED_POOL_VERSION: number` (만들 때의 `PINBALL_ENGINE_VERSION`)
  - `export const SEED_POOL: Record<PinballOutcome, readonly string[]>`

- [ ] **Step 1: 실패하는 테스트**

```js
test('시드 목록이 현재 엔진 버전으로 만들어졌다', () => {
	assert.equal(SEED_POOL_VERSION, PINBALL_ENGINE_VERSION);
});

test('결과별 시드가 10개씩이고 중복이 없다', () => {
	assert.equal(SEED_POOL.win.length, SEED_POOL_SIZE);
	assert.equal(SEED_POOL.lose.length, SEED_POOL_SIZE);
	assert.equal(new Set([...SEED_POOL.win, ...SEED_POOL.lose]).size, SEED_POOL_SIZE * 2);
});

test('모든 시드가 적힌 결과 칸에 20초 안에 떨어지고 칸별 개수가 정해진 대로다', () => {
	const bySlot = [0, 0, 0, 0, 0];
	for (const outcome of ['win', 'lose']) {
		for (const seed of SEED_POOL[outcome]) {
			const r = runHeadless(seed);
			assert.equal(r.timeout, false, seed);
			assert.equal(slotOutcome(r.slot), outcome, seed);
			assert.ok(r.steps * DT <= 20, seed);
			bySlot[r.slot]++;
		}
	}
	assert.deepEqual(bySlot, [4, 5, 3, 5, 3]);
});
```

- [ ] **Step 2:** `node --test src/lib/shared/pinball/seed-pool.test.mjs` → FAIL(모듈 없음).
- [ ] **Step 3: 스크립트를 쓴다.**
  - `crypto.randomBytes(16).toString('hex')`로 후보를 만들어 `runHeadless`로 굴린다.
  - 시간 초과가 아니고 20초 안에 끝난 것만, 칸별 목표(0:4, 1:5, 2:3, 3:5, 4:3)가 찰 때까지 모은다.
  - 결과를 `seed-pool.ts`로 쓴다. 파일 머리에 "`npm run pinball:seeds`로 만든다, 손으로 고치지 않는다" 주석을 단다.
  - 쓴 뒤 `npx prettier --write`를 돌린다.
- [ ] **Step 4:** `npm run pinball:seeds` 후 `node --test src/lib/shared/pinball/seed-pool.test.mjs` → PASS.

---

### Task 3: 렌더러와 보드 컴포넌트

**Files:**

- Modify: `src/routes/events/draw/_components/board-renderer.ts`
- Modify: `src/routes/events/draw/_components/PinballBoard.svelte`
- Modify: `src/routes/events/draw/+page.svelte` (임시 확인 화면, Task 9에서 지움)

**Interfaces:**

- Consumes:
  - Task 1: `createSim`, `step`, `slotOutcome`, `DT`, `FINISH_Y`, `WORLD_W`, `SLOT_COUNT`, `paddleEnds`, `PinballSim`, `PinballOutcome`
  - Task 2: `SEED_POOL` (임시 화면만)
- Produces:
  - `PinballBoard`
    - props: `{ seed: string | null; result?: { outcome: PinballOutcome; message: string } | null; speed?: number; onland: (slot: number | null) => void }`
    - export `play(): void` — 그 seed로 처음부터 카운트다운 후 재생한다.
    - `seed`가 바뀌면 처음 상태로 되돌린다.
    - 결과 배너는 부모가 공이 칸에 닿은 뒤 넣어 주는 `result`로만 띄운다. `outcome === 'win'`이면 꽃가루를 터뜨린다.
  - `board-renderer.ts`
    - 서명: `drawBoard(ctx, sim, view: { camY: number }, colors, particles)`.
    - 지운다: 미니맵, 내 공 강조, 공 번호.
    - 결승 칸을 칸마다 채운다. `BOARD_COLOR_TOKENS`에 `winSlot: 'tertiary-bg'`, `loseSlot: 'gray-bg'`를 추가하고, 칸 아래에 "당첨"/"꽝" 글자를 쓴다.
    - 카메라는 공 하나를 따라간다.

- [ ] **Step 1:** 렌더러·보드를 위 인터페이스로 고친다.
  - HUD에는 경과 초만 남긴다.
  - 슬로모션: 공이 `FINISH_Y - 110`보다 아래면 0.35배(연출 전용).
- [ ] **Step 2: 임시 `+page.svelte`를 쓴다.**
  - 버튼을 누르면 `SEED_POOL.win`·`SEED_POOL.lose`를 합친 목록에서 하나를 골라 `seed`로 넣고 `play()`를 부른다.
  - `onland(slot)`이 오면 `result = { outcome: slotOutcome(slot), … }`를 넣는다.
  - 확인용 화면이다. 결과 판정은 서버가 할 일이므로 Task 9에서 지운다.
- [ ] **Step 3:** `npm run check`, `npm test`, `npm run lint` → 통과.
- [ ] **Step 4: 브라우저로 확인한다.** dev 서버는 `website-dev`이고, 로그인은 사용자가 한다.
  - `/events/draw`에서 시드 몇 개를 굴려 본다.
  - 공이 칸에 들어가는지, 칸 색과 "당첨/꽝" 글자, 당첨 꽃가루, 모바일 폭(375px)을 스크린샷으로 확인한다.
  - 콘솔 오류가 0개여야 한다.
- [ ] **Step 5: 커밋** (Task 1~3)

```bash
git add src/lib/shared/pinball scripts/find-pinball-seeds.mjs src/routes/events package.json
git commit -m "feat: 핀볼을 공 하나·5칸 즉석 당첨 엔진으로 바꾸고 결과별 시드 목록을 둔다"
```

---

### Task 4: 이벤트 순수 규칙과 권한

**Files:**

- Create: `src/lib/shared/event.ts`
- Create: `src/lib/shared/event.test.mjs`
- Modify: `src/lib/types/general.type.ts` (`Capability`에 `'event.manage'`)
- Modify: `src/lib/shared/permission.ts` (`ROLE_CAPABILITIES[UserGroup.Dev]`에만 `'event.manage'`)
- Modify: `package.json` (`test`에 `src/lib/shared/event.test.mjs`)

**Interfaces:**

- Produces:
  - `export const CURRENT_EVENT_SLUG = '2026-fall-review'`
  - `export type EventPhase = 'before' | 'open' | 'closed'`
  - `export type EventWindow = { startsAt: string; endsAt: string; prizeLimit: number; winnerCount: number }`
  - `export function getEventPhase(event: EventWindow, nowIso: string): EventPhase`
    - `now < startsAt` → `'before'`
    - `now >= endsAt` 또는 `winnerCount >= prizeLimit` → `'closed'`
    - 나머지 → `'open'`
    - 비교는 `Date.parse`로 한다.
  - `export function remainingPrizes(event: EventWindow): number` → `max(0, prizeLimit - winnerCount)`

- [ ] **Step 1: 실패하는 테스트**

```js
const event = {
	startsAt: '2026-11-30T15:00:00.000Z', // 12/1 00:00 KST
	endsAt: '2026-12-08T09:00:00.000Z', // 12/8 18:00 KST
	prizeLimit: 20,
	winnerCount: 0
};

test('기간 경계', () => {
	assert.equal(getEventPhase(event, '2026-11-30T14:59:59.000Z'), 'before');
	assert.equal(getEventPhase(event, '2026-11-30T15:00:00.000Z'), 'open');
	assert.equal(getEventPhase(event, '2026-12-08T08:59:59.999Z'), 'open');
	assert.equal(getEventPhase(event, '2026-12-08T09:00:00.000Z'), 'closed');
});

test('당첨자가 20명이면 기간 안이어도 끝나고, 취소로 19명이 되면 다시 열린다', () => {
	assert.equal(getEventPhase({ ...event, winnerCount: 20 }, '2026-12-03T00:00:00.000Z'), 'closed');
	assert.equal(getEventPhase({ ...event, winnerCount: 19 }, '2026-12-03T00:00:00.000Z'), 'open');
	assert.equal(remainingPrizes({ ...event, winnerCount: 19 }), 1);
	assert.equal(remainingPrizes({ ...event, winnerCount: 25 }), 0);
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** 구현하고 capability를 추가한다.
- [ ] **Step 4:** `npm run check`, `npm test`, `npm run lint` → 통과.
- [ ] **Step 5: 커밋** `feat: 이벤트 기간·상품 상태 판단과 event.manage 권한을 더한다`

---

### Task 5: 스키마와 마이그레이션

**Files:**

- Create: `src/lib/server/database/event.schema.ts`
- Modify: `src/lib/server/database/schema.ts` (import, `export *`, RLS 목록에 테이블 4개)
- Create: `src/lib/types/event.type.ts`
- Create: `drizzle/0024_events.sql`
- Modify: `drizzle/meta/_journal.json` (idx 24, tag `0024_events`, `when`은 0023보다 큰 값)
- Create: `drizzle/meta/0024_snapshot.json` (0023 스냅샷 + 새 테이블, `prevId` = 0023의 `id`, 새 `id`)

**Interfaces:**

- Produces (Drizzle 테이블, `appSchema`):
  - `events`
    - 열: `id uuid pk`, `slug text unique not null`, `startsAt isoTimestamp('starts_at')`, `endsAt`, `prizeLimit integer`, `winnerCount integer default 0`, `createdAt`
    - check `winner_count >= 0`
  - `eventTickets`
    - 열: `id`, `eventId → events cascade`, `userId → users cascade`, `offeringId → courseOfferings`(not null), `reviewId → reviews on delete set null`(nullable), `createdAt`, `usedAt`, `voidedAt`, `voidedBy → users set null`, `voidReason`
    - unique `event_tickets_user_offering_unique (event_id, user_id, offering_id)`
    - index `(event_id, user_id, created_at)`
  - `eventPlays`
    - 열: `id`, `eventId`, `userId`, `ticketId → eventTickets unique`, `seed text`, `outcome text`, `engineVersion integer`, `createdAt`, `claimedAt`, `claimedBy`, `cancelledAt`, `cancelledBy`, `cancelReason`
    - check `outcome in ('win','lose')`
    - `uniqueIndex('event_plays_active_win_unique').on(eventId, userId).where(sql\`outcome = 'win' and cancelled_at is null\`)`
    - index `(event_id, outcome)`
  - `eventBlocks`
    - 열: `eventId`, `userId`, `blockedBy`, `reason text not null`, `createdAt`
    - pk `(eventId, userId)`
- Produces (`event.type.ts`):
  - `EventId`·`EventTicketId`·`EventPlayId`: string 별칭, 기존 `*Id` 형식을 따른다.
  - `EventEntity`, `EventTicketEntity`, `EventPlayEntity`, `EventBlockEntity`: `$inferSelect` 기반, 기존 타입 파일 방식을 따른다.
  - `export type { PinballOutcome } from '$lib/shared/pinball/engine.js'`

- [ ] **Step 1:** 스키마·타입을 쓴다. `npm run check` → 통과.
- [ ] **Step 2:** `0024_events.sql`을 0023과 같은 형식으로 손으로 쓴다. 테이블마다 `ENABLE ROW LEVEL SECURITY`, FK, 인덱스, 부분 unique 인덱스를 넣는다. 끝에 이벤트 행을 넣는다:

```sql
INSERT INTO "app"."events" ("slug", "starts_at", "ends_at", "prize_limit")
VALUES ('2026-fall-review', '2026-12-01T00:00:00+09:00', '2026-12-08T18:00:00+09:00', 20);
```

- [ ] **Step 3:** 저널·스냅샷을 이어 붙인다. `npm run db:generate`는 쓰지 않는다(대화형 질문에서 멈춤).
- [ ] **Step 4: 사용자 확인.** `DIRECT_DATABASE_URL`이 dev DB인지 사용자에게 묻고, 허락받은 경우에만 `npm run db:migrate`를 실행한다. 허락이 없으면 적용하지 않고 다음 Task로 넘어간다. DB가 필요한 브라우저·수동 확인은 적용 뒤로 미룬다.
- [ ] **Step 5:** `npm run check`, `npm test`, `npm run lint` → 통과. **커밋** `feat: 이벤트·응모권·도전·응모 제한 테이블을 더한다`

---

### Task 6: 저장소·규칙·서비스, 강의평가에서 응모권 발급

**Files:**

- Create: `src/lib/repositories/event.repository.ts`
- Create: `src/lib/rules/event.rule.ts`
- Create: `src/lib/services/event.service.ts`
- Modify: `src/lib/usecase/review.usecase.ts:98-116` (`createReview` 트랜잭션 안, `PointService` 호출 다음에 발급)
- Modify: `src/lib/types/activity-log.type.ts`
  - `ActivityTarget`에 `'event-ticket' | 'event-play' | 'event-block'`을 추가한다.
  - `ActivityLogCreate`에 `EditActivityLog<'event-ticket', EventTicketEntity>`, `EditActivityLog<'event-play', EventPlayEntity>`, `CreateActivityLog<'event-block', EventBlockEntity>`를 추가한다.

**Interfaces:**

- Consumes:
  - Task 4: `getEventPhase`, `CURRENT_EVENT_SLUG`
  - Task 5: 테이블·타입
  - Task 2: `SEED_POOL`
  - Task 1: `PINBALL_ENGINE_VERSION`
- Produces (repository: Drizzle 쿼리만, 반환 계약은 conventions.md):
  - `findEventBySlug(slug: string): Promise<EventEntity | null>`
  - `createTicketIfAbsent(input: { eventId; userId; offeringId; reviewId }): Promise<EventTicketEntity | null>` — `onConflictDoNothing` + `returning`
  - `useOldestTicket(eventId, userId): Promise<EventTicketEntity | null>` — `UPDATE event_tickets SET used_at = now() WHERE id = (SELECT id … WHERE event_id, user_id, used_at IS NULL, voided_at IS NULL ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`
  - `incrementWinnerCount(eventId): Promise<boolean>` — 조건 `winner_count < prize_limit`
  - `decrementWinnerCount(eventId): Promise<boolean>` — 조건 `winner_count > 0`
  - `createPlay(input): Promise<EventPlayEntity>`
  - `findActiveWin(eventId, userId): Promise<EventPlayEntity | null>` — 조건 `outcome='win' AND cancelled_at IS NULL`
  - `findBlock(eventId, userId): Promise<EventBlockEntity | null>`
  - `countUnusedTickets(eventId, userId): Promise<number>`
  - `findPlaysByUser(eventId, userId): Promise<EventPlayEntity[]>` (최신순)
- Produces (rules, `RuleResult`):
  - `canManageEvent(user: User): RuleResult` — `hasCapability(user, 'event.manage')`. 실패하면 `FORBIDDEN '이벤트를 관리할 권한이 없습니다.'`
  - `canPlay(phase: EventPhase, isBlocked: boolean, hasActiveWin: boolean): RuleResult` — 아래 순서로 판단한다.
    1. `phase`가 `'before'`면 `INVALID_STATE '이벤트 기간이 아닙니다.'`, `'closed'`면 `'이벤트가 끝났습니다.'`
    2. `isBlocked`면 `FORBIDDEN '응모가 제한되었습니다. 운영진에게 문의해 주세요.'`
    3. `hasActiveWin`이면 `CONFLICT '이미 당첨되었습니다.'`
- Produces (service):
  - `getCurrentEvent(): Promise<EventEntity>` — 없으면 `AppError(NOT_FOUND, '진행 중인 이벤트가 없습니다.')`
  - `issueReviewTicket(userId: UserId, review: ReviewEntity, nowIso: string): Promise<EventTicketEntity | null>` — 이벤트가 없거나, `phase !== 'open'`이거나, 응모 제한이면 던지지 않고 `null`을 돌려준다.
  - `play(user: User, nowIso: string): Promise<EventPlayEntity>` — 스펙 "서버 규칙" 1~8 순서를 따른다.
    - 응모권이 없으면 `AppError(INVALID_STATE, '응모권이 없습니다.')`
    - 당첨인데 `incrementWinnerCount`가 false면 `AppError(INVALID_STATE, '선착순이 마감되었습니다.')`
  - 내부 함수 (`node:crypto`에서 import):
    - `pickOutcome(): PinballOutcome` = `randomInt(2) === 0 ? 'win' : 'lose'`
    - `pickSeed(outcome)` = `SEED_POOL[outcome][randomInt(SEED_POOL[outcome].length)]`

- [ ] **Step 1:** repository·rule·service를 위 서명대로 쓴다.
- [ ] **Step 2: unique 위반 변환.** `play` 안에서 `createPlay`가 Postgres `23505`(제약 `event_plays_active_win_unique`)로 실패하면 `AppError(CONFLICT, '이미 당첨되었습니다.')`로 바꿔 던진다. 그러면 트랜잭션이 응모권 사용과 카운트 증가를 되돌린다. 다른 에러는 그대로 던진다.
- [ ] **Step 3:** `review.usecase.ts`의 `createReview` 트랜잭션에서 `await EventService.issueReviewTicket(user.id, review, new Date().toISOString())`를 부른다. 반환값은 쓰지 않고, 평가 작성 응답은 그대로 둔다.
- [ ] **Step 4:** `npm run check`, `npm test`, `npm run lint` → 통과.
- [ ] **Step 5: 커밋** `feat: 강의평가를 쓰면 이벤트 응모권을 발급하고 도전 규칙을 서비스에 둔다`

---

### Task 7: 사용자 화면 `/events/pinball`

**Files:**

- Create: `src/lib/usecase/event.usecase.ts`
- Create: `src/routes/events/pinball/+page.server.ts`
- Create: `src/routes/events/pinball/+page.svelte`
- Move: `src/routes/events/draw/_components/*` → `src/routes/events/pinball/_components/`
- Create (250줄이 넘으면): `src/routes/events/pinball/_components/PlayHistory.svelte`

**Interfaces:**

- Consumes:
  - Task 6: service
  - Task 4: `getEventPhase`, `remainingPrizes`
  - Task 3: `PinballBoard`
- Produces (usecase):
  - `getPinballPage(user: User)`의 반환값:
    - `event: { startsAt; endsAt; phase: EventPhase; remainingPrizes: number }`
    - `blocked: boolean`
    - `unusedTickets: number`
    - `activeWin: { playId; createdAt; claimedAt: string | null } | null`
    - `plays: { id; createdAt; outcome: PinballOutcome; seed: string | null; cancelled: boolean }[]` — `engineVersion !== PINBALL_ENGINE_VERSION`이면 `seed`를 `null`로 줘서 다시 보기를 막는다.
  - `playPinball(user: User): Promise<{ playId: string; seed: string; outcome: PinballOutcome }>` — `transaction(() => EventService.play(user, new Date().toISOString()))`
- Produces (route):
  - `load` = `withLoadErrorHandling` → `getPinballPage(locals.user)`
  - action `play` = `withActionErrorHandling`. **formData를 읽지 않고** `return await EventUsecase.playPinball(locals.user)`만 한다.

- [ ] **Step 1:** usecase와 route server를 쓴다.
- [ ] **Step 2: 페이지를 만든다.** `section.page` + `PageHeader`("강의평가 이벤트"). 스펙 "사용자 화면"의 상태별 내용을 따른다:
  - 기간 전: 시작 일시와 안내
  - 기간 중: 남은 상품, 내 응모권 수, 도전 버튼, 보드
  - 응모권 없음: `/academic/reviews/new` 링크
  - 응모 제한: 제한 안내
  - 당첨: 수령 안내 "RC교육생활관 1층 스파크에서 당첨 확인·서명 후 커피 쿠폰(5,000원)을 받습니다."
  - 종료: 종료 안내

  도전 버튼은 `ActionForm`(`actionName="?/play"`, `bind:formResult`, `policy="inline"`) 안의 `.ui-button.is-primary`다. 성공하면 `formResult.data.seed`로 보드의 `play()`를 부른다.

- [ ] **Step 3: `handleLand`를 쓴다.**
  - `onland(slot)`에서 `slot === null || slotOutcome(slot) !== serverOutcome`이면 `Sentry.captureMessage('pinball replay mismatch', { extra: { playId, slot, serverOutcome } })`를 남긴다.
  - 배너(`result`)는 항상 서버 `outcome`으로 띄운다.
  - 그 뒤 `invalidateAll()`로 응모권 수와 기록을 새로 고친다.
- [ ] **Step 4: 내 도전 기록을 만든다.** `.module` + `PanelHeader`("내 도전 기록").
  - 각 기록: 시각(KST 표기), `.status-badge`(당첨/꽝/취소됨).
  - 「다시 보기」는 seed가 있을 때만 보인다. 누르면 보드에 그 seed를 넣고 `play()`를 부르며, 배너는 기록의 outcome으로 띄운다.
- [ ] **Step 5:** `npm run check`, `npm test`, `npm run lint` → 통과.
- [ ] **Step 6: 브라우저로 확인한다** (마이그레이션이 dev DB에 적용된 경우).
  - 흐름: 평가 작성 → 응모권 1장 → 도전 → 배너가 서버 결과와 같음 → 새로 고침 후 기록 1건·응모권 0장.
  - 재생 중에 새로 고쳐도 기록이 남는지 본다(Review Focus 4).
  - 모바일 폭 스크린샷을 찍는다.
- [ ] **Step 7: 커밋** `feat: 강의평가 이벤트 핀볼 도전 화면을 만든다`

---

### Task 8: 관리자 화면 `/admin/events`

**Files:**

- Modify: `src/lib/repositories/event.repository.ts`, `src/lib/services/event.service.ts`, `src/lib/usecase/event.usecase.ts`
- Create: `src/routes/admin/events/+page.server.ts`, `+page.svelte`, `_components/WinnerTable.svelte`, `_components/TicketVoidForm.svelte`, `_components/EventBlockForm.svelte`
- Modify: `src/lib/usecase/admin.usecase.ts` (`getAdminPermissions`에 `canManageEvent`)
- Modify: `src/routes/admin/+page.svelte` (`canManageEvent`면 `/admin/events` 링크가 있는 `.module`)

**Interfaces:**

- Produces (repository 추가):
  - `findWinners(eventId): Promise<{ play: EventPlayEntity; nickname: string; realName: string; email: string }[]>` — `outcome='win'`, 취소 포함, 최신순
  - `setClaimed(playId, adminId: UserId | null, claimed: boolean): Promise<EventPlayEntity | null>` — 조건 `outcome='win' AND cancelled_at IS NULL`
  - `cancelWin(playId, adminId, reason): Promise<EventPlayEntity | null>` — 조건 `outcome='win' AND cancelled_at IS NULL AND claimed_at IS NULL`
  - `findTicketsByUser(eventId, userId): Promise<EventTicketEntity[]>`
  - `voidTicket(ticketId, adminId, reason): Promise<EventTicketEntity | null>` — 조건 `used_at IS NULL AND voided_at IS NULL`
  - `voidUnusedTickets(eventId, userId, adminId, reason): Promise<EventTicketEntity[]>`
  - `createBlock(input): Promise<EventBlockEntity | null>` — `onConflictDoNothing`
  - `getTicketStats(eventId): Promise<{ issued: number; used: number }>`
- Produces (service, 모두 `assertRule(canManageEvent(user))`를 먼저 한다):
  - `setClaimed(user, playId, claimed)`
  - `cancelWin(user, playId, reason)` — repository가 null을 돌려주면 `AppError(INVALID_STATE, '수령 완료되었거나 이미 취소된 당첨입니다.')`, 성공하면 `decrementWinnerCount`
  - `voidTicket(user, ticketId, reason)`
  - `blockUser(user, targetUserId, reason)` — 제한을 만들고 `voidUnusedTickets`
  - 작업마다 `ActivityLogService.create`를 부른다(`cause: 'direct'`, Task 6의 target 타입).
- Produces (usecase):
  - `getEventAdminPage(user)`: 현황, 당첨자, 사용자 옵션(`UserService.findUserAdminOptions()` 재사용), 선택한 사용자의 응모권 목록
  - `setClaimed`·`cancelWin`·`voidTicket`·`blockUser`: 각각 `transaction`으로 감싼다.
- Route:
  - `load`: `canManageEvent`가 아니면 `AppError(FORBIDDEN)`. 선택한 사용자는 `?user=<id>` 쿼리로 받는다.
  - actions: `claim`(`play-id`, `claimed`), `cancelWin`(`play-id`, `reason` 필수), `voidTicket`(`ticket-id`, `reason` 필수), `block`(`user-id`, `reason` 필수)

- [ ] **Step 1:** repository·service·usecase를 위 서명대로 더한다.
- [ ] **Step 2: 화면을 만든다.** 모든 폼은 `policy="reload"`.
  - 현황 `.module`: 기간, 당첨 n/20, 발급/사용 응모권 수
  - 당첨자 표
    - 열: 실명·닉네임·이메일·당첨 시각
    - 「수령 완료」 체크: `InlineActionForm`
    - 취소 버튼: 사유를 입력하는 `Dialog` + `.ui-button.is-danger`. 수령 완료면 버튼을 비활성화한다.
  - 응모 제한 폼: 사용자 선택 + 사유
  - 사용자별 응모권 목록
    - 나온 평가로 가는 링크 `/academic/reviews/<reviewId>`. `reviewId`가 null이면 "삭제됨".
    - 미사용이면 무효 버튼.
- [ ] **Step 3:** `npm run check`, `npm test`, `npm run lint` → 통과.
- [ ] **Step 4: 브라우저로 확인한다** (dev DB).
  - 당첨을 취소하면 n/20이 1 줄어든다.
  - 수령 완료된 당첨은 취소할 수 없다.
  - 제한한 사용자는 도전 화면에서 제한 안내를 보고, 새 평가를 써도 응모권이 늘지 않는다.
- [ ] **Step 5: 커밋** `feat: 이벤트 당첨자·응모권 관리 화면을 만든다`

---

### Task 9: 정리와 동시성 수동 확인

**Files:**

- Delete: `src/routes/events/draw/` (남은 파일 전부)
- Modify: `README.md` ("행사" 항목: `/events/pinball` 동작, `/admin/events`, 기간·상한, `npm run pinball:seeds`)
- Modify: `docs/superpowers/specs/2026-11-27-pinball-instant-draw-design.md` (구현 중 바뀐 맵 수치·측정값을 "측정 결과"로 추가)
- Check: `src/hooks.server.ts`의 `/events` redirectTo 처리가 그대로 유효한지

- [ ] **Step 1:** `/events/draw`를 지우고, 남은 링크를 `grep -rn "events/draw" src README.md`로 확인한다 → 0건.
- [ ] **Step 2: 동시성을 손으로 확인한다** (dev DB, 사용자 허락 후). 서비스 코드는 바꾸지 않고, dev DB에서 `winner_count`와 응모권을 SQL로 맞춘 뒤 확인한다.
  - 같은 계정에 응모권 2장을 주고, 두 탭에서 동시에 도전하기를 여러 번 반복한다(Review Focus 1).
    - 활성 당첨은 언제나 1건이어야 한다.
    - 실패한 쪽은 "이미 당첨되었습니다"를 보거나 꽝이어야 한다.
    - 쓴 응모권 수와 기록 수가 같아야 한다.
  - `winner_count = 19`로 맞추고, 두 계정이 동시에 도전하기를 반복한다(Review Focus 2).
    - `winner_count`가 20을 넘지 않아야 한다.
    - 마감 안내를 받은 쪽의 응모권은 그대로 남아야 한다.
  - 확인한 뒤 `winner_count`와 응모권을 원래대로 되돌린다.
- [ ] **Step 3: Safari로 확인한다** (가능하면 사용자 기기, Review Focus 5). 시드 목록 몇 개를 다시 보기로 굴려 칸이 서버 결과와 같은지, 다르면 Sentry에 남는지 본다.
- [ ] **Step 4:** `npm run check`, `npm test`, `npm run lint` → 통과. **커밋** `chore: 순위 추첨 확인 화면을 지우고 이벤트 문서를 고친다`
