import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../components/data/DataTable.jsx';
import { Pagination } from '../../components/data/Pagination.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Select } from '../../components/ui/Select.jsx';
import { Tabs } from '../../components/ui/Tabs.jsx';
import {
  canAssignTasks,
  canDeleteTask,
  isOverdue,
  OPEN_TASK_STATUSES,
  TASK_VIEWS,
} from '../../constants/tasks.js';
import { TaskFormModal } from '../../features/tasks/components/TaskFormModal.jsx';
import { TaskStatusBadge } from '../../features/tasks/components/TaskStatusBadge.jsx';
import {
  useDeleteTask,
  useTaskAssignees,
  useTasks,
  useUpdateTask,
} from '../../features/tasks/tasks.hooks.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';
import { cn } from '../../utils/cn.js';
import { formatDateTime } from '../../utils/formatters.js';

const EMPTY = {
  pending: ['No pending tasks', 'Tasks you create or are given appear here.'],
  overdue: ['Nothing overdue', 'Tasks past their due date appear here.'],
  completed: ['No completed tasks yet', 'Tasks you mark complete appear here.'],
};

function DueDate({ task, completed }) {
  if (completed) return formatDateTime(task.completedAt);
  return (
    <span className={cn(isOverdue(task) && 'font-medium text-red-700')}>
      {formatDateTime(task.dueDate)}
    </span>
  );
}

function TaskTitle({ task, completed }) {
  return (
    <div className="min-w-36">
      <p className="font-medium text-slate-900">{task.title}</p>
      {task.description && (
        <p className="line-clamp-2 text-xs text-slate-500">{task.description}</p>
      )}
      {(task.lead || task.company) && (
        <p className="mt-0.5 text-xs">
          {task.lead && (
            <Link to={`/leads/${task.lead._id}`} className="text-indigo-700 hover:underline">
              {task.lead.title}
            </Link>
          )}
          {task.lead && task.company && <span className="text-slate-400"> · </span>}
          {task.company && (
            <Link to={`/companies/${task.company._id}`} className="text-indigo-700 hover:underline">
              {task.company.name}
            </Link>
          )}
        </p>
      )}
      {/* Small screens: the due date and status columns are hidden, so show them here. */}
      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 sm:hidden">
        <span>
          {completed ? 'Completed ' : 'Due '}
          <DueDate task={task} completed={completed} />
        </span>
        {!completed && <TaskStatusBadge status={isOverdue(task) ? 'Overdue' : task.status} />}
      </p>
    </div>
  );
}

export default function TasksPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useQueryParams({ view: 'pending' });
  const [editing, setEditing] = useState(null); // null | 'new' | task
  const [deleting, setDeleting] = useState(null);
  const assignees = useTaskAssignees();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const view = TASK_VIEWS.some((v) => v.id === params.view) ? params.view : 'pending';

  const query = useTasks({
    view,
    assignedTo: params.assignedTo || undefined,
    page: Number(params.page) || 1,
    limit: 20,
  });

  const complete = async (task) => {
    try {
      await update.mutateAsync({ id: task._id, status: 'Completed' });
      toast.success(`“${task.title}” marked complete`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(deleting._id);
      toast.success(`“${deleting.title}” has been deleted`);
      setDeleting(null);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const columns = [
    {
      key: 'title',
      header: 'Task',
      render: (task) => <TaskTitle task={task} completed={view === 'completed'} />,
    },
    {
      key: 'dueDate',
      header: view === 'completed' ? 'Completed' : 'Due',
      className: 'hidden sm:table-cell whitespace-nowrap',
      render: (task) => <DueDate task={task} completed={view === 'completed'} />,
    },
    {
      key: 'status',
      header: 'Status',
      className: 'hidden sm:table-cell',
      render: (task) => <TaskStatusBadge status={isOverdue(task) ? 'Overdue' : task.status} />,
    },
    ...(canAssignTasks(user.role)
      ? [
          {
            key: 'assignedTo',
            header: 'Assigned to',
            className: 'hidden md:table-cell',
            render: (task) =>
              task.assignedTo?._id === user._id ? 'Me' : (task.assignedTo?.name ?? '—'),
          },
        ]
      : []),
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right whitespace-nowrap',
      render: (task) => (
        <div className="flex flex-col items-end gap-1 xl:flex-row xl:justify-end">
          {(OPEN_TASK_STATUSES.includes(task.status) || task.status === 'Overdue') && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => complete(task)}
              disabled={update.isPending}
              aria-label={`Mark “${task.title}” complete`}
            >
              <span aria-hidden="true">✓</span>
              <span className="hidden xl:inline">Complete</span>
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEditing(task)}
            aria-label={`Edit “${task.title}”`}
          >
            Edit
          </Button>
          {canDeleteTask(user, task) && (
            <Button
              size="sm"
              variant="ghost"
              className="text-red-700 hover:bg-red-50"
              onClick={() => setDeleting(task)}
              aria-label={`Delete “${task.title}”`}
            >
              <span aria-hidden="true">✕</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  const [emptyTitle, emptyMessage] = EMPTY[view];
  const table = (
    <>
      <DataTable
        caption={`${TASK_VIEWS.find((v) => v.id === view).label} tasks`}
        columns={columns}
        rows={query.data?.items}
        isLoading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
      />
      {query.data && (
        <Pagination {...query.data.meta} onPageChange={(page) => setParams({ page })} />
      )}
    </>
  );

  return (
    <>
      <PageHeader
        title="Tasks"
        description="Follow-ups for your companies and leads."
        actions={<Button onClick={() => setEditing('new')}>+ New task</Button>}
      />
      {assignees && (
        <div className="mb-4 max-w-xs">
          <label htmlFor="task-assignee-filter" className="sr-only">
            Assigned to
          </label>
          <Select
            id="task-assignee-filter"
            value={params.assignedTo ?? ''}
            onChange={(event) => setParams({ assignedTo: event.target.value })}
            placeholder={user.role === 'admin' ? 'Everyone' : 'Me and my team'}
            options={assignees.map((person) => ({
              value: person._id,
              label: person._id === user._id ? `Me (${person.name})` : person.name,
            }))}
          />
        </div>
      )}
      <Tabs
        label="Task views"
        active={view}
        onChange={(next) => setParams({ view: next })}
        tabs={TASK_VIEWS.map((v) => ({ ...v, content: v.id === view ? table : null }))}
      />
      <TaskFormModal
        open={editing !== null}
        task={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Delete task?"
        message={deleting ? `“${deleting.title}” will be deleted permanently.` : ''}
        confirmLabel="Delete"
        isLoading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
