import { currentPageNumber, pageCount } from '../lib/pagination';

interface PaginationControlsProps {
  offset: number;
  limit: number;
  total: number;
  onPrevious: () => void;
  onNext: () => void;
}

export function PaginationControls({
  offset,
  limit,
  total,
  onPrevious,
  onNext,
}: PaginationControlsProps) {
  const totalPages = pageCount(total, limit);
  const page = currentPageNumber(offset, limit);
  const hasPrevious = offset > 0;
  const hasNext = limit > 0 && offset + limit < total;

  return (
    <nav
      data-testid="pagination-nav"
      aria-label="Pagination"
      className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between lg:px-4"
    >
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600"
      >
        <span data-testid="todo-list-page-status" className="font-medium text-slate-900">
          Page {page} of {totalPages}
        </span>
        <span data-testid="todo-list-total">
          Total: {total} {total === 1 ? 'TODO' : 'TODOs'}
        </span>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          data-testid="pagination-previous"
          onClick={onPrevious}
          disabled={!hasPrevious}
          className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Previous
        </button>
        <button
          type="button"
          data-testid="pagination-next"
          onClick={onNext}
          disabled={!hasNext}
          className="min-h-10 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </nav>
  );
}
