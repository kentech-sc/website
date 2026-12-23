import { error, fail, isRedirect } from '@sveltejs/kit';

import type { AppErrorCode, AppErrorType, RuleResult } from '$lib/types/general.type.js';
import type { Action, ServerLoadEvent } from '@sveltejs/kit';

import { APP_ERROR } from '$lib/shared/rule.js';

export { APP_ERROR };

export class AppError extends Error {
	type: AppErrorType;
	code: AppErrorCode;
	status: number;

	constructor(type: AppErrorType, message: string) {
		super(message);
		this.name = 'AppError';
		this.type = type;
		this.code = type.code;
		this.status = type.status;
	}
}

/** Drizzle은 DB 오류를 감싸 던지므로 `cause`까지 확인한다. */
export function isDuplicateKeyError(error: unknown, constraint?: string): boolean {
	const candidates = [error, (error as { cause?: unknown } | null | undefined)?.cause];
	return candidates.some((candidate) => {
		if (typeof candidate !== 'object' || candidate === null) return false;
		const databaseError = candidate as { code?: unknown; constraint?: unknown };
		return (
			databaseError.code === '23505' &&
			(constraint === undefined || databaseError.constraint === constraint)
		);
	});
}

export function assertRule(result: RuleResult): void {
	if (result.ok) return;
	throw new AppError(result.type, result.message);
}

export function withLoadErrorHandling<T>(fn: (event: ServerLoadEvent) => Promise<T>) {
	return async (event: ServerLoadEvent) => {
		try {
			return await fn(event);
		} catch (err) {
			if (isRedirect(err)) throw err;
			if (err instanceof AppError) {
				throw error(err.status, { status: err.status, message: err.message });
			}
			throw err;
		}
	};
}

export function withActionErrorHandling<T>(fn: (event: Parameters<Action>[0]) => Promise<T>) {
	return async (event: Parameters<Action>[0]) => {
		try {
			return await fn(event);
		} catch (err) {
			if (isRedirect(err)) throw err;
			if (err instanceof AppError) {
				return fail(err.status, { message: err.message, code: err.code });
			}
			throw err;
		}
	};
}
