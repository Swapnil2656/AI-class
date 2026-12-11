import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../../components/ui/Button.jsx';
import { FormField } from '../../../components/ui/FormField.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { Textarea } from '../../../components/ui/Textarea.jsx';
import { CAMPAIGN_STATUSES } from '../../../constants/campaigns.js';
import { COMPANY_SIZE_HINTS, COMPANY_SIZES } from '../../../constants/companies.js';
import { useToast } from '../../../hooks/useToast.js';
import { applyServerErrors } from '../../../lib/formErrors.js';
import { useCompanyFilters } from '../../companies/companies.hooks.js';
import { campaignSchema, toCampaignBody, toDateInput } from '../campaigns.schemas.js';
import { useCreateCampaign, useUpdateCampaign } from '../campaigns.hooks.js';
import { CheckboxGroup } from './CheckboxGroup.jsx';

const FIELDS = [
  'name',
  'description',
  'targetIndustries',
  'targetLocations',
  'targetSizes',
  'minIntentScore',
  'startDate',
  'endDate',
  'status',
  'targetConversions',
];
const STATUS_OPTIONS = CAMPAIGN_STATUSES.map((value) => ({ value, label: value }));
const SIZE_OPTIONS = COMPANY_SIZES.map((value) => ({
  value,
  label: `${value} (${COMPANY_SIZE_HINTS[value].toLowerCase()})`,
}));
const toOptions = (values = []) => values.map((value) => ({ value, label: value }));

const emptyValues = {
  name: '',
  description: '',
  targetIndustries: [],
  targetLocations: [],
  targetSizes: [],
  minIntentScore: '0',
  startDate: '',
  endDate: '',
  status: 'Draft',
  targetConversions: '',
};
const toFormValues = (campaign) =>
  campaign
    ? {
        name: campaign.name,
        description: campaign.description ?? '',
        targetIndustries: campaign.targetIndustries,
        targetLocations: campaign.targetLocations,
        targetSizes: campaign.targetSizes,
        minIntentScore: String(campaign.minIntentScore),
        startDate: toDateInput(campaign.startDate),
        endDate: toDateInput(campaign.endDate),
        status: campaign.status,
        targetConversions:
          campaign.targetConversions == null ? '' : String(campaign.targetConversions),
      }
    : emptyValues;

/** Create (campaign = null) or edit a campaign. `onSaved(campaign)` runs after a create. */
export function CampaignFormModal({ open, campaign, onClose, onSaved }) {
  const isEdit = Boolean(campaign);
  const toast = useToast();
  const filters = useCompanyFilters();
  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const mutation = isEdit ? updateCampaign : createCampaign;

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({ resolver: zodResolver(campaignSchema), defaultValues: toFormValues(campaign) });

  useEffect(() => {
    if (open) reset(toFormValues(campaign));
  }, [open, campaign, reset]);

  const onSubmit = async (values) => {
    const body = toCampaignBody(values);
    try {
      const saved = isEdit
        ? await updateCampaign.mutateAsync({ id: campaign._id, ...body })
        : await createCampaign.mutateAsync(body);
      toast.success(isEdit ? 'Campaign updated' : 'Campaign created');
      onClose();
      if (!isEdit) onSaved?.(saved);
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  };

  const criteria = (name, props) => (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <CheckboxGroup
          {...props}
          value={field.value}
          onChange={field.onChange}
          error={errors[name]?.message}
        />
      )}
    />
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? `Edit ${campaign.name}` : 'New campaign'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="campaign-form" isLoading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create campaign'}
          </Button>
        </>
      }
    >
      <form
        id="campaign-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <FormField label="Name" htmlFor="campaign-name" error={errors.name?.message} required>
            <Input {...register('name')} />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField
            label="Description"
            htmlFor="campaign-description"
            error={errors.description?.message}
          >
            <Textarea rows={2} {...register('description')} />
          </FormField>
        </div>

        <div className="space-y-4 rounded-lg bg-slate-50 p-3 sm:col-span-2">
          <p className="text-sm font-semibold text-slate-900">
            Target companies{' '}
            <span className="font-normal text-slate-500">
              — a company must match every criterion you set; leave one empty to match all
            </span>
          </p>
          {criteria('targetIndustries', {
            legend: 'Industries',
            options: toOptions(filters.data?.industries),
            emptyText: filters.isPending ? 'Loading…' : 'No industries yet',
          })}
          {criteria('targetLocations', {
            legend: 'Locations',
            options: toOptions(filters.data?.locations),
            emptyText: filters.isPending ? 'Loading…' : 'No locations yet',
          })}
          {criteria('targetSizes', { legend: 'Company sizes', options: SIZE_OPTIONS })}
          <div className="max-w-56">
            <FormField
              label="Minimum intent score"
              htmlFor="campaign-min-intent"
              error={errors.minIntentScore?.message}
              hint="0–100. Low 0–39 · Medium 40–69 · High 70–100."
            >
              <Input
                type="number"
                min={0}
                max={100}
                inputMode="numeric"
                {...register('minIntentScore')}
              />
            </FormField>
          </div>
        </div>

        <FormField
          label="Start date"
          htmlFor="campaign-start"
          error={errors.startDate?.message}
          required
        >
          <Input type="date" {...register('startDate')} />
        </FormField>
        <FormField
          label="End date"
          htmlFor="campaign-end"
          error={errors.endDate?.message}
          hint="Enquiries and conversions count up to the end of this day."
          required
        >
          <Input type="date" {...register('endDate')} />
        </FormField>
        <FormField label="Status" htmlFor="campaign-status" error={errors.status?.message} required>
          <Select options={STATUS_OPTIONS} {...register('status')} />
        </FormField>
        <FormField
          label="Target conversions"
          htmlFor="campaign-target"
          error={errors.targetConversions?.message}
          hint="Converted leads to aim for. Optional."
        >
          <Input type="number" min={1} inputMode="numeric" {...register('targetConversions')} />
        </FormField>
      </form>
    </Modal>
  );
}
