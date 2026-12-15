import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoDeletePage } from '../src/pages/TodoDeletePage';

const todo = {
  id: '11111111-1111-4111-8111-111111111111',
  description: 'Buy milk',
  createdAt: '2026-12-15T12:00:00.000Z',
  updatedAt: '2026-12-15T12:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderDelete() {
  return render(
    <MemoryRouter initialEntries={[`/todos/${todo.id}/delete`]}>
      <Routes>
        <Route path="/" element={<div>List page</div>} />
        <Route path="/todos/:id/delete" element={<TodoDeletePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoDeletePage', () => {
  it('shows the TODO and deletes it after confirmation, then returns to the list', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(todo))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    renderDelete();

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /delete todo/i }));

    expect(await screen.findByText('List page')).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `/api/v1/todos/${todo.id}`,
      expect.objectContaining({ method: 'DELETE' }),
    );
  });

  it('cancels without deleting and returns to the list', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(todo));
    vi.stubGlobal('fetch', fetchMock);

    renderDelete();

    await screen.findByText('Buy milk');
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(await screen.findByText('List page')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows a clear error when loading or deleting fails due to storage unavailability', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
        ),
    );

    const { unmount } = renderDelete();

    expect((await screen.findByRole('alert')).textContent).toBe('Storage unavailable');
    expect(screen.queryByRole('button', { name: /delete todo/i })).toBeNull();
    unmount();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(todo))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderDelete();

    await screen.findByText('Buy milk');
    fireEvent.click(screen.getByRole('button', { name: /delete todo/i }));

    expect((await screen.findByRole('alert')).textContent).toBe('Storage unavailable');
    expect(screen.queryByText('List page')).toBeNull();
    expect(screen.getByRole('button', { name: /delete todo/i })).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });

  it('shows a not-found message for a missing TODO', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: { code: 'NOT_FOUND', message: 'TODO not found' },
          },
          404,
        ),
      ),
    );

    renderDelete();

    expect(await screen.findByText(/todo not found/i)).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /back to todo list/i }).getAttribute('href')).toBe(
        '/',
      ),
    );
  });
});
