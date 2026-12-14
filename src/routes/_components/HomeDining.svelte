<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	import type { DiningMenus, DiningSlot } from '$lib/types/dining.type.js';

	import {
		addDays,
		fromCompactDayKey,
		getDayOfMonth,
		getKstDayKey,
		getMonthOfDay,
		getWeekdayIndex,
		toCompactDayKey
	} from '$lib/shared/day-key.js';
	import { getMeal, isEmptyMeal } from '$lib/shared/dining-menu.js';
	import {
		getWeekendQuickBreakfast,
		muffinBreakfast,
		taiwaneseBreakfast
	} from '$lib/shared/quick-breakfast.js';

	let { menus: initialMenus }: { menus: DiningMenus | null } = $props();

	const slots: Array<{ id: DiningSlot; label: string }> = [
		{ id: 'breakfast', label: '조식' },
		{ id: 'lunch', label: '중식' },
		{ id: 'dinner', label: '석식' }
	];

	const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
	// 일요일부터 토요일 순서로, 두 주간 메뉴판에서 반복된 흰색 칸과 주말 미운영만 담는다.
	const quickMealsByWeekday: ReadonlyArray<Partial<Record<DiningSlot, string | string[]>>> = [
		{ breakfast: taiwaneseBreakfast, lunch: '미운영', dinner: '미운영' },
		{
			breakfast: taiwaneseBreakfast,
			lunch: '또띠아 오리훈제 샐러드',
			dinner: '코울슬로 등심돈까스 샐러드'
		},
		{ breakfast: ['페퍼로니 치아바타', '주스'], lunch: '치킨텐더 샐러드' },
		{ breakfast: muffinBreakfast, dinner: '또띠아 오리훈제 샐러드' },
		{ breakfast: taiwaneseBreakfast, lunch: '타코샐러드' },
		{ lunch: '코울슬로 등심돈까스 샐러드', dinner: '닭안심페퍼 샐러드' },
		{ breakfast: muffinBreakfast, lunch: '미운영', dinner: '미운영' }
	];

	/** 지금 시각 기준으로 다음 끼니를 기본으로 연다. */
	function getCurrentSlot(now: Date = new Date()): DiningSlot {
		const hour = now.getHours();
		if (hour < 9) return 'breakfast';
		if (hour < 14) return 'lunch';
		return 'dinner';
	}

	// 서버가 내려준 오늘 메뉴를 기본으로 쓰고, 사용자가 날짜를 옮긴 뒤에만 그 결과로 덮는다.
	let movedMenus = $state<DiningMenus | null>(null);
	const menus = $derived(movedMenus ?? initialMenus);
	let selectedSlot = $state<DiningSlot>(getCurrentSlot());
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	const today = getKstDayKey();
	const day = $derived(menus ? fromCompactDayKey(menus.date) : today);
	const weekday = $derived(getWeekdayIndex(day));
	const dateLabel = $derived(
		`${getMonthOfDay(day)}월 ${getDayOfMonth(day)}일 (${weekdays[weekday]})`
	);
	const meal = $derived(menus ? getMeal(menus, selectedSlot) : null);
	const quickMeal = $derived(
		quickMealsByWeekday[weekday]?.[selectedSlot] ?? '식당 메뉴판을 확인해 주세요.'
	);
	const quickBreakfastOnly = $derived(
		selectedSlot === 'breakfast' && getWeekendQuickBreakfast(weekday, meal?.note)
	);

	async function moveDate(days: number) {
		if (!menus || loading) return;

		const nextDate = toCompactDayKey(addDays(day, days));
		loading = true;
		errorMessage = null;

		try {
			const response = await fetch(`/api/dining?date=${nextDate}`);
			const body = await response.json();

			if (!response.ok) {
				errorMessage = body.message ?? '학식 정보를 불러오지 못했습니다.';
				return;
			}

			movedMenus = body as DiningMenus;
		} catch {
			errorMessage = '학식 정보를 불러오지 못했습니다.';
		} finally {
			loading = false;
		}
	}
</script>

