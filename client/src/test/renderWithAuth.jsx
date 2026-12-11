import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import { AuthContext } from '../context/contexts.js';
import { ToastProvider } from '../context/ToastContext.jsx';
import { createQueryClient } from '../lib/queryClient.js';

export const makeUser = (role, overrides = {}) => ({
  _id: `id-${role}`,
  name: `Test ${role}`,
  email: `${role}@marketpulse.test`,
  role,
  isActive: true,
  ...overrides,
});

/** Renders `ui` inside a router and a fake AuthContext (no network). */
export function renderWithAuth(ui, { route = '/', auth = {} } = {}) {
  const authValue = {
    user: null,
    status: 'anonymous',
    isAuthenticated: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    setSession: vi.fn(),
    updateUser: vi.fn(),
    ...auth,
  };
  if (authValue.user && !auth.status) {
    authValue.status = 'authenticated';
    authValue.isAuthenticated = true;
  }

  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <QueryClientProvider client={createQueryClient()}>
        <ToastProvider>
          <AuthContext value={authValue}>{ui}</AuthContext>
        </ToastProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
  return { ...result, auth: authValue };
}
