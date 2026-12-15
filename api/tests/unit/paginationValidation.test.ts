import { describe, expect, it } from 'vite-plus/test';
import {
  DEFAULT_TODO_PAGE_LIMIT,
  DEFAULT_TODO_PAGE_OFFSET,
  MAX_TODO_PAGE_LIMIT,
  parsePaginationQuery,
} from '../../src/lib/paginationValidation';

describe('parsePaginationQuery', () => {
  it('applies defaults when limit and offset are omitted', () => {
    expect(parsePaginationQuery({})).toEqual({
      success: true,
      data: { limit: DEFAULT_TODO_PAGE_LIMIT, offset: DEFAULT_TODO_PAGE_OFFSET },
    });
  });

  it('accepts custom non-negative integer values', () => {
    expect(parsePaginationQuery({ limit: '5', offset: '25' })).toEqual({
      success: true,
      data: { limit: 5, offset: 25 },
    });
  });

  it('accepts the maximum limit and a zero limit', () => {
    expect(parsePaginationQuery({ limit: String(MAX_TODO_PAGE_LIMIT), offset: '0' })).toEqual({
      success: true,
      data: { limit: MAX_TODO_PAGE_LIMIT, offset: 0 },
    });
    expect(parsePaginationQuery({ limit: '0', offset: '0' })).toEqual({
      success: true,
      data: { limit: 0, offset: 0 },
    });
  });

  it('accepts a large safe offset', () => {
    expect(parsePaginationQuery({ offset: '999999' })).toEqual({
      success: true,
      data: { limit: DEFAULT_TODO_PAGE_LIMIT, offset: 999999 },
    });
  });

  it('rejects a limit above the maximum', () => {
    const result = parsePaginationQuery({ limit: '101' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.limit).toBeTruthy();
      expect(result.fieldErrors.offset).toBeUndefined();
    }
  });

  it('rejects negative limit and offset values', () => {
    const result = parsePaginationQuery({ limit: '-1', offset: '-2' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.limit).toBeTruthy();
      expect(result.fieldErrors.offset).toBeTruthy();
    }
  });

  it('rejects fractional values', () => {
    const result = parsePaginationQuery({ limit: '1.5', offset: '2.0' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.limit).toBeTruthy();
      expect(result.fieldErrors.offset).toBeTruthy();
    }
  });

  it('rejects non-numeric and empty values', () => {
    const result = parsePaginationQuery({ limit: 'abc', offset: '' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.limit).toBeTruthy();
      expect(result.fieldErrors.offset).toBeTruthy();
    }
  });

  it('rejects repeated array query values and non-string values', () => {
    const repeated = parsePaginationQuery({ limit: ['1', '2'], offset: { value: '0' } });
    expect(repeated.success).toBe(false);
    if (!repeated.success) {
      expect(repeated.fieldErrors.limit).toBeTruthy();
      expect(repeated.fieldErrors.offset).toBeTruthy();
    }

    const numeric = parsePaginationQuery({ limit: 5 });
    expect(numeric.success).toBe(false);
    if (!numeric.success) {
      expect(numeric.fieldErrors.limit).toBeTruthy();
    }
  });

  it('rejects integers outside the safe integer range', () => {
    const result = parsePaginationQuery({ offset: '99999999999999999999' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.fieldErrors.offset).toBeTruthy();
    }
  });
});
