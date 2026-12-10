import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../../components/ui/Button.jsx';
import { FormField } from '../../../components/ui/FormField.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { Textarea } from '../../../components/ui/Textarea.jsx';
import { EDITABLE_TASK_STATUSES } from '../../../constants/tasks.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { useToast } from '../../../hooks/useToast.js';
import { applyServerErrors } from '../../../lib/formErrors.js';
import { CompanyPicker } from '../../companies/components/CompanyPicker.jsx';
import { useCreateTask, useTaskAssignees, useUpdateTask } from '../tasks.hooks.js';
import {
  defaultDueDate,
  TASK_FORM_FIELDS,
  taskSchema,
  toDateTimeInput,
  toTaskBody,
} from '../tasks.schemas.js';

const toFormValues = (task) => ({
  title: task?.title ?? '',
  description: task?.description ?? '',
  dueDate: task ? toDateTimeInput(task.dueDate) : defaultDueDate(),
  // An overdue task is edited as Pending; a new due date in the future keeps it that way.
  status: task && task.status !== 'Overdue' ? task.status : 'Pending',
  assignedTo: task?.assignedTo?._id ?? '',
  company: null, // picked on the Tasks page only
});

/** "Mine ERP · Mine Co" — what the task is linked to. */
const capitalize = (text = '') => text.charAt(0).toUpperCase() + text.slice(1);

const describeLink = ({ lead, company }) =>
  [lead?.title, company?.name].filter(Boolean).join(' · ');

/**
 * Create or edit a task. `task` = edit; otherwise `link` ({ company, lead }) fixes what a new
 * follow-up is about (lead and company pages); on the Tasks page a company can be picked.
 */
export function TaskFormModal({ open, task = null, link = null, onClose }) {
  const { user } = useAuth();
  const toast = useToast();
  const create = useCreateTask();
  const update = useUpdateTask();
  const assignees = useTaskAssignees();
  const isEdit = Boolean(task);
  const fixedLink = isEdit ? task : link;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm({ resolver: zodResolver(taskSchema), defaultValues: toFormValues(task) });

  useEffect(() => {
    if (!open) return;
    reset(toFormValues(task));
  }, [open, task, reset]);

  const onSubmit = async (values) => {
    const body = toTaskBody(values, { includeAssignee: Boolean(assignees) });
    try {
      if (isEdit) {
        // An overdue task left at "Pending": let the server decide (it becomes Pending only if
        // the new due date is in the future).
        if (task.status === 'Overdue' && body.status === 'Pending') delete body.status;
        await update.mutateAsync({ id: task._id, ...body });
        toast.success('Task updated');
      } else {
        const company = link?.company ?? values.company;
        await create.mutateAsync({
          ...body,
          ...(link?.lead && { lead: link.lead._id }),
          ...(company && { company: company._id }),
        });
        toast.success('Task created');
      }
      onClose();
    } catch (error) {
      if (!applyServerErrors(error, setError, TASK_FORM_FIELDS)) {
        // The links (company, lead) have no field in this form: name the problem in the toast.
        const detail = error.details?.[0];
        toast.error(detail ? `${capitalize(detail.field)} ${detail.message}` : error.message);
      }
    }
  };

  const linkText = fixedLink && describeLink(fixedLink);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit task' : link ? 'Add follow-up task' : 'New task'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="task-form" isLoading={create.isPending || update.isPending}>
            {isEdit ? 'Save changes' : 'Create task'}
          </Button>
        </>
      }
    >
      <form
        id="task-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <FormField label="Title" htmlFor="task-title" error={errors.title?.message} required>
            <Input placeholder="e.g. Call to discuss pricing" {...register('title')} />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField
            label="Description"
            htmlFor="task-description"
            error={errors.description?.message}
          >
            <Textarea {...register('description')} />
          </FormField>
        </div>
        <FormField label="Due" htmlFor="task-due" error={errors.dueDate?.message} required>
          <Input type="datetime-local" {...register('dueDate')} />
        </FormField>
        <FormField label="Status" htmlFor="task-status" error={errors.status?.message}>
          <Select
            options={EDITABLE_TASK_STATUSES.map((value) => ({ value, label: value }))}
            {...register('status')}
          />
        </FormField>
        {assignees && (
          <div className="sm:col-span-2">
            <FormField label="Assign to" htmlFor="task-assignee" error={errors.assignedTo?.message}>
              <Select
                placeholder={isEdit ? undefined : `Me (${user.name})`}
                options={assignees
                  .filter((person) => isEdit || person._id !== user._id)
                  .map((person) => ({
                    value: person._id,
                    label: person._id === user._id ? `Me (${person.name})` : person.name,
                  }))
                  .concat(
                    isEdit && !assignees.some((p) => p._id === task.assignedTo?._id)
                      ? [{ value: task.assignedTo._id, label: task.assignedTo.name }]
                      : [],
                  )}
                {...register('assignedTo')}
              />
            </FormField>
          </div>
        )}
        <div className="sm:col-span-2">
          {fixedLink ? (
            linkText && (
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-slate-700">Related to</p>
                <p className="text-sm text-slate-900">{linkText}</p>
              </div>
            )
          ) : (
            <Controller
              control={control}
              name="company"
              render={({ field }) => (
                <FormField
                  label="Company (optional)"
                  htmlFor="task-company"
                  hint="Link the task to a company you can see."
                >
                  <CompanyPicker value={field.value} onChange={field.onChange} />
                </FormField>
              )}
            />
          )}
        </div>
      </form>
    </Modal>
  );
}
