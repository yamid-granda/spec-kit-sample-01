import { describe, expect, it } from 'vite-plus/test';
import { clampOffset, currentPageNumber, PAGE_SIZE, pageCount } from '../src/lib/pagination';

describe('pagination page math', () => {
  it('uses a default page size of 10', () => {
    expect(PAGE_SIZE).toBe(10);
  });

  it('calculates the page count for empty, partial, exact, and multiple pages', () => {
    expect(pageCount(0, 10)).toBe(1);
    expect(pageCount(1, 10)).toBe(1);
    expect(pageCount(10, 10)).toBe(1);
    expect(pageCount(11, 10)).toBe(2);
    expect(pageCount(25, 10)).toBe(3);
  });

  it('calculates the current page number from the offset and limit', () => {
    expect(currentPageNumber(0, 10)).toBe(1);
    expect(currentPageNumber(10, 10)).toBe(2);
    expect(currentPageNumber(20, 10)).toBe(3);
  });

  it('clamps a stale offset to the last non-empty page', () => {
    expect(clampOffset(20, 10, 25)).toBe(20);
    expect(clampOffset(30, 10, 25)).toBe(20);
    expect(clampOffset(10, 10, 11)).toBe(10);
    expect(clampOffset(10, 10, 10)).toBe(0);
    expect(clampOffset(10, 10, 1)).toBe(0);
    expect(clampOffset(20, 10, 21)).toBe(20);
  });

  it('clamps to the first page when the list is empty or offsets are negative', () => {
    expect(clampOffset(10, 10, 0)).toBe(0);
    expect(clampOffset(99, 10, 0)).toBe(0);
    expect(clampOffset(-20, 10, 25)).toBe(0);
    expect(clampOffset(5, 10, 25)).toBe(0);
  });
});
