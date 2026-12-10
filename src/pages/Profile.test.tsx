import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../test/render';

afterEach(() => vi.unstubAllGlobals());

const NEW = 'a-brand-new-passphrase';

async function open(extra = {}) {
  const fetchMock = mockFetch({ ...asRole('trainer'), ...extra });
  const user = userEvent.setup();
  const router = renderApp('/trainer/profile');
  await screen.findByRole('heading', { name: 'Profile' });
  return { user, fetchMock, router };
}

async function fill(user: ReturnType<typeof userEvent.setup>, current: string, confirm = NEW) {
  await user.type(screen.getByLabelText(/^Current password/), current);
  await user.type(screen.getByLabelText('New password'), NEW);
  await user.type(screen.getByLabelText('Confirm new password'), confirm);
  await user.click(screen.getByRole('button', { name: 'Change password' }));
}

describe('Profile page', () => {
  it('shows initials, name, email and role', async () => {
    await open();
    const card = within(screen.getByRole('region', { name: 'Account' }));
    expect(card.getByText('T', { selector: 'span[aria-hidden="true"]' })).toBeInTheDocument();
    expect(card.getByText('Test')).toBeInTheDocument();
    expect(card.getByText('test@boss.local')).toBeInTheDocument();
    expect(card.getByText('Trainer')).toBeInTheDocument();
    expect(screen.getByText('Your current or temporary password')).toBeInTheDocument();
  });

  it('rejects a short password and a mismatched confirmation without calling the API', async () => {
    const { user, fetchMock } = await open();
    await user.type(screen.getByLabelText(/^Current password/), 'old-password-123');
    await user.type(screen.getByLabelText('New password'), 'short');
    await user.type(screen.getByLabelText('Confirm new password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Use 10 to 128 characters')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('New password'));
    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('New password'), NEW);
    await user.type(screen.getByLabelText('Confirm new password'), 'different-passphrase');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('The two passwords do not match')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/auth/change-password'))).toBe(
      false,
    );
  });

  it('shows a wrong current password next to the field', async () => {
    const { user } = await open({
      'POST /api/auth/change-password': () => ({
        status: 400,
        body: { error: { message: 'Current password is incorrect' } },
      }),
    });
    await fill(user, 'not-my-password');
    const field = screen.getByLabelText(/^Current password/);
    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Change password' })).toBeEnabled();
  });

  it('changes the password, keeps the user signed in and clears the form', async () => {
    const { user, fetchMock, router } = await open({
      'POST /api/auth/change-password': () => ({
        body: {
          user: { id: '1', firstName: 'Test', email: 'test@boss.local', role: 'trainer' },
          mustChangePassword: false,
        },
      }),
    });
    await fill(user, 'TempPass123456');
    expect(await screen.findByText(/Password changed/)).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/auth/change-password'))!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({
      currentPassword: 'TempPass123456',
      newPassword: NEW,
    });
    expect(screen.getByLabelText('New password')).toHaveValue('');
    expect(router.state.location.pathname).toBe('/trainer/profile');
    expect(screen.getByRole('heading', { name: 'Profile' })).toBeInTheDocument();
  });

  it('toggles password visibility', async () => {
    const { user } = await open();
    const input = screen.getByLabelText('New password');
    expect(input).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show New password' }));
    await waitFor(() => expect(input).toHaveAttribute('type', 'text'));
  });
});
