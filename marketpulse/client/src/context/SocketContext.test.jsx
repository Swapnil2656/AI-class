import { act, render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { io } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '../lib/queryClient.js';
import { tokenStorage } from '../lib/tokenStorage.js';
import { makeUser } from '../test/renderWithAuth.jsx';
import { AuthContext } from './contexts.js';
import { SocketProvider } from './SocketContext.jsx';
import { ToastProvider } from './ToastContext.jsx';

vi.mock('socket.io-client', () => ({ io: vi.fn() }));

/** A stand-in socket: records handlers so the test can play server events. */
function fakeSocket() {
  const handlers = {};
  return {
    handlers,
    on: vi.fn((event, handler) => {
      handlers[event] = handler;
    }),
    disconnect: vi.fn(),
  };
}

let socket;
let queryClient;

const tree = (user) => (
  <MemoryRouter>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthContext value={{ user }}>
          <SocketProvider>
            <p>app</p>
          </SocketProvider>
        </AuthContext>
      </ToastProvider>
    </QueryClientProvider>
  </MemoryRouter>
);
const renderProvider = (user) => render(tree(user));

beforeEach(() => {
  socket = fakeSocket();
  io.mockReturnValue(socket);
  queryClient = createQueryClient();
  tokenStorage.set('jwt-token');
});

afterEach(() => tokenStorage.clear());

describe('SocketProvider', () => {
  it('connects with the token only when logged in', () => {
    const { rerender } = renderProvider(null);
    expect(io).not.toHaveBeenCalled();

    rerender(tree(makeUser('sales_rep')));
    expect(io).toHaveBeenCalledWith(expect.any(String), { auth: { token: 'jwt-token' } });
  });

  it('shows a toast and refreshes notifications and the related data on notification:new', () => {
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    renderProvider(makeUser('sales_rep'));
    act(() =>
      socket.handlers['notification:new']({
        _id: 'n1',
        title: 'Lead assigned to you',
        message: 'Mine ERP is now yours.',
        entityType: 'lead',
        entityId: 'l1',
      }),
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'Lead assigned to you: Mine ERP is now yours.',
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['notifications'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['leads'] });
  });

  it('disconnects on logout', () => {
    const { rerender } = renderProvider(makeUser('sales_rep'));
    expect(socket.disconnect).not.toHaveBeenCalled();
    rerender(tree(null));
    expect(socket.disconnect).toHaveBeenCalledOnce();
  });
});
