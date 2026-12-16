import { Link } from 'react-router';

export function NotFoundPage({
  message = 'Page not found',
  backPath = '/',
}: {
  message?: string;
  backPath?: string;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-xl font-semibold text-slate-900">{message}</h1>
      <p className="mt-2 text-sm text-slate-600">The requested resource could not be found.</p>
      <Link
        to={backPath}
        className="mt-4 inline-flex rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
      >
        Back to TODO list
      </Link>
    </section>
  );
}
