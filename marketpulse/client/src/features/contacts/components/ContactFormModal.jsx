import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../../components/ui/Button.jsx';
import { FormField } from '../../../components/ui/FormField.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { useToast } from '../../../hooks/useToast.js';
import { applyServerErrors } from '../../../lib/formErrors.js';
import { CompanyPicker } from '../../companies/components/CompanyPicker.jsx';
import { createContactSchema, editContactSchema, toContactBody } from '../contacts.schemas.js';
import { useCreateContact, useUpdateContact } from '../contacts.hooks.js';

const FIELDS = ['firstName', 'lastName', 'email', 'phone', 'designation', 'company'];

const toFormValues = (contact, company) => ({
  firstName: contact?.firstName ?? '',
  lastName: contact?.lastName ?? '',
  email: contact?.email ?? '',
  phone: contact?.phone ?? '',
  designation: contact?.designation ?? '',
  company: company ?? null,
});

/**
 * Create (contact = null) or edit a contact. `company` fixes the company of a new contact
 * (e.g. from a company's Contacts tab); otherwise the user picks one.
 */
export function ContactFormModal({ open, contact, company, onClose }) {
  const isEdit = Boolean(contact);
  const toast = useToast();
  const createContact = useCreateContact();
  const updateContact = useUpdateContact();
  const mutation = isEdit ? updateContact : createContact;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEdit ? editContactSchema : createContactSchema),
    defaultValues: toFormValues(contact, company),
  });

  useEffect(() => {
    if (open) reset(toFormValues(contact, company));
  }, [open, contact, company, reset]);

  const onSubmit = async (values) => {
    const body = toContactBody(values, { isEdit });
    try {
      if (isEdit) await updateContact.mutateAsync({ id: contact._id, ...body });
      else await createContact.mutateAsync(body);
      toast.success(isEdit ? 'Contact updated' : 'Contact added');
      onClose();
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  };

  const companyName = contact?.company?.name ?? company?.name;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${contact.firstName} ${contact.lastName}` : 'Add contact'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="contact-form" isLoading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Add contact'}
          </Button>
        </>
      }
    >
      <form
        id="contact-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
      >
        <FormField
          label="First name"
          htmlFor="contact-first-name"
          error={errors.firstName?.message}
          required
        >
          <Input autoComplete="off" {...register('firstName')} />
        </FormField>
        <FormField
          label="Last name"
          htmlFor="contact-last-name"
          error={errors.lastName?.message}
          required
        >
          <Input autoComplete="off" {...register('lastName')} />
        </FormField>
        <FormField label="Email" htmlFor="contact-email" error={errors.email?.message} required>
          <Input type="email" autoComplete="off" {...register('email')} />
        </FormField>
        <FormField label="Phone" htmlFor="contact-phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="off" {...register('phone')} />
        </FormField>
        <FormField
          label="Designation"
          htmlFor="contact-designation"
          error={errors.designation?.message}
        >
          <Input autoComplete="off" {...register('designation')} />
        </FormField>
        {isEdit || company ? (
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-slate-700">Company</p>
            <p className="py-2 text-sm text-slate-900">{companyName}</p>
          </div>
        ) : (
          <Controller
            control={control}
            name="company"
            render={({ field }) => (
              <FormField
                label="Company"
                htmlFor="contact-company"
                error={errors.company?.message}
                required
              >
                <CompanyPicker value={field.value} onChange={field.onChange} />
              </FormField>
            )}
          />
        )}
      </form>
    </Modal>
  );
}
