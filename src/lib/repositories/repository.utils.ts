import { ilike, sql, type AnyColumn, type SQL } from 'drizzle-orm';

export function asEntity<T>(value: unknown): T {
	return value as T;
}

export function firstOrNull<T>(values: T[]): T | null {
	return values[0] ?? null;
}

/** 검색어의 %, _, \를 와일드카드가 아닌 일반 문자로 다루는 ILIKE 조건 */
export function containsText(column: AnyColumn | SQL, query: string): SQL {
	const pattern = `%${query.replace(/[\\%_]/g, '\\$&')}%`;
	return ilike(column as SQL, pattern);
}

/** 편집기가 저장한 HTML에서 태그를 뺀 글자만 검색한다. 본문에는 &, <, >가 이스케이프되어 있다. */
export function containsHtmlText(column: AnyColumn, query: string): SQL {
	const escapedQuery = query
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;');
	return containsText(sql`regexp_replace(${column}, '<[^>]*>', '', 'g')`, escapedQuery);
}
