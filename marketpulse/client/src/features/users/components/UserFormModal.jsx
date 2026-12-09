import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../../components/ui/Button.jsx';
import { FormField } from '../../../components/ui/FormField.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { Modal } from '../../../components/ui/Modal.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { ROLE_LABELS, ROLE_VALUES, ROLES } from '../../../constants/roles.js';
import { useToast } from '../../../hooks/useToast.js';
import { applyServerErrors } from '../../../lib/formErrors.js';
import { createUserSchema, editUserSchema } from '../users.schemas.js';
import { useCreateUser, useUpdateUser } from '../users.hooks.js';

const ROLE_OPTIONS = ROLE_VALUES.map((value) => ({ value, label: ROLE_LABELS[value] }));
const FIELDS = ['name', 'email', 'password', 'role', 'manager', 'phone'];

const emptyValues = {
  name: '',
  email: '',
  password: '',
  role: ROLES.SALES_REP,
  manager: '',
  phone: '',
};
const toFormValues = (user) =>
  user
    ? { name: user.name, role: user.role, manager: user.manager ?? '', phone: user.phone ?? '' }
    : emptyValues;

/** Create (user = null) or edit a user. Managers are needed only for Sales Reps. */
export function UserFormModal({ open, user, managers, onClose }) {
  const isEdit = Boolean(user);
  const toast = useToast();
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const mutation = isEdit ? updateUser : createUser;

  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(isEdit ? editUserSchema : createUserSchema),
    defaultValues: toFormValues(user),
  });

  useEffect(() => {
    if (open) reset(toFormValues(user));
  }, [open, user, reset]);

  const isRep = useWatch({ control, name: 'role' }) === ROLES.SALES_REP;

  const onSubmit = async ({ manager, phone, ...values }) => {
    const body = {
      ...values,
      manager: values.role === ROLES.SALES_REP && manager ? manager : null,
      phone: phone || null,
    };
    try {
      if (isEdit) await updateUser.mutateAsync({ id: user._id, ...body });
      else await createUser.mutateAsync(body);
      toast.success(isEdit ? 'User updated' : 'User created');
      onClose();
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) toast.error(error.message);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${user.name}` : 'Add user'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" isLoading={mutation.isPending}>
            {isEdit ? 'Save changes' : 'Create user'}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormField label="Name" htmlFor="user-name" error={errors.name?.message} required>
          <Input {...register('name')} />
        </FormField>
        {!isEdit && (
          <>
            <FormField label="Email" htmlFor="user-email" error={errors.email?.message} required>
              <Input type="email" autoComplete="off" {...register('email')} />
            </FormField>
            <FormField
              label="Temporary password"
              htmlFor="user-password"
              error={errors.password?.message}
              hint="At least 8 characters, with a letter and a number. Share it securely."
              required
            >
              <Input type="password" autoComplete="new-password" {...register('password')} />
            </FormField>
          </>
        )}
        <FormField label="Role" htmlFor="user-role" error={errors.role?.message} required>
          <Select options={ROLE_OPTIONS} {...register('role')} />
        </FormField>
        {isRep && (
          <FormField
            label="Sales manager"
            htmlFor="user-manager"
            error={errors.manager?.message}
            hint="The rep joins this manager’s team."
          >
            <Select
              placeholder="No manager"
              options={managers.map((m) => ({ value: m._id, label: m.name }))}
              {...register('manager')}
            />
          </FormField>
        )}
        <FormField label="Phone" htmlFor="user-phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="off" {...register('phone')} />
        </FormField>
      </form>
    </Modal>
  );
}
