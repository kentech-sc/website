const KST_DATE_TIME = new Intl.DateTimeFormat('ko-KR', {
	timeZone: 'Asia/Seoul',
	month: 'long',
	day: 'numeric',
	weekday: 'short',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});

/** 어느 시간대에서 보든 한국 시간으로 보여 준다. 예: 12월 1일 (화) 00:00 */
export function formatKst(iso: string): string {
	return KST_DATE_TIME.format(new Date(iso));
}
