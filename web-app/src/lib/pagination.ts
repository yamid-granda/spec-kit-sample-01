export const PAGE_SIZE = 10;

export function pageCount(total: number, limit: number = PAGE_SIZE): number {
  if (limit <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(total / limit));
}

export function currentPageNumber(offset: number, limit: number = PAGE_SIZE): number {
  if (limit <= 0) {
    return 1;
  }
  return Math.max(0, Math.floor(offset / limit)) + 1;
}

export function clampOffset(offset: number, limit: number, total: number): number {
  if (total <= 0 || limit <= 0) {
    return 0;
  }
  const pageAlignedOffset = Math.max(0, Math.floor(offset / limit) * limit);
  const lastPageOffset = Math.floor((total - 1) / limit) * limit;
  return Math.min(pageAlignedOffset, lastPageOffset);
}
