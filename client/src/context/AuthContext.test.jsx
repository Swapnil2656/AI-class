import { useEffect } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as authApi from '../features/auth/auth.api.js';
import { useAuth } from '../hooks/useAuth.js';
import { createQueryClient } from '../lib/queryClient.js';
import { tokenStorage } from '../lib/tokenStorage.js';
import { AuthProvider } from './AuthContext.jsx';

vi.mock('../features/auth/auth.api.js');

let auth;
const captureAuth = (value) => {
  auth = value;
};
function Probe({ onRender }) {
  const value = useAuth();
  useEffect(() => onRender(value));
  return <p>status: {value.status}</p>;
}

const renderProvider = () =>
  render(
    <MemoryRouter initialEntries={['/']}>
      <QueryClientProvider client={createQueryClient()}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Probe onRender={captureAuth} />} />
            <Route path="/login" element={<p>login page</p>} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );

const user = { _id: 'u1', name: 'Asha', role: 'admin' };

describe('AuthProvider', () => {
  beforeEach(() => vi.resetAllMocks());

  it('starts anonymous without a stored token', () => {
    renderProvider();
    expect(screen.getByText('status: anonymous')).toBeInTheDocument();
    expect(authApi.fetchCurrentUser).not.toHaveBeenCalled();
  });

  it('restores the session from a stored token with GET /auth/me', async () => {
    tokenStorage.set('stored-token');
    authApi.fetchCurrentUser.mockResolvedValue(user);
    renderProvider();
    expect(screen.getByText('status: loading')).toBeInTheDocument();
    expect(await screen.findByText('status: authenticated')).toBeInTheDocument();
    expect(auth.user).toEqual(user);
  });

  it('drops an invalid stored token', async () => {
    tokenStorage.set('bad-token');
    authApi.fetchCurrentUser.mockRejectedValue(new Error('401'));
    renderProvider();
    expect(await screen.findByText('status: anonymous')).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });

  it('stores the token on login and clears it on logout', async () => {
    authApi.login.mockResolvedValue({ token: 'new-token', user });
    renderProvider();
    await act(() => auth.login({ email: 'a@b.test', password: 'x' }));
    expect(tokenStorage.get()).toBe('new-token');
    expect(screen.getByText('status: authenticated')).toBeInTheDocument();

    act(() => auth.logout());
    await waitFor(() => expect(screen.getByText('login page')).toBeInTheDocument());
    expect(tokenStorage.get()).toBeNull();
  });
});
