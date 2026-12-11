import { FormField } from '../../../components/ui/FormField.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { LEAD_STATUSES } from '../../../constants/leads.js';

const STATUS_OPTIONS = LEAD_STATUSES.map((value) => ({ value, label: value }));

/**
 * The editable lead fields shared by the create modal and the lead details form.
 * `contacts` are the people at the lead's company; `reps` is null when the user cannot assign.
 */
export function LeadFields({ register, errors, idPrefix, contacts, reps, contactsLoading }) {
  const id = (name) => `${idPrefix}-${name}`;
  return (
    <>
      <FormField label="Title" htmlFor={id('title')} error={errors.title?.message} required>
        <Input autoComplete="off" {...register('title')} />
      </FormField>
      <FormField label="Contact" htmlFor={id('contact')} error={errors.contact?.message}>
        <Select
          placeholder={contactsLoading ? 'Loading contacts…' : 'No contact'}
          options={contacts.map((c) => ({ value: c._id, label: `${c.firstName} ${c.lastName}` }))}
          {...register('contact')}
        />
      </FormField>
      <FormField label="Status" htmlFor={id('status')} error={errors.status?.message} required>
        <Select options={STATUS_OPTIONS} {...register('status')} />
      </FormField>
      <FormField
        label="Estimated value (₹)"
        htmlFor={id('value')}
        error={errors.estimatedValue?.message}
        required
      >
        <Input inputMode="decimal" {...register('estimatedValue')} />
      </FormField>
      <FormField
        label="Next follow-up"
        htmlFor={id('follow-up')}
        error={errors.nextFollowUpAt?.message}
      >
        <Input type="date" {...register('nextFollowUpAt')} />
      </FormField>
      {reps && (
        <FormField label="Assigned rep" htmlFor={id('assignee')} error={errors.assignedTo?.message}>
          <Select
            placeholder="Unassigned"
            options={reps.map((rep) => ({ value: rep._id, label: rep.name }))}
            {...register('assignedTo')}
          />
        </FormField>
      )}
    </>
  );
}
