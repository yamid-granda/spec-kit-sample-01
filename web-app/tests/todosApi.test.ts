import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { listTodos } from '../src/api/todos';

const page = {
  items: [],
  total: 0,
  limit: 10,
  offset: 0,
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

describe('listTodos API client', () => {
  it('requests the list endpoint without a query string when no parameters are provided', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(page));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listTodos()).resolves.toEqual(page);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos', undefined);
  });

  it('includes only the limit query parameter when only limit is provided', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(page));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listTodos({ limit: 5 })).resolves.toEqual(page);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?limit=5', undefined);
  });

  it('includes only the offset query parameter when only offset is provided', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(page));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listTodos({ offset: 10 })).resolves.toEqual(page);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?offset=10', undefined);
  });

  it('includes both limit and offset query parameters when both are provided', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(jsonResponse(page));
    vi.stubGlobal('fetch', fetchMock);

    await expect(listTodos({ limit: 25, offset: 50 })).resolves.toEqual(page);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/todos?limit=25&offset=50', undefined);
  });
});
