import type { DiningMeal, DiningMenus, DiningSlot } from '$lib/types/dining.type.js';

/** 포털 응답 한 건. 비어 오는 필드가 있어 모두 선택적으로 다룬다. */
export interface DiningRow {
	josik_menu_contents?: string;
	josik_husik_contents?: string;
	jungsik_menu_contents?: string;
	jungsik_husik_contents?: string;
	seoksik_menu_contents?: string;
	seoksik_husik_contents?: string;
}

export interface DiningResponseBody {
	diningList?: unknown;
}

const EMPTY_MEAL: DiningMeal = { sections: [], dessert: [], note: null };
const CORNER_HEADING =
	/^(?:([ABＡＢ])\s*코너(?=$|[\s:：-])|\[\s*([ABＡＢ])\s*코너\s*\])\s*[:：-]?\s*/i;

function toLines(value: string | undefined): string[] {
	if (!value) return [];
	return value
		.split('\n')
		.map((line) => line.trim())
		.filter((line) => line !== '');
}

/** 코너 제목이 나오면 그 줄의 첫 메뉴와 다음 제목 전까지의 메뉴를 같은 코너에 담는다. */
function toSections(lines: string[]): DiningMeal['sections'] {
	const cornerA = new Set<string>();
	const cornerB = new Set<string>();
	const common = new Set<string>();
	let currentCorner: Set<string> | null = null;

	for (const line of lines) {
		const heading = CORNER_HEADING.exec(line);
		let item = line;
		if (heading) {
			const [, bareCorner, bracketedCorner] = heading;
			const corner = (bareCorner ?? bracketedCorner).normalize('NFKC').toUpperCase();
			currentCorner = corner === 'A' ? cornerA : cornerB;
			item = line.slice(heading[0].length);
		}
		if (item) (currentCorner ?? common).add(item);
	}

	if (!currentCorner) return common.size ? [{ label: null, items: [...common] }] : [];

	for (const item of cornerA) {
		if (cornerB.has(item)) common.add(item);
	}
	const onlyA = [...cornerA].filter((item) => !common.has(item));
	const onlyB = [...cornerB].filter((item) => !common.has(item));

	const sections: DiningMeal['sections'] = [];
	if (onlyA.length) sections.push({ label: 'A코너', items: onlyA });
	if (onlyB.length) sections.push({ label: 'B코너', items: onlyB });
	if (common.size) sections.push({ label: '공통', items: [...common] });
	return sections;
}

/**
 * 주말·공휴일 조식처럼 메뉴 대신 안내 문구만 오는 날이 있다.
 * 대괄호로 묶인 첫 줄이 그 표시다.
 */
function toMeal(menuField: string | undefined, dessertField: string | undefined): DiningMeal {
	const lines = toLines(menuField);
	if (lines.length === 0) return EMPTY_MEAL;

	const firstLine = lines[0];
	if (firstLine.startsWith('[') && firstLine.endsWith(']') && !CORNER_HEADING.test(firstLine)) {
		return { sections: [], dessert: [], note: lines.slice(1).join(' ') || firstLine };
	}

	return { sections: toSections(lines), dessert: [...new Set(toLines(dessertField))], note: null };
}

export function parseDiningMenus(body: DiningResponseBody, date: string): DiningMenus {
	const rows = Array.isArray(body.diningList) ? (body.diningList as DiningRow[]) : [];
	const row = rows[0];

	// 등록된 식단이 아예 없는 날은 빈 목록으로 온다.
	if (!row) {
		return { date, breakfast: EMPTY_MEAL, lunch: EMPTY_MEAL, dinner: EMPTY_MEAL };
	}

	return {
		date,
		breakfast: toMeal(row.josik_menu_contents, row.josik_husik_contents),
		lunch: toMeal(row.jungsik_menu_contents, row.jungsik_husik_contents),
		dinner: toMeal(row.seoksik_menu_contents, row.seoksik_husik_contents)
	};
}

export function isEmptyMeal(meal: DiningMeal): boolean {
	return meal.sections.length === 0 && meal.dessert.length === 0 && !meal.note;
}

export function getMeal(menus: DiningMenus, slot: DiningSlot): DiningMeal {
	if (slot === 'breakfast') return menus.breakfast;
	if (slot === 'lunch') return menus.lunch;
	return menus.dinner;
}

/** 푸시 알림처럼 한 줄 문자열이 필요한 곳에서 쓴다. */
export function formatMeal(meal: DiningMeal): string {
	if (meal.note) return meal.note;

	const parts = meal.sections.map((section) =>
		section.label ? `[${section.label}] ${section.items.join(', ')}` : section.items.join(', ')
	);
	if (meal.dessert.length) parts.push(meal.dessert.join(', '));
	return parts.join(' / ');
}
