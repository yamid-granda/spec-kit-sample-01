import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoDeletePage } from '../src/pages/TodoDeletePage';
import { TodoListPage } from '../src/pages/TodoListPage';

const todo = {
  id: '11111111-1111-4111-8111-111111111111',
  description: 'Buy milk',
  createdAt: '2026-12-15T12:00:00.000Z',
  updatedAt: '2026-12-15T12:00:00.000Z',
};

const otherTodo = {
  id: '22222222-2222-4222-8222-222222222222',
  description: 'Walk dog',
  createdAt: '2026-12-15T11:00:00.000Z',
  updatedAt: '2026-12-15T11:00:00.000Z',
};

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

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-display">{`${location.pathname}${location.search}`}</div>;
}

function renderList(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <TodoListPage />
      <LocationProbe />
    </MemoryRouter>,
  );
}

function locationText(): string {
  return screen.getByTestId('location-display').textContent ?? '';
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoListPage pagination consistency', () => {
  it('restores the configured page from the URL when the list mounts', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(envelope([otherTodo], { total: 11, limit: 10, offset: 10 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?limit=10&offset=10');

    expect(await screen.findByText('Walk dog')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?limit=10&offset=10', undefined);
    expect(locationText()).toBe('/?limit=10&offset=10');
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 2 of 2');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 11 TODOs');
    expect(screen.getByRole('link', { name: /view/i }).getAttribute('href')).toBe(
      `/todos/${otherTodo.id}?limit=10&offset=10`,
    );
  });

  it('clamps an out-of-range URL offset to the last non-empty page and updates the URL', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([], { total: 11, limit: 10, offset: 20 })))
      .mockResolvedValueOnce(
        jsonResponse(envelope([otherTodo], { total: 11, limit: 10, offset: 10 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?limit=10&offset=20');

    expect(await screen.findByText('Walk dog')).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/api/v1/todos?limit=10&offset=20', undefined);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/v1/todos?limit=10&offset=10', undefined);
    expect(locationText()).toBe('/?limit=10&offset=10');
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 2 of 2');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 11 TODOs');
  });

  it('moves to the previous non-empty page after returning from deleting the last TODO', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(todo))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse(envelope([], { total: 10, limit: 10, offset: 10 })))
      .mockResolvedValueOnce(
        jsonResponse(envelope([otherTodo], { total: 10, limit: 10, offset: 0 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={[`/todos/${todo.id}/delete?limit=10&offset=10`]}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <TodoListPage />
                <LocationProbe />
              </>
            }
          />
          <Route path="/todos/:id/delete" element={<TodoDeletePage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /delete todo/i }));

    expect(await screen.findByText('Walk dog')).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/v1/todos?limit=10&offset=10', undefined);
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/v1/todos?limit=10&offset=0', undefined);
    expect(locationText()).toBe('/?limit=10&offset=0');
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 10 TODOs');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('pagination-next') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows the empty first page with offset=0 and disabled controls when the last TODO is deleted', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([], { total: 0, limit: 10, offset: 10 })))
      .mockResolvedValueOnce(jsonResponse(envelope([], { total: 0, limit: 10, offset: 0 })));
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?limit=10&offset=10');

    expect(await screen.findByTestId('todo-list-empty')).toBeTruthy();
    expect(locationText()).toBe('/?limit=10&offset=0');
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 0 TODOs');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('pagination-next') as HTMLButtonElement).disabled).toBe(true);
  });

  it('resets offset to 0 while retaining a custom limit after adding a TODO from a later page', async () => {
    const created = {
      ...todo,
      id: '33333333-3333-4333-8333-333333333333',
      description: 'Newest task',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([otherTodo], { total: 6, limit: 5, offset: 5 })))
      .mockResolvedValueOnce(jsonResponse(created, 201))
      .mockResolvedValueOnce(
        jsonResponse(envelope([created, todo], { total: 7, limit: 5, offset: 0 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?limit=5&offset=5');

    await screen.findByText('Walk dog');
    fireEvent.change(screen.getByLabelText(/new todo/i), {
      target: { value: 'Newest task' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(await screen.findByText('Newest task')).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/v1/todos?limit=5&offset=0', undefined);
    expect(locationText()).toBe('/?limit=5&offset=0');
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 2');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 7 TODOs');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() =>
      expect(
        screen.getByTestId(`todo-list-row-${created.id}`).textContent?.includes('Newest task'),
      ).toBe(true),
    );
  });
});
