import type { components } from '../generated/openapi';

export type Todo = components['schemas']['Todo'];
export type PaginatedTodos = components['schemas']['PaginatedTodos'];
type ErrorResponse = components['schemas']['ErrorResponse'];

export interface ListTodosParams {
  limit?: number;
  offset?: number;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(status: number, body: ErrorResponse | null, fallbackMessage = 'Request failed') {
    super(body?.error.message ?? fallbackMessage);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = body?.error.code ?? (status === 0 ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR');
    this.fieldErrors = body?.error.fieldErrors;
  }
}

const API_BASE = '/api/v1';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new ApiRequestError(0, null, 'Unable to reach the server');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let body: unknown = null;
  if (text.length > 0) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    throw new ApiRequestError(response.status, body as ErrorResponse | null);
  }

  return body as T;
}

const jsonHeaders = { 'Content-Type': 'application/json' };

export function listTodos(params: ListTodosParams = {}): Promise<PaginatedTodos> {
  const searchParams = new URLSearchParams();
  if (params.limit !== undefined) {
    searchParams.set('limit', String(params.limit));
  }
  if (params.offset !== undefined) {
    searchParams.set('offset', String(params.offset));
  }
  const query = searchParams.toString();
  return request<PaginatedTodos>(query ? `/todos?${query}` : '/todos');
}

export function createTodo(description: string): Promise<Todo> {
  return request<Todo>('/todos', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ description }),
  });
}

export function getTodo(todoId: string): Promise<Todo> {
  return request<Todo>(`/todos/${encodeURIComponent(todoId)}`);
}

export function updateTodo(todoId: string, description: string): Promise<Todo> {
  return request<Todo>(`/todos/${encodeURIComponent(todoId)}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify({ description }),
  });
}

export async function deleteTodo(todoId: string): Promise<void> {
  await request<void>(`/todos/${encodeURIComponent(todoId)}`, { method: 'DELETE' });
}
