import { useEffect } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../../components/ui/Button.jsx';
import { FormField } from '../../../components/ui/FormField.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { useToast } from '../../../hooks/useToast.js';
import { applyServerErrors } from '../../../lib/formErrors.js';
import { CompanyPicker } from '../../companies/components/CompanyPicker.jsx';
import { useContacts } from '../../contacts/contacts.hooks.js';
import { createLeadSchema, toLeadBody } from '../leads.schemas.js';
import { useCreateLead } from '../leads.hooks.js';
import { LEAD_FORM_FIELDS } from '../leadForm.js';
import { LeadFields } from './LeadFields.jsx';

const emptyValues = (company) => ({
  title: '',
  company: company ?? null,
  contact: '',
  status: 'New',
  estimatedValue: '',
  nextFollowUpAt: '',
  assignedTo: '',
});

/**
 * Create a lead. `company` fixes the company (a company's Leads tab); `reps` is the list of
 * reps the user may assign, or null for Sales Reps, whose new leads are their own.
 */
export function LeadFormModal({ open, company, reps, onClose, onCreated }) {
  const toast = useToast();
  const createLead = useCreateLead();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors },
  } = useForm({ resolver: zodResolver(createLeadSchema), defaultValues: emptyValues(company) });

  useEffect(() => {
    if (open) reset(emptyValues(company));
  }, [open, company, reset]);

  const chosenCompany = useWatch({ control, name: 'company' });
  const contactsQuery = useContacts(
    { companyId: chosenCompany?._id, limit: 100, sort: 'lastName' },
    { enabled: open && Boolean(chosenCompany) },
  );

  const onSubmit = async (values) => {
    try {
      const lead = await createLead.mutateAsync(
        toLeadBody(values, { includeAssignee: Boolean(reps) }),
      );
      toast.success('Lead created');
      onClose();
      onCreated?.(lead);
    } catch (error) {
      if (!applyServerErrors(error, setError, LEAD_FORM_FIELDS)) toast.error(error.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New lead"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="lead-form" isLoading={createLead.isPending}>
            Create lead
          </Button>
        </>
      }
    >
      <form
        id="lead-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        {company ? (
          <div className="space-y-1.5 sm:col-span-2">
            <p className="text-sm font-medium text-slate-700">Company</p>
            <p className="text-sm text-slate-900">{company.name}</p>
          </div>
        ) : (
          <div className="sm:col-span-2">
            <Controller
              control={control}
              name="company"
              render={({ field }) => (
                <FormField
                  label="Company"
                  htmlFor="lead-company"
                  error={errors.company?.message}
                  required
                >
                  <CompanyPicker
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      // A contact always belongs to the lead's company.
                      setValue('contact', '');
                    }}
                  />
                </FormField>
              )}
            />
          </div>
        )}
        <LeadFields
          register={register}
          errors={errors}
          idPrefix="lead"
          contacts={chosenCompany ? (contactsQuery.data?.items ?? []) : []}
          contactsLoading={Boolean(chosenCompany) && contactsQuery.isPending}
          reps={reps}
        />
      </form>
    </Modal>
  );
}
