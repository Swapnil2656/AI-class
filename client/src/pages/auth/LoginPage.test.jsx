import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../lib/apiClient.js';
import { renderWithAuth } from '../../test/renderWithAuth.jsx';
import LoginPage from './LoginPage.jsx';

const renderLogin = (login) =>
  renderWithAuth(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>dashboard page</p>} />
    </Routes>,
    { route: '/login', auth: { login } },
  );

describe('LoginPage', () => {
  it('shows field errors and does not call the API for an empty or invalid form', async () => {
    const login = vi.fn();
    renderLogin(login);
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Email is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it("shows the server's message when credentials are wrong", async () => {
    const login = vi.fn().mockRejectedValue(
      new ApiRequestError({
        status: 401,
        code: 'UNAUTHORIZED',
        message: 'Invalid email or password',
      }),
    );
    renderLogin(login);
    await userEvent.type(screen.getByLabelText('Email'), 'admin@marketpulse.test');
    await userEvent.type(screen.getByLabelText('Password'), 'WrongPass1');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(login).toHaveBeenCalledWith({ email: 'admin@marketpulse.test', password: 'WrongPass1' });
  });

  it('goes to the dashboard after a successful login', async () => {
    const login = vi.fn().mockResolvedValue({});
    renderLogin(login);
    await userEvent.type(screen.getByLabelText('Email'), 'admin@marketpulse.test');
    await userEvent.type(screen.getByLabelText('Password'), 'Correct123');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('dashboard page')).toBeInTheDocument();
  });

  it('shows and hides the password on request', async () => {
    renderLogin(vi.fn());
    const password = screen.getByLabelText('Password');
    await userEvent.type(password, 'Secret123');
    expect(password).toHaveAttribute('type', 'password');

    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('Secret123');

    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
