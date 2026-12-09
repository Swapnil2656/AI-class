import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../../components/ui/Button.jsx';
import { FormField } from '../../../components/ui/FormField.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { COMPANY_STATUSES } from '../../../constants/companies.js';
import { useToast } from '../../../hooks/useToast.js';
import { applyServerErrors } from '../../../lib/formErrors.js';
import { companySchema, toCompanyBody } from '../companies.schemas.js';
import { useCreateCompany, useUpdateCompany } from '../companies.hooks.js';

const FIELDS = [
  'name',
  'website',
  'industry',
  'location',
  'employeeCount',
  'annualRevenue',
  'status',
  'assignedTo',
];
const STATUS_OPTIONS = COMPANY_STATUSES.map((value) => ({ value, label: value }));

const emptyValues = {
  name: '',
  website: '',
  industry: '',
  location: '',
  employeeCount: '',
  annualRevenue: '',
  status: 'Prospect',
  assignedTo: '',
};
const toFormValues = (company) =>
  company
    ? {
        name: company.name,
        website: company.website,
        industry: company.industry,
        location: company.location,
        employeeCount: String(company.employeeCount),
        annualRevenue: String(company.annualRevenue),
        status: company.status,
        assignedTo: company.assignedTo?._id ?? '',
      }
    : emptyValues;

/**
 * Create (company = null) or edit a company. `reps` are the Sales Reps the user may assign;
 * the current assignee is kept as an option even when they are not in that list.
 */
export function CompanyFormModal({ open, company, reps, onClose }) {
  const isEdit = Boolean(company);
  const toast = useToast();
  const createCompany = useCreateCompany();
  const updateCompany = useUpdateCompany();
  const mutation = isEdit ? updateCompany : createCompany;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(companySchema), defaultValues: toFormValues(company) });

  useEffect(() => {
    if (open) reset(toFormValues(company));
  }, [open, company, reset]);

  const repOptions = useMemo(() => {
    const options = reps.map((rep) => ({ value: rep._id, label: rep.name }));
    const current = company?.assignedTo;
    if (current && !options.some((option) => option.value === current._id)) {
      options.unshift({ value: current._id, label: current.name });
    }
    return options;
  }, [reps, company]);

  const onSubmit = async (values) => {
    const body = toCompanyBody(values);
    try {
      if (isEdit) await updateCompany.mutateAsync({ id: company._id, ...body });
      else await createCompany.mutateAsync(body);
      toast.success(isEdit ? 'Company updated' : 'Company added');
      onClose();
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${company.name}` : 'Add company'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="company-form" isLoading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Add company'}
          </Button>
        </>
      }
    >
      <form
        id="company-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <FormField label="Name" htmlFor="company-name" error={errors.name?.message} required>
          <Input {...register('name')} />
        </FormField>
        <FormField
          label="Website"
          htmlFor="company-website"
          error={errors.website?.message}
          hint="Used to recognise visitors from this company."
          required
        >
          <Input inputMode="url" autoComplete="off" {...register('website')} />
        </FormField>
        <FormField
          label="Industry"
          htmlFor="company-industry"
          error={errors.industry?.message}
          required
        >
          <Input {...register('industry')} />
        </FormField>
        <FormField
          label="Location"
          htmlFor="company-location"
          error={errors.location?.message}
          required
        >
          <Input {...register('location')} />
        </FormField>
        <FormField
          label="Employees"
          htmlFor="company-employees"
          error={errors.employeeCount?.message}
          hint="Sets the size: Small < 50, Medium < 250, Large 250+."
          required
        >
          <Input inputMode="numeric" {...register('employeeCount')} />
        </FormField>
        <FormField
          label="Annual revenue (₹)"
          htmlFor="company-revenue"
          error={errors.annualRevenue?.message}
          required
        >
          <Input inputMode="decimal" {...register('annualRevenue')} />
        </FormField>
        <FormField label="Status" htmlFor="company-status" error={errors.status?.message} required>
          <Select options={STATUS_OPTIONS} {...register('status')} />
        </FormField>
        <FormField
          label="Assigned rep"
          htmlFor="company-assignee"
          error={errors.assignedTo?.message}
        >
          <Select placeholder="Unassigned" options={repOptions} {...register('assignedTo')} />
        </FormField>
      </form>
    </Modal>
  );
}
