import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useLocation,
  useNavigationType,
} from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoListPage } from '../src/pages/TodoListPage';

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

function LocationProbe() {
  const location = useLocation();
  const navigationType = useNavigationType();
  return (
    <div data-testid="location-display">{`${location.pathname}${location.search}|${navigationType}`}</div>
  );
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
    expect(locationText()).toBe('/?limit=10&offset=0|REPLACE');

    const view = screen.getByRole('link', { name: /view/i });
    const edit = screen.getByRole('link', { name: /edit/i });
    const remove = screen.getByRole('link', { name: /delete/i });

    expect(view.getAttribute('href')).toBe(`/todos/${todo.id}?limit=10&offset=0`);
    expect(edit.getAttribute('href')).toBe(`/todos/${todo.id}/edit?limit=10&offset=0`);
    expect(remove.getAttribute('href')).toBe(`/todos/${todo.id}/delete?limit=10&offset=0`);
  });

  it('loads a directly opened configured URL and preserves its query string on row links', async () => {
    const pageItems = makeTodos(2, 50);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(envelope(pageItems, { total: 75, limit: 25, offset: 50 })),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?foo=bar&limit=25&offset=50');

    expect(await screen.findByText('TODO 51')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?limit=25&offset=50', undefined);
    expect(locationText()).toBe('/?foo=bar&limit=25&offset=50|POP');
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 3 of 3');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 75 TODOs');
    const firstRow = pageItems[0];
    expect(
      screen.getByRole('link', { name: `View ${firstRow.description}` }).getAttribute('href'),
    ).toBe(`/todos/${firstRow.id}?foo=bar&limit=25&offset=50`);
    expect(
      screen.getByRole('link', { name: `Edit ${firstRow.description}` }).getAttribute('href'),
    ).toBe(`/todos/${firstRow.id}/edit?foo=bar&limit=25&offset=50`);
    expect(
      screen.getByRole('link', { name: `Delete ${firstRow.description}` }).getAttribute('href'),
    ).toBe(`/todos/${firstRow.id}/delete?foo=bar&limit=25&offset=50`);
  });

  it('normalizes invalid, repeated, non-canonical, and unrelated-only URLs per field', async () => {
    const fetchMock = vi.fn().mockImplementation((input: string) => {
      const url = new URL(input, 'http://localhost');
      const limit = Number(url.searchParams.get('limit') ?? '10');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      return jsonResponse(envelope([todo], { total: offset + 1, limit, offset }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const renderAndWait = async (entry: string) => {
      const { unmount } = renderList(entry);
      expect(await screen.findByText('Buy milk')).toBeTruthy();
      return unmount;
    };

    let unmount = await renderAndWait('/?limit=101&offset=abc');
    expect(locationText()).toBe('/?limit=10&offset=0|REPLACE');
    unmount();

    unmount = await renderAndWait('/?limit=101&offset=10');
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/todos?limit=10&offset=10', undefined);
    expect(locationText()).toBe('/?limit=10&offset=10|REPLACE');
    unmount();

    unmount = await renderAndWait('/?limit=010&offset=020');
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/todos?limit=10&offset=20', undefined);
    expect(locationText()).toBe('/?limit=10&offset=20|REPLACE');
    unmount();

    unmount = await renderAndWait('/?limit=10&limit=20&offset=0');
    expect(locationText()).toBe('/?limit=10&offset=0|REPLACE');
    unmount();

    unmount = await renderAndWait('/?foo=bar');
    expect(locationText()).toBe('/?foo=bar&limit=10&offset=0|REPLACE');
    unmount();
  });

  it('handles limit=0 with accurate metadata and disabled controls', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope([], { total: 5, limit: 0, offset: 0 })));
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?limit=0&offset=0');

    expect(await screen.findByTestId('todo-list-page-status')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?limit=0&offset=0', undefined);
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 1');
    expect(screen.getByTestId('todo-list-total').textContent).toBe('Total: 5 TODOs');
    expect(screen.queryByTestId('todo-list-table')).toBeNull();
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('pagination-next') as HTMLButtonElement).disabled).toBe(true);
    expect(locationText()).toBe('/?limit=0&offset=0|POP');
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
    expect(locationText()).toBe('/?limit=10&offset=10|PUSH');
    expect((screen.getByTestId('pagination-previous') as HTMLButtonElement).disabled).toBe(false);
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/v1/todos?limit=10&offset=10', undefined);

    fireEvent.click(screen.getByTestId('pagination-previous'));

    expect(await screen.findByText('TODO 1')).toBeTruthy();
    expect(screen.getByTestId('todo-list-page-status').textContent).toBe('Page 1 of 3');
    expect(locationText()).toBe('/?limit=10&offset=0|PUSH');
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/v1/todos?limit=10&offset=0', undefined);
  });

  it('keeps a custom limit as the page step and preserves unrelated query parameters', async () => {
    const firstPage = makeTodos(5, 0);
    const secondPage = makeTodos(5, 5);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope(firstPage, { total: 11, limit: 5, offset: 0 })))
      .mockResolvedValueOnce(jsonResponse(envelope(secondPage, { total: 11, limit: 5, offset: 5 })))
      .mockResolvedValueOnce(jsonResponse(envelope(firstPage, { total: 11, limit: 5, offset: 0 })));
    vi.stubGlobal('fetch', fetchMock);

    renderList('/?foo=bar&limit=5&offset=0');

    expect(await screen.findByText('TODO 1')).toBeTruthy();
    fireEvent.click(screen.getByTestId('pagination-next'));
    expect(await screen.findByText('TODO 6')).toBeTruthy();
    expect(locationText()).toBe('/?foo=bar&limit=5&offset=5|PUSH');
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/v1/todos?limit=5&offset=5', undefined);

    fireEvent.click(screen.getByTestId('pagination-previous'));
    expect(await screen.findByText('TODO 1')).toBeTruthy();
    expect(locationText()).toBe('/?foo=bar&limit=5&offset=0|PUSH');
  });

  it('restores pages on browser back and forward and ignores stale responses', async () => {
    const page0 = makeTodos(10, 0);
    const page2 = makeTodos(10, 10);
    const page3 = makeTodos(5, 20);
    let resolveSlow: (response: Response) => void = () => undefined;
    let resolveFast: (response: Response) => void = () => undefined;
    const slow = new Promise<Response>((resolve) => {
      resolveSlow = resolve;
    });
    const fast = new Promise<Response>((resolve) => {
      resolveFast = resolve;
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(envelope(page0, { total: 25, limit: 10, offset: 0 })))
      .mockImplementationOnce(() => slow)
      .mockImplementationOnce(() => fast)
      .mockResolvedValueOnce(jsonResponse(envelope(page2, { total: 25, limit: 10, offset: 10 })))
      .mockResolvedValueOnce(jsonResponse(envelope(page3, { total: 25, limit: 10, offset: 20 })));
    vi.stubGlobal('fetch', fetchMock);

    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <>
              <TodoListPage />
              <LocationProbe />
            </>
          ),
        },
      ],
      { initialEntries: ['/?limit=10&offset=0'] },
    );
    render(<RouterProvider router={router} />);

    expect(await screen.findByText('TODO 1')).toBeTruthy();
    fireEvent.click(screen.getByTestId('pagination-next'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    await act(async () => {
      await router.navigate('/?limit=10&offset=20');
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    await act(async () => {
      resolveFast(jsonResponse(envelope(page3, { total: 25, limit: 10, offset: 20 })));
    });
    expect(await screen.findByText('TODO 21')).toBeTruthy();
    expect(locationText()).toBe('/?limit=10&offset=20|PUSH');

    await act(async () => {
      resolveSlow(jsonResponse(envelope(page2, { total: 25, limit: 10, offset: 10 })));
    });
    await waitFor(() => expect(screen.queryByText('TODO 11')).toBeNull());
    expect(screen.getByText('TODO 21')).toBeTruthy();

    await act(async () => {
      await router.navigate(-1);
    });
    expect(await screen.findByText('TODO 11')).toBeTruthy();
    expect(locationText()).toBe('/?limit=10&offset=10|POP');
    await act(async () => {
      await router.navigate(1);
    });
    expect(await screen.findByText('TODO 21')).toBeTruthy();
    expect(locationText()).toBe('/?limit=10&offset=20|POP');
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

    renderList('/?limit=10&offset=0');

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

    renderList('/?limit=10&offset=0');

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    fireEvent.click(screen.getByTestId('pagination-next'));

    expect(await screen.findByTestId('todo-list-error')).toBeTruthy();
    expect(screen.getByTestId('todo-list-error').textContent).toBe('Storage unavailable');
    expect(screen.queryByText('Buy milk')).toBeNull();
    expect(screen.queryByTestId('todo-list-table')).toBeNull();
    expect(screen.queryByTestId('todo-list-empty')).toBeNull();
    expect(screen.queryByTestId('pagination-next')).toBeNull();
    expect(locationText()).toBe('/?limit=10&offset=10|PUSH');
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

    renderList('/?limit=10&offset=0');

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

    renderList('/?limit=10&offset=0');

    await screen.findByTestId('todo-list-empty');
    fireEvent.change(screen.getByLabelText(/new todo/i), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(screen.getByText('Description is required')).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });
});
