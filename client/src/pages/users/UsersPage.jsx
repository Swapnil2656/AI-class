import { useState } from 'react';
import { DataTable } from '../../components/data/DataTable.jsx';
import { FilterBar } from '../../components/data/FilterBar.jsx';
import { Pagination } from '../../components/data/Pagination.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ROLE_LABELS, ROLE_VALUES, ROLES } from '../../constants/roles.js';
import { UserFormModal } from '../../features/users/components/UserFormModal.jsx';
import { useDeactivateUser, useUpdateUser, useUsers } from '../../features/users/users.hooks.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDate } from '../../utils/formatters.js';

const ROLE_TONES = {
  [ROLES.ADMIN]: 'purple',
  [ROLES.SALES_MANAGER]: 'blue',
  [ROLES.SALES_REP]: 'green',
  [ROLES.MARKETING_MANAGER]: 'yellow',
};

const FILTERS = [
  {
    name: 'role',
    label: 'Role',
    options: ROLE_VALUES.map((value) => ({ value, label: ROLE_LABELS[value] })),
  },
  {
    name: 'isActive',
    label: 'Status',
    options: [
      { value: 'true', label: 'Active' },
      { value: 'false', label: 'Inactive' },
    ],
  },
];

export default function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const [params, setParams] = useQueryParams({ sort: 'name' });
  const [editing, setEditing] = useState(null); // null = closed, {} = create, user = edit
  const [toDeactivate, setToDeactivate] = useState(null);

  const page = Number(params.page) || 1;
  const usersQuery = useUsers({
    page,
    limit: 20,
    sort: params.sort,
    role: params.role,
    isActive: params.isActive,
  });
  const managersQuery = useUsers({ role: ROLES.SALES_MANAGER, isActive: 'true', limit: 100 });
  const managers = managersQuery.data?.items ?? [];
  const managerName = (id) => managers.find((m) => m._id === id)?.name ?? '—';

  const deactivate = useDeactivateUser();
  const update = useUpdateUser();

  const confirmDeactivate = async () => {
    try {
      await deactivate.mutateAsync(toDeactivate._id);
      toast.success(`${toDeactivate.name} has been deactivated`);
      setToDeactivate(null);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const reactivate = async (user) => {
    try {
      await update.mutateAsync({ id: user._id, isActive: true });
      toast.success(`${user.name} has been reactivated`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Name',
      sortField: 'name',
      render: (u) => (
        <div>
          <p className="font-medium text-slate-900">{u.name}</p>
          <p className="text-xs text-slate-500 sm:hidden">{u.email}</p>
        </div>
      ),
    },
    { key: 'email', header: 'Email', sortField: 'email', className: 'hidden sm:table-cell' },
    {
      key: 'role',
      header: 'Role',
      render: (u) => <Badge tone={ROLE_TONES[u.role]}>{ROLE_LABELS[u.role]}</Badge>,
    },
    {
      key: 'manager',
      header: 'Manager',
      className: 'hidden md:table-cell',
      render: (u) => (u.role === ROLES.SALES_REP ? managerName(u.manager) : '—'),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (u) => (
        <Badge tone={u.isActive ? 'green' : 'gray'}>{u.isActive ? 'Active' : 'Inactive'}</Badge>
      ),
    },
    {
      key: 'createdAt',
      header: 'Joined',
      sortField: 'createdAt',
      className: 'hidden lg:table-cell',
      render: (u) => formatDate(u.createdAt),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (u) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing(u)}
            aria-label={`Edit ${u.name}`}
          >
            Edit
          </Button>
          {u._id !== me._id &&
            (u.isActive ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600"
                onClick={() => setToDeactivate(u)}
                aria-label={`Deactivate ${u.name}`}
              >
                Deactivate
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => reactivate(u)}
                aria-label={`Reactivate ${u.name}`}
              >
                Reactivate
              </Button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Users"
        description="Create accounts, assign roles and sales teams, and deactivate users who leave."
        actions={<Button onClick={() => setEditing({})}>+ Add user</Button>}
      />
      <FilterBar
        filters={FILTERS}
        values={params}
        onChange={(name, value) => setParams({ [name]: value })}
        onReset={() => setParams({ role: '', isActive: '' })}
      />
      <DataTable
        caption="Users"
        columns={columns}
        rows={usersQuery.data?.items}
        isLoading={usersQuery.isPending}
        error={usersQuery.error}
        onRetry={usersQuery.refetch}
        sort={params.sort}
        onSortChange={(sort) => setParams({ sort })}
        emptyTitle="No users match these filters"
      />
      {usersQuery.data?.meta && (
        <Pagination {...usersQuery.data.meta} onPageChange={(next) => setParams({ page: next })} />
      )}

      <UserFormModal
        open={editing !== null}
        user={editing?._id ? editing : null}
        managers={managers}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        open={Boolean(toDeactivate)}
        title="Deactivate user?"
        message={`${toDeactivate?.name} will be signed out and can no longer log in. Their records stay in place, and you can reactivate them later.`}
        confirmLabel="Deactivate"
        isLoading={deactivate.isPending}
        onConfirm={confirmDeactivate}
        onCancel={() => setToDeactivate(null)}
      />
    </>
  );
}
