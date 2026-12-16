import { describe, expect, it } from 'vite-plus/test';
import {
  canonicalListSearch,
  DEFAULT_LIMIT,
  DEFAULT_OFFSET,
  isCanonicalListSearch,
  LIST_LIMIT_PARAM,
  LIST_OFFSET_PARAM,
  listPathWithSearch,
  MAX_LIMIT,
  parseListPagination,
} from '../src/lib/listUrlParams';

describe('list URL pagination helpers', () => {
  it('exports the OpenAPI-aligned parameter names and defaults', () => {
    expect(LIST_LIMIT_PARAM).toBe('limit');
    expect(LIST_OFFSET_PARAM).toBe('offset');
    expect(DEFAULT_LIMIT).toBe(10);
    expect(MAX_LIMIT).toBe(100);
    expect(DEFAULT_OFFSET).toBe(0);
  });

  it('applies defaults when parameters are missing', () => {
    expect(parseListPagination('')).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination(new URLSearchParams())).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination('?foo=bar')).toEqual({ limit: 10, offset: 0 });
  });

  it('parses valid custom values including limits of 0, 1, and 100', () => {
    expect(parseListPagination('?limit=25&offset=50')).toEqual({ limit: 25, offset: 50 });
    expect(parseListPagination('?limit=0')).toEqual({ limit: 0, offset: 0 });
    expect(parseListPagination('?limit=1&offset=0')).toEqual({ limit: 1, offset: 0 });
    expect(parseListPagination('?limit=100&offset=999')).toEqual({ limit: 100, offset: 999 });
  });

  it('normalizes invalid values per field and keeps the other valid field', () => {
    expect(parseListPagination('?limit=101&offset=10')).toEqual({ limit: 10, offset: 10 });
    expect(parseListPagination('?limit=-1&offset=10')).toEqual({ limit: 10, offset: 10 });
    expect(parseListPagination('?limit=1.5&offset=10')).toEqual({ limit: 10, offset: 10 });
    expect(parseListPagination('?limit=abc&offset=10')).toEqual({ limit: 10, offset: 10 });
    expect(parseListPagination('?limit=&offset=10')).toEqual({ limit: 10, offset: 10 });
    expect(parseListPagination('?limit=10&limit=20&offset=0')).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination('?limit=10&offset=10&offset=20')).toEqual({
      limit: 10,
      offset: 0,
    });
    expect(parseListPagination('?limit=10&offset=-5')).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination('?limit=10&offset=1.5')).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination('?limit=10&offset=abc')).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination('?limit=10&offset=')).toEqual({ limit: 10, offset: 0 });
    expect(parseListPagination('?limit=999999999999999999999999999999&offset=0')).toEqual({
      limit: 10,
      offset: 0,
    });
    expect(parseListPagination('?limit=10&offset=999999999999999999999999999999')).toEqual({
      limit: 10,
      offset: 0,
    });
  });

  it('serializes canonical limit/offset params, removes duplicates and leading zeros, and preserves unrelated params', () => {
    expect(
      canonicalListSearch('?foo=bar&limit=010&offset=020', { limit: 10, offset: 20 }).toString(),
    ).toBe('foo=bar&limit=10&offset=20');
    expect(
      canonicalListSearch('?limit=10&limit=20&offset=0&foo=bar', {
        limit: 10,
        offset: 0,
      }).toString(),
    ).toBe('foo=bar&limit=10&offset=0');
    expect(
      canonicalListSearch('?offset=10&foo=bar&offset=20&limit=5', {
        limit: 5,
        offset: 10,
      }).toString(),
    ).toBe('foo=bar&limit=5&offset=10');
  });

  it('does not mutate the passed URLSearchParams', () => {
    const params = new URLSearchParams('foo=bar&limit=10');
    const canonical = canonicalListSearch(params, { limit: 10, offset: 0 });
    expect(params.toString()).toBe('foo=bar&limit=10');
    expect(canonical.toString()).toBe('foo=bar&limit=10&offset=0');
  });

  it('detects canonical and non-canonical search strings', () => {
    expect(isCanonicalListSearch('?limit=10&offset=0', { limit: 10, offset: 0 })).toBe(true);
    expect(isCanonicalListSearch('?foo=bar&limit=10&offset=0', { limit: 10, offset: 0 })).toBe(
      true,
    );
    expect(isCanonicalListSearch('', { limit: 10, offset: 0 })).toBe(false);
    expect(isCanonicalListSearch('?limit=010&offset=0', { limit: 10, offset: 0 })).toBe(false);
    expect(isCanonicalListSearch('?limit=10&limit=10&offset=0', { limit: 10, offset: 0 })).toBe(
      false,
    );
    expect(isCanonicalListSearch('?limit=10&foo=bar&offset=0', { limit: 10, offset: 0 })).toBe(
      false,
    );
    expect(isCanonicalListSearch('?limit=10&offset=0', { limit: 10, offset: 10 })).toBe(false);
  });

  it('builds list paths with preserved search strings', () => {
    expect(listPathWithSearch('')).toBe('/');
    expect(listPathWithSearch('?')).toBe('/');
    expect(listPathWithSearch('?limit=25&offset=50&foo=bar')).toBe('/?limit=25&offset=50&foo=bar');
    expect(listPathWithSearch('limit=10&offset=0')).toBe('/?limit=10&offset=0');
  });
});
