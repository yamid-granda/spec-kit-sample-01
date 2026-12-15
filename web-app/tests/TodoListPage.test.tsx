import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { TodoListPage } from '../src/pages/TodoListPage';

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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TodoListPage', () => {
  it('renders persisted TODOs with an actions column containing view, edit, and delete', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([todo]))
      .mockResolvedValueOnce(jsonResponse([todo]));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <TodoListPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Buy milk')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /actions/i })).toBeTruthy();

    const view = screen.getByRole('link', { name: /view/i });
    const edit = screen.getByRole('link', { name: /edit/i });
    const remove = screen.getByRole('link', { name: /delete/i });

    expect(view.getAttribute('href')).toBe(`/todos/${todo.id}`);
    expect(edit.getAttribute('href')).toBe(`/todos/${todo.id}/edit`);
    expect(remove.getAttribute('href')).toBe(`/todos/${todo.id}/delete`);
  });

  it('adds a TODO and refreshes the list', async () => {
    const created = {
      ...todo,
      id: '22222222-2222-4222-8222-222222222222',
      description: 'Walk dog',
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse([todo]))
      .mockResolvedValueOnce(jsonResponse(created, 201))
      .mockResolvedValueOnce(jsonResponse([created, todo]));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <TodoListPage />
      </MemoryRouter>,
    );

    await screen.findByText('Buy milk');
    fireEvent.change(screen.getByLabelText(/new todo/i), {
      target: { value: 'Walk dog' },
    });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(await screen.findByText('Walk dog')).toBeTruthy();
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      '/api/v1/todos',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ description: 'Walk dog' }),
      }),
    );
  });

  it('shows validation feedback for empty descriptions and does not call the API', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter>
        <TodoListPage />
      </MemoryRouter>,
    );

    await screen.findByText(/no todos/i);
    fireEvent.change(screen.getByLabelText(/new todo/i), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(screen.getByText('Description is required')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
