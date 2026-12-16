import { PAGE_SIZE } from './pagination';

export const LIST_LIMIT_PARAM = 'limit';
export const LIST_OFFSET_PARAM = 'offset';
export const DEFAULT_LIMIT = PAGE_SIZE;
export const MAX_LIMIT = 100;
export const DEFAULT_OFFSET = 0;

export interface ListPagination {
  limit: number;
  offset: number;
}

function parseNonNegativeInteger(raw: string): number | null {
  if (!/^\d+$/.test(raw)) {
    return null;
  }
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function toSearchParams(search: URLSearchParams | string): URLSearchParams {
  return typeof search === 'string' ? new URLSearchParams(search) : search;
}

export function parseListPagination(search: URLSearchParams | string): ListPagination {
  const params = toSearchParams(search);
  const limitValues = params.getAll(LIST_LIMIT_PARAM);
  const offsetValues = params.getAll(LIST_OFFSET_PARAM);

  let limit = DEFAULT_LIMIT;
  if (limitValues.length === 1) {
    const parsedLimit = parseNonNegativeInteger(limitValues[0] ?? '');
    if (parsedLimit !== null && parsedLimit <= MAX_LIMIT) {
      limit = parsedLimit;
    }
  }

  let offset = DEFAULT_OFFSET;
  if (offsetValues.length === 1) {
    const parsedOffset = parseNonNegativeInteger(offsetValues[0] ?? '');
    if (parsedOffset !== null) {
      offset = parsedOffset;
    }
  }

  return { limit, offset };
}

export function canonicalListSearch(
  current: URLSearchParams | string,
  config: ListPagination,
): URLSearchParams {
  const source = toSearchParams(current);
  const result = new URLSearchParams();

  for (const [key, value] of source.entries()) {
    if (key !== LIST_LIMIT_PARAM && key !== LIST_OFFSET_PARAM) {
      result.append(key, value);
    }
  }
  result.append(LIST_LIMIT_PARAM, String(config.limit));
  result.append(LIST_OFFSET_PARAM, String(config.offset));
  return result;
}

export function isCanonicalListSearch(
  current: URLSearchParams | string,
  config: ListPagination,
): boolean {
  const params = toSearchParams(current);
  const canonical = canonicalListSearch(params, config);
  return params.toString() === canonical.toString();
}

export function listPathWithSearch(search: string): string {
  const normalized = search.startsWith('?') ? search.slice(1) : search;
  return normalized.length > 0 ? `/?${normalized}` : '/';
}
