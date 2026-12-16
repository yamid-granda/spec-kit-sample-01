import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ApiRequestError, deleteTodo, getTodo, type Todo } from '../api/todos';
import { formatDate } from '../lib/format';
import { listPathWithSearch } from '../lib/listUrlParams';
import { NotFoundPage } from './NotFoundPage';

export function TodoDeletePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const listPath = listPathWithSearch(location.search);
  const [todo, setTodo] = useState<Todo | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    getTodo(id)
      .then((item) => {
        if (!cancelled) {
          setTodo(item);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        if (error instanceof ApiRequestError && error.status === 404) {
          setNotFound(true);
        } else {
          setLoadError(error instanceof Error ? error.message : 'Failed to load TODO');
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

  async function handleConfirm() {
    if (!id) {
      setNotFound(true);
      return;
    }

    setDeleting(true);
    setActionError(null);
    try {
      await deleteTodo(id);
      navigate(listPath);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) {
        setNotFound(true);
      } else {
        setActionError(error instanceof Error ? error.message : 'Failed to delete TODO');
      }
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-600">Loading TODO...</p>;
  }
  if (notFound) {
    return <NotFoundPage message="TODO not found" backPath={listPath} />;
  }
  if (loadError) {
    return (
      <p
        role="alert"
        className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
      >
        {loadError}
      </p>
    );
  }
  if (!todo) {
    return null;
  }

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:p-6">
      <h1 className="text-xl font-semibold text-slate-900">Delete TODO</h1>
      <p className="text-sm text-slate-600">
        This action permanently removes the TODO. Confirm to continue or cancel to keep it.
      </p>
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
      {actionError ? (
        <p role="alert" className="text-sm text-red-700">
          {actionError}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={deleting}
          onClick={() => void handleConfirm()}
          className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-60"
        >
          {deleting ? 'Deleting...' : 'Delete TODO'}
        </button>
        <button
          type="button"
          onClick={() => navigate(listPath)}
          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
      <Link to={listPath} className="inline-block text-sm font-medium text-slate-700 underline">
        Back to TODO list
      </Link>
    </section>
  );
}
