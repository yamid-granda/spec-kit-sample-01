import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { ApiRequestError, getTodo, type Todo } from '../api/todos';
import { formatDate } from '../lib/format';
import { listPathWithSearch } from '../lib/listUrlParams';
import { NotFoundPage } from './NotFoundPage';

export function TodoViewPage() {
  const { id } = useParams();
  const location = useLocation();
  const listPath = listPathWithSearch(location.search);
  const [todo, setTodo] = useState<Todo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setError(null);
    getTodo(id)
      .then((item) => {
        if (!cancelled) {
          setTodo(item);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) {
          return;
        }
        if (err instanceof ApiRequestError && err.status === 404) {
          setNotFound(true);
        } else {
          setError(err instanceof Error ? err.message : 'Failed to load TODO');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <p className="text-sm text-slate-600">Loading TODO...</p>;
  }
  if (notFound) {
    return <NotFoundPage message="TODO not found" backPath={listPath} />;
  }
  if (error) {
    return (
      <p
        role="alert"
        className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
      >
        {error}
      </p>
    );
  }
  if (!todo) {
    return null;
  }

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:p-6">
      <h1 className="text-xl font-semibold text-slate-900">TODO details</h1>
      <dl className="space-y-3">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Description
          </dt>
          <dd className="mt-1 break-words text-sm text-slate-900">{todo.description}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Created</dt>
          <dd className="mt-1 text-sm text-slate-700">
            <time dateTime={todo.createdAt}>{formatDate(todo.createdAt)}</time>
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Updated</dt>
          <dd className="mt-1 text-sm text-slate-700">
            <time dateTime={todo.updatedAt}>{formatDate(todo.updatedAt)}</time>
          </dd>
        </div>
      </dl>
      <Link
        to={listPath}
        className="inline-flex rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
      >
        Back to TODO list
      </Link>
    </section>
  );
}
