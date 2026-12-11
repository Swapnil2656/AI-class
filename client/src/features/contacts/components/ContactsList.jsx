import { useCallback, useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../../components/data/DataTable.jsx';
import { Pagination } from '../../../components/data/Pagination.jsx';
import { SearchInput } from '../../../components/data/SearchInput.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog.jsx';
import { canDeleteContacts, canEditContacts } from '../../../constants/contacts.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { useToast } from '../../../hooks/useToast.js';
import { useContacts, useDeleteContact } from '../contacts.hooks.js';
import { ContactFormModal } from './ContactFormModal.jsx';

const fullName = (c) => `${c.firstName} ${c.lastName}`;

/**
 * Searchable, paginated contacts table with add / edit / delete. Used by the Contacts page
 * (params in the URL, any company) and a company's Contacts tab (`company` fixed).
 */
export function ContactsList({ params, setParams, company }) {
  const { user } = useAuth();
  const toast = useToast();
  const [editing, setEditing] = useState(null); // null = closed, {} = create, contact = edit
  const [toDelete, setToDelete] = useState(null);

  const canEdit = canEditContacts(user.role);
  const canDelete = canDeleteContacts(user.role);

  const contactsQuery = useContacts({
    page: Number(params.page) || 1,
    limit: 20,
    sort: params.sort,
    search: params.search,
    companyId: company?._id ?? params.companyId,
  });
  const remove = useDeleteContact();
  const onSearch = useCallback((search) => setParams({ search }), [setParams]);

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(toDelete._id);
      toast.success(`${fullName(toDelete)} has been deleted`);
      setToDelete(null);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const columns = [
    {
      key: 'lastName',
      header: 'Name',
      sortField: 'lastName',
      render: (c) => (
        <div className="min-w-36">
          <p className="font-medium text-slate-900">{fullName(c)}</p>
          <p className="text-xs text-slate-500">{c.designation || '—'}</p>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (c) => (
        <a href={`mailto:${c.email}`} className="break-all text-indigo-700 hover:underline">
          {c.email}
        </a>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      className: 'hidden md:table-cell',
      render: (c) => c.phone || '—',
    },
  ];
  if (!company) {
    columns.push({
      key: 'company',
      header: 'Company',
      className: 'hidden sm:table-cell',
      render: (c) =>
        c.company ? (
          <Link
            to={`/companies/${c.company._id}`}
            className="hover:text-indigo-700 hover:underline"
          >
            {c.company.name}
          </Link>
        ) : (
          '—'
        ),
    });
  }
  if (canEdit) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing(c)}
            aria-label={`Edit ${fullName(c)}`}
          >
            Edit
          </Button>
          {canDelete && (
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600"
              onClick={() => setToDelete(c)}
              aria-label={`Delete ${fullName(c)}`}
            >
              Delete
            </Button>
          )}
        </div>
      ),
    });
  }

  const isFiltered = Boolean(params.search || params.companyId);

  return (
    <>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          value={params.search ?? ''}
          onSearch={onSearch}
          label="Search contacts by name or email"
          placeholder="Search by name or email…"
        />
        {canEdit && (
          <Button onClick={() => setEditing({})} className="shrink-0">
            + Add contact
          </Button>
        )}
      </div>
      <DataTable
        caption="Contacts"
        columns={columns}
        rows={contactsQuery.data?.items}
        isLoading={contactsQuery.isPending}
        error={contactsQuery.error}
        onRetry={contactsQuery.refetch}
        sort={params.sort ?? 'lastName'}
        onSortChange={(sort) => setParams({ sort })}
        emptyTitle={isFiltered ? 'No contacts match your search' : 'No contacts yet'}
        emptyMessage={
          isFiltered
            ? 'Try a different name or email.'
            : company
              ? 'Add the people you deal with at this company.'
              : undefined
        }
      />
      {contactsQuery.data?.meta && (
        <Pagination
          {...contactsQuery.data.meta}
          onPageChange={(next) => setParams({ page: next })}
        />
      )}

      {canEdit && (
        <ContactFormModal
          open={editing !== null}
          contact={editing?._id ? editing : null}
          company={company}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete contact?"
        message={
          toDelete
            ? `${fullName(toDelete)} will be deleted permanently. Leads that name them stay, without a contact.`
            : ''
        }
        confirmLabel="Delete"
        isLoading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}
