// 캔버스는 var(--…)나 상대 색 문법을 직접 못 읽는다.
// 색 토큰 이름을 받아 브라우저가 계산한 실제 색 문자열로 바꿔 준다.
export function resolveCssColors<K extends string>(
	element: Element,
	tokens: Record<K, string>
): Record<K, string> {
	const probe = document.createElement('span');
	probe.hidden = true;
	element.append(probe);
	const colors = {} as Record<K, string>;
	for (const key in tokens) {
		probe.style.color = `var(--${tokens[key]})`;
		colors[key] = getComputedStyle(probe).color;
	}
	probe.remove();
	return colors;
}
