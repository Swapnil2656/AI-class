import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import * as authApi from '../features/auth/auth.api.js';
import { setUnauthorizedHandler } from '../lib/apiClient.js';
import { tokenStorage } from '../lib/tokenStorage.js';
import { AuthContext } from './contexts.js';

/**
 * Session state (ADR-04: one of the few pieces of global client state).
 * status: 'loading' while a stored token is being checked with GET /auth/me,
 * then 'authenticated' or 'anonymous'.
 */
export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStorage.get() ? 'loading' : 'anonymous'));

  const setSession = useCallback((token, nextUser) => {
    tokenStorage.set(token);
    setUser(nextUser);
    setStatus('authenticated');
  }, []);

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
    setStatus('anonymous');
    queryClient.clear();
  }, [queryClient]);

  // Restore the session after a reload before any protected page renders.
  useEffect(() => {
    if (status !== 'loading') return undefined;
    let cancelled = false;
    authApi
      .fetchCurrentUser()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [status, clearSession]);

  // A logged-in request answered 401: the token expired or was revoked.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      navigate('/login', { replace: true, state: { reason: 'expired' } });
    });
    return () => setUnauthorizedHandler(() => {});
  }, [clearSession, navigate]);

  const login = useCallback(
    async (credentials) => {
      const { token, user: loggedIn } = await authApi.login(credentials);
      setSession(token, loggedIn);
      return loggedIn;
    },
    [setSession],
  );

  const register = useCallback(
    async (details) => {
      const { token, user: created } = await authApi.register(details);
      setSession(token, created);
      return created;
    },
    [setSession],
  );

  // JWTs are stateless: logging out means forgetting the token (architecture §5.4).
  const logout = useCallback(() => {
    clearSession();
    navigate('/login', { replace: true });
  }, [clearSession, navigate]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === 'authenticated',
      login,
      register,
      logout,
      setSession,
      updateUser: setUser,
    }),
    [user, status, login, register, logout, setSession],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
