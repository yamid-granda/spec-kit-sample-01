export const DEFAULT_TODO_PAGE_LIMIT = 10;
export const MAX_TODO_PAGE_LIMIT = 100;
export const DEFAULT_TODO_PAGE_OFFSET = 0;

export interface PaginationParams {
  limit: number;
  offset: number;
}

export type PaginationParseResult =
  | { success: true; data: PaginationParams }
  | { success: false; fieldErrors: Record<string, string> };

interface ParseIntegerResult {
  ok: boolean;
  value?: number;
  message?: string;
}

const NON_NEGATIVE_INTEGER_PATTERN = /^\d+$/;

function parseNonNegativeInteger(raw: unknown, fieldName: string): ParseIntegerResult {
  if (typeof raw !== 'string' || !NON_NEGATIVE_INTEGER_PATTERN.test(raw)) {
    return { ok: false, message: `${fieldName} must be a non-negative integer` };
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value)) {
    return { ok: false, message: `${fieldName} must be a non-negative integer` };
  }
  return { ok: true, value };
}

function readQueryRecord(input: unknown): Record<string, unknown> {
  if (input !== null && typeof input === 'object') {
    return input as Record<string, unknown>;
  }
  return {};
}

export function parsePaginationQuery(input: unknown): PaginationParseResult {
  const query = readQueryRecord(input);
  const fieldErrors: Record<string, string> = {};

  let limit = DEFAULT_TODO_PAGE_LIMIT;
  if (query.limit !== undefined) {
    const parsed = parseNonNegativeInteger(query.limit, 'limit');
    if (!parsed.ok) {
      fieldErrors.limit = parsed.message ?? 'limit is invalid';
    } else if ((parsed.value ?? 0) > MAX_TODO_PAGE_LIMIT) {
      fieldErrors.limit = `limit must be less than or equal to ${MAX_TODO_PAGE_LIMIT}`;
    } else {
      limit = parsed.value ?? DEFAULT_TODO_PAGE_LIMIT;
    }
  }

  let offset = DEFAULT_TODO_PAGE_OFFSET;
  if (query.offset !== undefined) {
    const parsed = parseNonNegativeInteger(query.offset, 'offset');
    if (!parsed.ok) {
      fieldErrors.offset = parsed.message ?? 'offset is invalid';
    } else {
      offset = parsed.value ?? DEFAULT_TODO_PAGE_OFFSET;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { success: false, fieldErrors };
  }
  return { success: true, data: { limit, offset } };
}
