import type { ReactNode } from 'react';
import { Link } from 'react-router';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-4 lg:px-8">
          <Link to="/" className="text-lg font-semibold text-slate-900">
            Todos
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl px-4 py-6 lg:px-8 lg:py-10">{children}</main>
    </div>
  );
}
