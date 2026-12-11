import { EmptyState } from '../components/ui/EmptyState.jsx';
import { PageHeader } from '../components/ui/PageHeader.jsx';

/** Stand-in for pages that later tasks build, so routing and role access can be tested now. */
export function PlaceholderPage({ title, task }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="rounded-lg bg-white ring-1 ring-slate-200">
        <EmptyState
          title={`${title} is coming soon`}
          message={`This page is built in Task ${task}.`}
        />
      </div>
    </>
  );
}
