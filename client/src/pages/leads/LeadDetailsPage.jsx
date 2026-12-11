import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate, useParams } from 'react-router';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';
import { canDeleteLeads } from '../../constants/leads.js';
import { useContacts } from '../../features/contacts/contacts.hooks.js';
import { LeadFields } from '../../features/leads/components/LeadFields.jsx';
import { LEAD_FORM_FIELDS, withCurrent } from '../../features/leads/leadForm.js';
import { LeadNotes } from '../../features/leads/components/LeadNotes.jsx';
import { useAssignableReps } from '../../features/leads/useAssignableReps.js';
import { LeadStatusBadge } from '../../features/leads/components/LeadStatusBadge.jsx';
import { editLeadSchema, toDateInput, toLeadBody } from '../../features/leads/leads.schemas.js';
import { useDeleteLead, useLead, useUpdateLead } from '../../features/leads/leads.hooks.js';
import { AddFollowUpTask } from '../../features/tasks/components/AddFollowUpTask.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { applyServerErrors } from '../../lib/formErrors.js';
import { formatCurrency, formatDate } from '../../utils/formatters.js';

const BackLink = () => (
  <Link to="/leads" className="text-sm text-slate-500 hover:text-slate-800">
    ← Leads
  </Link>
);

const toFormValues = (lead) => ({
  title: lead.title,
  contact: lead.contact?._id ?? '',
  status: lead.status,
  estimatedValue: String(lead.estimatedValue),
  nextFollowUpAt: toDateInput(lead.nextFollowUpAt),
  assignedTo: lead.assignedTo?._id ?? '',
});

function LeadForm({ lead }) {
  const toast = useToast();
  const update = useUpdateLead();
  const reps = useAssignableReps();
  const contactsQuery = useContacts({ companyId: lead.company._id, limit: 100, sort: 'lastName' });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: zodResolver(editLeadSchema), defaultValues: toFormValues(lead) });

  // Refill the form whenever the saved lead changes (after a save, or someone else's edit).
  useEffect(() => {
    reset(toFormValues(lead));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- updatedAt marks a new saved version
  }, [lead.updatedAt, reset]);

  const contacts = useMemo(
    () => withCurrent(contactsQuery.data?.items ?? [], lead.contact),
    [contactsQuery.data, lead.contact],
  );
  const repOptions = useMemo(
    () => reps && withCurrent(reps, lead.assignedTo),
    [reps, lead.assignedTo],
  );

  const onSubmit = async (values) => {
    try {
      await update.mutateAsync({
        id: lead._id,
        ...toLeadBody(values, { includeAssignee: Boolean(reps) }),
      });
      toast.success('Lead updated');
    } catch (error) {
      if (!applyServerErrors(error, setError, LEAD_FORM_FIELDS)) toast.error(error.message);
    }
  };

  return (
    <section
      aria-labelledby="lead-details"
      className="rounded-lg bg-white p-4 ring-1 ring-slate-200"
    >
      <h2 id="lead-details" className="mb-3 text-sm font-semibold text-slate-900">
        Lead details
      </h2>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <LeadFields
          register={register}
          errors={errors}
          idPrefix="edit-lead"
          contacts={contacts}
          contactsLoading={contactsQuery.isPending}
          reps={repOptions}
        />
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button variant="secondary" disabled={!isDirty} onClick={() => reset(toFormValues(lead))}>
            Discard
          </Button>
          <Button type="submit" isLoading={update.isPending} disabled={!isDirty}>
            Save changes
          </Button>
        </div>
      </form>
    </section>
  );
}

export default function LeadDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [isDeleting, setIsDeleting] = useState(false);
  const leadQuery = useLead(id);
  const remove = useDeleteLead();

  if (leadQuery.isPending) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="size-8" label="Loading lead" />
      </div>
    );
  }

  if (leadQuery.error) {
    const notFound = leadQuery.error.status === 404;
    return (
      <>
        <BackLink />
        <div className="mt-4 rounded-lg bg-white ring-1 ring-slate-200">
          <ErrorState
            title={notFound ? 'Lead not found' : 'Something went wrong'}
            message={
              notFound
                ? 'It may have been deleted, or it is not assigned to you.'
                : leadQuery.error.message
            }
            onRetry={notFound ? undefined : leadQuery.refetch}
          />
        </div>
      </>
    );
  }

  const lead = leadQuery.data;

  const confirmDelete = async () => {
    try {
      await remove.mutateAsync(lead._id);
      toast.success(`“${lead.title}” has been deleted`);
      navigate('/leads', { replace: true });
    } catch (error) {
      toast.error(error.message);
      setIsDeleting(false);
    }
  };

  return (
    <>
      <BackLink />
      <div className="mt-2 mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold break-words text-slate-900 sm:text-2xl">
            {lead.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <LeadStatusBadge status={lead.status} />
            {lead.source === 'website_enquiry' && <Badge tone="purple">Website enquiry</Badge>}
            <Link to={`/companies/${lead.company._id}`} className="text-indigo-700 hover:underline">
              {lead.company.name}
            </Link>
            <span>· {formatCurrency(lead.estimatedValue)}</span>
            {lead.convertedAt && <span>· Converted {formatDate(lead.convertedAt)}</span>}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <AddFollowUpTask company={lead.company} lead={lead} />
          {canDeleteLeads(user.role) && (
            <Button variant="danger" onClick={() => setIsDeleting(true)}>
              Delete
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <LeadForm lead={lead} />
        </div>
        <div className="lg:col-span-2">
          <LeadNotes lead={lead} />
        </div>
      </div>

      <ConfirmDialog
        open={isDeleting}
        title="Delete lead?"
        message={`“${lead.title}” and its notes will be deleted permanently. This cannot be undone.`}
        confirmLabel="Delete"
        isLoading={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setIsDeleting(false)}
      />
    </>
  );
}
