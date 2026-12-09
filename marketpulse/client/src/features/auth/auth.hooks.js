import { useMutation } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth.js';
import { changePassword } from './auth.api.js';

/** Changing the password invalidates every other session; keep this one with the new token. */
export function useChangePassword() {
  const { setSession } = useAuth();
  return useMutation({
    mutationFn: changePassword,
    onSuccess: ({ token, user }) => setSession(token, user),
  });
}
