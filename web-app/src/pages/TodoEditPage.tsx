import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ApiRequestError, getTodo, updateTodo } from '../api/todos';
import { listPathWithSearch } from '../lib/listUrlParams';
import { NotFoundPage } from './NotFoundPage';

export function TodoEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const listPath = listPathWithSearch(location.search);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
      .then((todo) => {
        if (!cancelled) {
          setDescription(todo.description);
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = description.trim();
    if (!trimmed) {
      setFormError('Description is required');
      return;
    }
    if (!id) {
      setNotFound(true);
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      await updateTodo(id, trimmed);
      navigate(listPath);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) {
        setNotFound(true);
      } else if (error instanceof ApiRequestError && error.fieldErrors?.description) {
        setFormError(error.fieldErrors.description);
      } else {
        setFormError(error instanceof Error ? error.message : 'Failed to update TODO');
      }
    } finally {
      setSaving(false);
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

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:p-6">
      <h1 className="text-xl font-semibold text-slate-900">Edit TODO</h1>
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <label htmlFor="edit-description" className="block text-sm font-medium text-slate-700">
            Description
          </label>
          <input
            id="edit-description"
            name="description"
            type="text"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-500 focus:outline-none"
          />
        </div>
        {formError ? (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={() => navigate(listPath)}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </form>
      <Link to={listPath} className="inline-block text-sm font-medium text-slate-700 underline">
        Back to TODO list
      </Link>
    </section>
  );
}
