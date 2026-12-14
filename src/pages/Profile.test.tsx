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
          user: {
            id: '1',
            firstName: 'Test',
            email: 'test@boss.local',
            phone: '+919000000004',
            role: 'trainer',
          },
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

  it('shows the phone number', async () => {
    await open();
    expect(screen.getByText('+91 90000 00004')).toBeInTheDocument();
  });
});

describe('Profile phone', () => {
  const noPhone = {
    'GET /api/auth/me': () => ({
      body: {
        user: {
          id: '1',
          firstName: 'Test',
          email: 'test@boss.local',
          phone: null,
          role: 'trainer',
        },
        mustChangePassword: false,
      },
    }),
  };

  it('asks for a missing number, validates, saves and shows it', async () => {
    const { user, fetchMock } = await open({
      ...noPhone,
      'PATCH /api/auth/me': () => ({
        body: {
          user: {
            id: '1',
            firstName: 'Test',
            email: 'test@boss.local',
            phone: '+919876543210',
            role: 'trainer',
          },
          mustChangePassword: false,
        },
      }),
    });
    expect(screen.getByText('Please add your mobile number.')).toBeInTheDocument();
    const field = screen.getByLabelText('Mobile number (10 digits)');
    await user.type(field, '12345');
    await user.click(screen.getByRole('button', { name: 'Save number' }));
    expect(await screen.findByText(/valid 10-digit/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(false);

    await user.clear(field);
    await user.type(field, '9876543210');
    await user.click(screen.getByRole('button', { name: 'Save number' }));
    expect(await screen.findByText('Mobile number saved.')).toBeInTheDocument();
    expect(screen.getByText('+91 98765 43210')).toBeInTheDocument();
    expect(screen.queryByText('Please add your mobile number.')).not.toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({ phone: '+919876543210' });
  });

  it('shows a duplicate number next to the field', async () => {
    const { user } = await open({
      ...noPhone,
      'PATCH /api/auth/me': () => ({ status: 409, body: { error: { message: 'in use' } } }),
    });
    await user.type(screen.getByLabelText('Mobile number (10 digits)'), '9876543210');
    await user.click(screen.getByRole('button', { name: 'Save number' }));
    expect(await screen.findByText('That mobile number is already in use')).toBeInTheDocument();
  });
});

describe('Profile gym rank (C-06)', () => {
  it('members can leave the ranking; staff and trainers do not see the switch', async () => {
    let optOut = false;
    const fetchMock = mockFetch({
      ...asRole('member'),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
      'GET /api/members/me/preferences': () => ({ body: { rankingOptOut: optOut } }),
      'PATCH /api/members/me/preferences': (_u, init) => {
        optOut = JSON.parse(String(init!.body)).rankingOptOut;
        return { body: { rankingOptOut: optOut } };
      },
    });
    renderApp('/member/profile');
    const toggle = await screen.findByRole('switch', { name: 'Include me in gym rankings' });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toBeChecked();
    expect(toggle).toHaveAccessibleDescription(/Only you ever see your rank/);
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).not.toBeChecked());
    expect(optOut).toBe(true);
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(true);
  });

  it('is not shown to trainers', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/profile');
    await screen.findByRole('heading', { name: 'Profile' });
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });
});