<section class="dining module">
	<h2>
		학식
		{#if menus}
			<span class="date-nav">
				<button
					type="button"
					aria-label="이전 날짜"
					disabled={loading}
					onclick={() => moveDate(-1)}
				>
					<ChevronLeft size="1rem" />
				</button>
				<span class="date">{dateLabel}</span>
				<button type="button" aria-label="다음 날짜" disabled={loading} onclick={() => moveDate(1)}>
					<ChevronRight size="1rem" />
				</button>
			</span>
		{:else}
			<span class="date">{dateLabel}</span>
		{/if}
	</h2>

	<div class="slot-tabs" role="tablist" aria-label="식사 시간">
		{#each slots as slot (slot.id)}
			<button
				type="button"
				role="tab"
				aria-selected={selectedSlot === slot.id}
				class:selected={selectedSlot === slot.id}
				onclick={() => (selectedSlot = slot.id)}>{slot.label}</button
			>
		{/each}
	</div>

	<div class="menu">
		{#if !menus}
			<p class="notice">학식 정보를 불러오지 못했습니다.</p>
		{:else if errorMessage}
			<p class="notice">{errorMessage}</p>
		{:else if loading}
			<p class="notice">불러오는 중…</p>
		{:else if !meal || isEmptyMeal(meal)}
			<p class="notice">등록된 메뉴가 없습니다.</p>
		{:else if meal.note}
			{#if !quickBreakfastOnly}
				<p class="notice">{meal.note}</p>
			{/if}
		{:else}
			{#each meal.sections as section (section.label ?? 'all')}
				{#if section.label}
					<h3>{section.label}</h3>
				{/if}
				<ul>
					{#each section.items as item, index (index)}
						<li>{item}</li>
					{/each}
				</ul>
			{/each}
			{#if meal.dessert.length}
				<h3>후식</h3>
				<ul>
					{#each meal.dessert as item, index (index)}
						<li>{item}</li>
					{/each}
				</ul>
			{/if}
		{/if}
		{#if !meal?.note || quickBreakfastOnly}
			<h3>간편식</h3>
			{#if typeof quickMeal === 'string'}
				<p class="menu-item">{quickMeal}</p>
			{:else}
				<ul>
					{#each quickMeal as item (item)}
						<li>{item}</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</div>
</section>

<style lang="scss">
	.dining {
		display: flex;
		flex-direction: column;
	}

	// 학사일정 카드와 머리글·이동 버튼 모양을 맞춘다.
	h2 {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 0.6rem;
		font-size: 1.2rem;
	}

	.date-nav {
		display: flex;
		align-items: center;

		button {
			display: flex;
			align-items: center;
			border: none;
			padding: 0.1rem 0.3rem;
		}
	}

	.date {
		min-width: 5rem;
		font-weight: 600;
		font-size: 0.7rem;
		text-align: center;
	}

	.slot-tabs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));

		button {
			border-radius: 0;
			// 학사일정의 요일 줄과 높이·글자를 맞춘다. (버튼 테두리만큼 여백을 덜 준다)
			padding: 0.15rem 0;
			font-weight: 600;
			font-size: 0.7rem;

			// 버튼마다 테두리가 있어 맞닿는 자리가 두 겹으로 보인다.
			// 테두리 두께만큼 당겨 한 줄로 겹친다.
			&:not(:first-child) {
				margin-left: calc(-1 * var(--control-border-width));
			}

			&:first-child {
				border-start-start-radius: 0.7rem;
				border-end-start-radius: 0.7rem;
			}

			&:last-child {
				border-start-end-radius: 0.7rem;
				border-end-end-radius: 0.7rem;
			}

			&.selected {
				// 겹친 자리에서 선택된 쪽 테두리가 위로 오도록 한다.
				position: relative;
				z-index: 1;
				border-color: var(--secondary);
				background-color: var(--secondary);
				color: var(--tertiary-text);
			}
		}
	}

	.menu {
		flex: 1;
		margin-top: 0.6rem;
		// 끼니마다 항목 수가 달라 카드 높이가 출렁이지 않도록 하한을 둔다.
	}

	h3 {
		margin-top: 0.4rem;
		color: var(--secondary-text);
		font-weight: 600;
		font-size: 0.7rem;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0 0.6rem;
		margin: 0;
		// 기본 마커는 칸 바깥에 그려져 좁아지면 옆 칸 글자와 겹친다.
		// 불릿을 ::before 로 칸 안에 두고 목록 자체의 들여쓰기는 없앤다.
		padding-left: 0;
		list-style: none;
	}

	.menu-item {
		margin: 0;
	}

	li,
	.menu-item {
		position: relative;
		// 불릿 자리를 글자 영역에서 미리 빼둬야 불릿에 닿기 전에 줄이 바뀐다.
		padding-left: 0.7rem;
		// 카드 폭이 애매할 때 메뉴 이름이 넘쳐 배치가 깨져서 한 단계 줄였다.
		font-size: 0.7rem;
		// 한국어는 단어 단위로 끊고, 한 낱말이 칸보다 길 때만 강제로 자른다.
		word-break: keep-all;
		overflow-wrap: anywhere;

		// 글자로 찍으면 글꼴에 따라 굵기와 높이가 달라진다.
		// 원을 직접 그리면 크기와 세로 위치를 정확히 맞출 수 있다.
		&::before {
			position: absolute;
			top: 0.55em;
			left: 0.1rem;
			border-radius: 50%;
			background-color: currentcolor;
			width: 0.26rem;
			height: 0.26rem;
			content: '';
		}
	}

	.notice {
		padding-top: 1rem;
		color: var(--secondary-text);
		font-size: 0.9rem;
		text-align: center;
	}
</style>
