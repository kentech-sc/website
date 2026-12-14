export const taiwaneseBreakfast = ['대만 샌드위치', '바나나', '주스'];
export const muffinBreakfast = ['잉글리쉬 머핀', '주스'];

export function getWeekendQuickBreakfast(weekday: number, note: string | null | undefined) {
	if (!/^간편식으로\s*대체\s*운영합니다\.?$/.test(note ?? '')) return undefined;
	if (weekday === 0) return taiwaneseBreakfast;
	if (weekday === 6) return muffinBreakfast;
}
