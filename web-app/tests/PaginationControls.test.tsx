import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { PaginationControls } from '../src/components/PaginationControls';

function button(testId: string): HTMLButtonElement {
  return screen.getByTestId(testId) as HTMLButtonElement;
}

describe('PaginationControls', () => {
  it('shows current page, total, and enabled controls on a middle page', () => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    render(
      <PaginationControls
        offset={10}
        limit={10}
        total={25}
        onPrevious={onPrevious}
        onNext={onNext}
      />,
    );

    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 2 of 3');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 25 TODOs');
    expect(button('pagination-previous').disabled).toBe(false);
    expect(button('pagination-next').disabled).toBe(false);

    fireEvent.click(button('pagination-previous'));
    fireEvent.click(button('pagination-next'));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('disables previous on the first page and next on the last page', () => {
    const { rerender } = render(
      <PaginationControls offset={0} limit={10} total={25} onPrevious={vi.fn()} onNext={vi.fn()} />,
    );
    expect(button('pagination-previous').disabled).toBe(true);
    expect(button('pagination-next').disabled).toBe(false);

    rerender(
      <PaginationControls
        offset={20}
        limit={10}
        total={25}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
      />,
    );
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 3 of 3');
    expect(button('pagination-previous').disabled).toBe(false);
    expect(button('pagination-next').disabled).toBe(true);
  });

  it('shows a single disabled page when the list is empty', () => {
    render(
      <PaginationControls offset={0} limit={10} total={0} onPrevious={vi.fn()} onNext={vi.fn()} />,
    );

    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 0 TODOs');
    expect(button('pagination-previous').disabled).toBe(true);
    expect(button('pagination-next').disabled).toBe(true);
  });

  it('uses singular TODO wording for a total of one', () => {
    render(
      <PaginationControls offset={0} limit={10} total={1} onPrevious={vi.fn()} onNext={vi.fn()} />,
    );

    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 1 TODO');
  });
});
