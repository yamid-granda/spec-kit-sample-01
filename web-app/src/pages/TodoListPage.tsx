import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiRequestError, createTodo, listTodos, type Todo } from '../api/todos';
import { formatDate } from '../lib/format';

export function TodoListPage() {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadTodos = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await listTodos();
      setTodos(items);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load TODOs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTodos();
  }, [loadTodos]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = description.trim();
    if (!trimmed) {
      setFormError('Description is required');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      await createTodo(trimmed);
      setDescription('');
      await loadTodos();
    } catch (error) {
      if (error instanceof ApiRequestError && error.fieldErrors?.description) {
        setFormError(error.fieldErrors.description);
      } else {
        setFormError(error instanceof Error ? error.message : 'Failed to create TODO');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">TODO List</h1>
        <p className="mt-1 text-sm text-slate-600">
          Capture tasks and manage them from the actions column.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-2 rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
      >
        <label htmlFor="new-todo" className="block text-sm font-medium text-slate-700">
          New TODO
        </label>
        <div className="flex flex-col gap-2 lg:flex-row">
          <input
            id="new-todo"
            name="description"
            type="text"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What needs to be done?"
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {submitting ? 'Adding...' : 'Add TODO'}
          </button>
        </div>
        {formError ? (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        ) : null}
      </form>

      {loading ? <p className="text-sm text-slate-600">Loading TODOs...</p> : null}
      {loadError ? (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : null}
      {!loading && !loadError && todos.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          No TODOs yet.
        </p>
      ) : null}

      {!loading && !loadError && todos.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Description
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Created
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Updated
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {todos.map((todo) => (
                <tr key={todo.id} className="border-t border-slate-200 align-top">
                  <td className="break-words px-3 py-2 text-slate-900">{todo.description}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-600">
                    <time dateTime={todo.createdAt}>{formatDate(todo.createdAt)}</time>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-600">
                    <time dateTime={todo.updatedAt}>{formatDate(todo.updatedAt)}</time>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-col gap-1 text-xs font-medium lg:flex-row lg:gap-3">
                      <Link
                        to={`/todos/${todo.id}`}
                        aria-label={`View ${todo.description}`}
                        className="text-slate-700 underline hover:text-slate-900"
                      >
                        View
                      </Link>
                      <Link
                        to={`/todos/${todo.id}/edit`}
                        aria-label={`Edit ${todo.description}`}
                        className="text-slate-700 underline hover:text-slate-900"
                      >
                        Edit
                      </Link>
                      <Link
                        to={`/todos/${todo.id}/delete`}
                        aria-label={`Delete ${todo.description}`}
                        className="text-red-700 underline hover:text-red-900"
                      >
                        Delete
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
