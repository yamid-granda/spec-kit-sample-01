import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoListPage } from '../src/pages/TodoListPage';
import { resetListOffset } from '../src/state/listPageState';

const todo = {
  id: '11111111-1111-4111-8111-111111111111',
  description: 'Buy milk',
  createdAt: '2026-12-15T12:00:00.000Z',
  updatedAt: '2026-12-15T12:00:00.000Z',
};

function makeTodos(count: number, start = 0) {
  return Array.from({ length: count }, (_, index) => ({
    id: `11111111-1111-4111-8111-${String(index + start + 1).padStart(12, '0')}`,
    description: `TODO ${index + start + 1}`,
    createdAt: `2026-12-15T12:${String(59 - ((index + start) % 60)).padStart(2, '0')}:00.000Z`,
    updatedAt: `2026-12-15T12:${String(59 - ((index + start) % 60)).padStart(2, '0')}:00.000Z`,
  }));
}

function envelope(
  items: Array<typeof todo>,
  metadata: { total?: number; limit?: number; offset?: number } = {},
) {
  return {
    items,
    total: metadata.total ?? items.length,
    limit: metadata.limit ?? 10,
    offset: metadata.offset ?? 0,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderList() {
  return render(
    <MemoryRouter>
      <TodoListPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetListOffset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoListPage', () => {
  it('renders a bounded page of TODOs with page metadata and row actions', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([todo], { total: 1, limit: 10, offset: 0 })));
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?limit=10&offset=0', undefined);
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 1 TODO');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('pagination-next') as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByTestId(`todo-list-row-${todo.id}`)).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /actions/i })).toBeTruthy();

    const view = screen.getByRole('link', { name: /view/i });
    const edit = screen.getByRole('link', { name: /edit/i });
    const remove = screen.getByRole('link', { name: /delete/i });

    expect(view.getAttribute('href')).toBe(`/todos/${todo.id}`);
    expect(edit.getAttribute('href')).toBe(`/todos/${todo.id}/edit`);
    expect(remove.getAttribute('href')).toBe(`/todos/${todo.id}/delete`);
  });

  it('navigates to the next and previous pages without losing rows', async () => {
    const firstPage = makeTodos(10, 0);
    const secondPage = makeTodos(10, 10);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope(firstPage, { total: 25, limit: 10, offset: 0 })))
      .mockResolvedValueOnce(
        jsonResponse(envelope(secondPage, { total: 25, limit: 10, offset: 10 })),
      )
      .mockResolvedValueOnce(
        jsonResponse(envelope(firstPage, { total: 25, limit: 10, offset: 0 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    expect(await screen.findByText('TODO 1')).toBeTruthy();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 3');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 25 TODOs');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('pagination-next') as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByTestId('pagination-next'));

    expect(await screen.findByText('TODO 11')).toBeTruthy();
    expect(screen.queryByText('TODO 1')).toBeNull();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 2 of 3');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(false);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/v1/todos?limit=10&offset=10', undefined);

    fireEvent.click(screen.getByTestId('pagination-previous'));

    expect(await screen.findByText('TODO 1')).toBeTruthy();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 3');
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/v1/todos?limit=10&offset=0', undefined);
  });

  it('adds a TODO and refreshes the first page', async () => {
    const created = {
      ...todo,
      id: '22222222-2222-4222-8222-222222222222',
      description: 'Walk dog',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([todo], { total: 1, limit: 10, offset: 0 })))
      .mockResolvedValueOnce(jsonResponse(created, 201))
      .mockResolvedValueOnce(
        jsonResponse(envelope([created, todo], { total: 2, limit: 10, offset: 0 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    await screen.findByText('Buy milk');
    fireEvent.change(screen.getByLabelText(/new todo/i), {
      target: { value: 'Walk dog' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(await screen.findByText('Walk dog')).toBeTruthy();
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 2 TODOs');
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/v1/todos',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ description: 'Walk dog' }),
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/v1/todos?limit=10&offset=0', undefined);
  });

  it('shows the loading indicator while the initial request is pending and replaces it with the page', async () => {
    let resolveFetch: (response: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(pending));

    renderList();

    expect(screen.getByTestId('todo-list-loading').textContent).toBe('Loading TODOs...');
    expect(screen.queryByTestId('todo-list-table')).toBeNull();
    expect(screen.queryByTestId('todo-list-empty')).toBeNull();
    expect(screen.queryByTestId('todo-list-error')).toBeNull();

    await act(async () => {
      resolveFetch(jsonResponse(envelope([todo], { total: 1, limit: 10, offset: 0 })));
    });

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    expect(screen.queryByTestId('todo-list-loading')).toBeNull();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
  });

  it('replaces the loading indicator with a load error when the pending request fails', async () => {
    let resolveFetch: (response: Response) => void = () => undefined;
    const pending = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.stubGlobal('fetch', vi.fn().mockReturnValueOnce(pending));

    renderList();

    expect(screen.getByTestId('todo-list-loading')).toBeTruthy();

    await act(async () => {
      resolveFetch(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
      );
    });

    expect(await screen.findByTestId('todo-list-error')).toBeTruthy();
    expect(screen.getByTestId('todo-list-error').textContent).toBe('Storage unavailable');
    expect(screen.queryByTestId('todo-list-loading')).toBeNull();
    expect(screen.queryByTestId('todo-list-empty')).toBeNull();
  });

  it('shows the empty state with a single disabled page when no TODOs exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(jsonResponse(envelope([], { total: 0, limit: 10, offset: 0 }))),
    );

    renderList();

    expect(await screen.findByTestId('todo-list-empty')).toBeTruthy();
    expect(screen.queryByTestId('todo-list-table')).toBeNull();
    expect(screen.queryByTestId('todo-list-error')).toBeNull();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 0 TODOs');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('pagination-next') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows a distinct load error instead of the empty state and clears stale rows', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([todo], { total: 25, limit: 10, offset: 0 })))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    fireEvent.click(screen.getByTestId('pagination-next'));

    expect(await screen.findByTestId('todo-list-error')).toBeTruthy();
    expect(screen.getByTestId('todo-list-error').textContent).toBe('Storage unavailable');
    expect(screen.queryByText('Buy milk')).toBeNull();
    expect(screen.queryByTestId('todo-list-table')).toBeNull();
    expect(screen.queryByTestId('todo-list-empty')).toBeNull();
    expect(screen.queryByTestId('pagination-next')).toBeNull();
  });

  it('retries a failed page load and recovers without stale rows', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
      )
      .mockResolvedValueOnce(jsonResponse(envelope([todo], { total: 25, limit: 10, offset: 0 })));
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    expect(await screen.findByTestId('todo-list-error')).toBeTruthy();
    expect(screen.queryByTestId('pagination-nav')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    expect(screen.queryByTestId('todo-list-error')).toBeNull();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 3');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows a clear form error when adding a TODO fails and keeps the current page', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([todo], { total: 1, limit: 10, offset: 0 })))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    await screen.findByText('Buy milk');
    fireEvent.change(screen.getByLabelText(/new todo/i), {
      target: { value: 'Walk dog' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(await screen.findByText('Storage unavailable')).toBeTruthy();
    expect(screen.getByText('Buy milk')).toBeTruthy();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
  });

  it('shows validation feedback for empty descriptions and does not call the API', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([], { total: 0, limit: 10, offset: 0 })));
    vi.stubGlobal('fetch', fetchMock);

    renderList();

    await screen.findByTestId('todo-list-empty');
    fireEvent.change(screen.getByLabelText(/new todo/i), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(screen.getByText('Description is required')).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });
});
