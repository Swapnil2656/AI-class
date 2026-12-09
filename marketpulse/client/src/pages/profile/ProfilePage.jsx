import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/ui/Button.jsx';
import { FormField } from '../../components/ui/FormField.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ROLE_LABELS } from '../../constants/roles.js';
import { useChangePassword } from '../../features/auth/auth.hooks.js';
import { changePasswordSchema } from '../../features/auth/auth.schemas.js';
import { profileSchema } from '../../features/users/users.schemas.js';
import { useUpdateProfile } from '../../features/users/users.hooks.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useToast } from '../../hooks/useToast.js';
import { applyServerErrors } from '../../lib/formErrors.js';

function Card({ title, description, children }) {
  return (
    <section className="rounded-lg bg-white p-5 ring-1 ring-slate-200 sm:p-6">
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function ProfileForm() {
  const { user } = useAuth();
  const toast = useToast();
  const updateProfile = useUpdateProfile();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    values: { name: user.name, phone: user.phone ?? '' },
  });

  const onSubmit = async ({ name, phone }) => {
    try {
      await updateProfile.mutateAsync({ name, phone: phone || null });
      toast.success('Profile updated');
    } catch (error) {
      if (!applyServerErrors(error, setError, ['name', 'phone'])) toast.error(error.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Email" htmlFor="profile-email" hint="Ask an admin to change your email.">
          <Input value={user.email} disabled readOnly />
        </FormField>
        <FormField label="Role" htmlFor="profile-role">
          <Input value={ROLE_LABELS[user.role]} disabled readOnly />
        </FormField>
        <FormField label="Name" htmlFor="profile-name" error={errors.name?.message} required>
          <Input autoComplete="name" {...register('name')} />
        </FormField>
        <FormField label="Phone" htmlFor="profile-phone" error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" {...register('phone')} />
        </FormField>
      </div>
      <Button type="submit" isLoading={updateProfile.isPending} disabled={!isDirty}>
        Save profile
      </Button>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const changePassword = useChangePassword();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async ({ currentPassword, newPassword }) => {
    try {
      await changePassword.mutateAsync({ currentPassword, newPassword });
      reset();
      toast.success('Password changed. You have been signed out everywhere else.');
    } catch (error) {
      if (!applyServerErrors(error, setError, ['currentPassword', 'newPassword']))
        toast.error(error.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-sm space-y-4">
      <FormField
        label="Current password"
        htmlFor="currentPassword"
        error={errors.currentPassword?.message}
      >
        <Input type="password" autoComplete="current-password" {...register('currentPassword')} />
      </FormField>
      <FormField
        label="New password"
        htmlFor="newPassword"
        error={errors.newPassword?.message}
        hint="At least 8 characters, with a letter and a number."
      >
        <Input type="password" autoComplete="new-password" {...register('newPassword')} />
      </FormField>
      <FormField
        label="Confirm new password"
        htmlFor="confirmPassword"
        error={errors.confirmPassword?.message}
      >
        <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
      </FormField>
      <Button type="submit" isLoading={changePassword.isPending}>
        Change password
      </Button>
    </form>
  );
}

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="Profile" description="Your account details and password." />
      <div className="space-y-6">
        <Card title="Personal details">
          <ProfileForm />
        </Card>
        <Card
          title="Change password"
          description="Changing it signs you out on every other device."
        >
          <PasswordForm />
        </Card>
      </div>
    </>
  );
}
