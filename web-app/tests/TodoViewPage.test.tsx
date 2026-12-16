import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoViewPage } from '../src/pages/TodoViewPage';

const todo = {
  id: '11111111-1111-4111-8111-111111111111',
  description: 'Buy milk',
  createdAt: '2026-12-15T12:00:00.000Z',
  updatedAt: '2026-12-15T13:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderView(initialEntry = `/todos/${todo.id}`) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/todos/:id" element={<TodoViewPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoViewPage', () => {
  it('loads and displays the TODO read-only with dates and a back link', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(todo)));

    renderView();

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    expect(screen.getByText(/created/i)).toBeTruthy();
    expect(screen.getByText(/updated/i)).toBeTruthy();
    const back = screen.getByRole('link', { name: /back to todo list/i });
    expect(back.getAttribute('href')).toBe('/');
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('preserves the list query string on the back link', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(todo)));

    renderView(`/todos/${todo.id}?limit=25&offset=50&foo=bar`);

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    const back = screen.getByRole('link', { name: /back to todo list/i });
    expect(back.getAttribute('href')).toBe('/?limit=25&offset=50&foo=bar');
  });

  it('shows a clear error instead of stale data when storage is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
        ),
    );

    renderView();

    expect((await screen.findByRole('alert')).textContent).toBe('Storage unavailable');
    expect(screen.queryByText('Buy milk')).toBeNull();
  });

  it('shows a not-found message with a link back to the list for missing TODOs', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              code: 'NOT_FOUND',
              message: 'TODO not found',
            },
          },
          404,
        ),
      ),
    );

    renderView();

    expect(await screen.findByText(/todo not found/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /back to todo list/i }).getAttribute('href')).toBe('/');
  });
});
