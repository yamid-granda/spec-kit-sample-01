import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoEditPage } from '../src/pages/TodoEditPage';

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

function renderEdit() {
  return render(
    <MemoryRouter initialEntries={[`/todos/${todo.id}/edit`]}>
      <Routes>
        <Route path="/" element={<div>List page</div>} />
        <Route path="/todos/:id/edit" element={<TodoEditPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoEditPage', () => {
  it('prefills the description, saves changes, and returns to the list', async () => {
    const updated = { ...todo, description: 'Buy oat milk' };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(todo))
      .mockResolvedValueOnce(jsonResponse(updated));
    vi.stubGlobal('fetch', fetchMock);

    renderEdit();

    const input = (await screen.findByLabelText(/description/i)) as HTMLInputElement;
    expect(input.value).toBe('Buy milk');

    fireEvent.change(input, { target: { value: 'Buy oat milk' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText('List page')).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      `/api/v1/todos/${todo.id}`,
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ description: 'Buy oat milk' }),
      }),
    );
  });

  it('cancels without saving and returns to the list', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(todo));
    vi.stubGlobal('fetch', fetchMock);

    renderEdit();

    await screen.findByLabelText(/description/i);
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    expect(await screen.findByText('List page')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows validation feedback for empty descriptions and does not patch', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(todo));
    vi.stubGlobal('fetch', fetchMock);

    renderEdit();

    const input = await screen.findByLabelText(/description/i);
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(await screen.findByText('Description is required')).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  });

  it('shows a clear error when loading or saving fails due to storage unavailability', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
        ),
    );

    const { unmount } = renderEdit();

    expect((await screen.findByRole('alert')).textContent).toBe('Storage unavailable');
    expect(screen.queryByLabelText(/description/i)).toBeNull();
    unmount();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(todo))
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'Storage unavailable' } }, 500),
      );
    vi.stubGlobal('fetch', fetchMock);

    renderEdit();

    const input = await screen.findByLabelText(/description/i);
    fireEvent.change(input, { target: { value: 'Buy oat milk' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect((await screen.findByRole('alert')).textContent).toBe('Storage unavailable');
    expect(screen.getByText('Edit TODO')).toBeTruthy();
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

    renderEdit();

    expect(await screen.findByText(/todo not found/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /back to todo list/i }).getAttribute('href')).toBe('/');
  });
});
