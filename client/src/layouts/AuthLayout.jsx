import { Outlet } from 'react-router';
import { Logo } from '../components/ui/Icon.jsx';

export function AuthLayout() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <Logo textClassName="text-slate-900 text-2xl" />
          <p className="mt-1 text-sm text-slate-500">Build. Analyze. Prioritize. Convert.</p>
        </div>
        <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200 sm:p-8">
          <Outlet />
        </div>
      </div>
    </main>
  );
}
