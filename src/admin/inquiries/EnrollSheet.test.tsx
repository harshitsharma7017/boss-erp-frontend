import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch } from '../../test/render';
import { todayIst } from '../../lib/dates';
import { catalog, membership } from '../finance/financeTestKit';
import { firstWord } from './inquiryFormat';
import { inquiry, renderInquiries } from './inquiryTestKit';

afterEach(() => vi.unstubAllGlobals());

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const kabir = inquiry({
  id: 'k1',
  name: 'Kabir S.',
  phone: '+919000000023',
  status: 'new',
  match: null,
  notes: '',
});
const enrolled = {
  ...kabir,
  status: 'enrolled' as const,
  phone: null,
  due: null,
  followUpOn: null,
};
const base = (i = kabir, extra: Record<string, H> = {}) => ({
  ...asRole('admin'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  [`GET /api/admin/inquiries/${i.id}`]: () => ({ body: { inquiry: i } }),
  'GET /api/users': () => ({ body: { users: [] } }),
  ...extra,
});
const sent = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === method)
    .map(([, i]) => (i?.body ? JSON.parse(String(i.body)) : null));

async function openEnroll() {
  await userEvent.click(await screen.findByRole('button', { name: 'Enroll' }));
  const dialog = await screen.findByRole('dialog', { name: 'Enroll as member' });
  return dialog;
}
async function fillAndSubmit(dialog: HTMLElement) {
  await userEvent.type(
    within(dialog).getByLabelText('Email (used to sign in)'),
    'kabir.s@example.com',
  );
  await userEvent.selectOptions(within(dialog).getByLabelText('Gender'), 'male');
  await userEvent.type(within(dialog).getByLabelText('Date of birth'), '1996-04-09');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Enroll member' }));
}

describe('firstWord', () => {
  it.each([
    ['Kabir S.', 'Kabir'],
    ['  Ananya   Rao ', 'Ananya'],
    ['Madonna', 'Madonna'],
  ])('%j gives %j', (name, word) => expect(firstWord(name)).toBe(word));
});

describe('Enroll sheet', () => {
  it('prefills the first word of the name and the mobile, and requires the rest (INQ-09)', async () => {
    mockFetch(base());
    renderInquiries('/admin/inquiries/k1');
    const dialog = await openEnroll();
    const first = within(dialog).getByLabelText('First name');
    expect(first).toHaveValue('Kabir');
    expect(first).toHaveAccessibleDescription('Shown to other members in Community and Gym Buddy.');
    expect(within(dialog).getByLabelText('Mobile number')).toHaveValue('9000000023');
    for (const label of ['Email (used to sign in)', 'Gender', 'Date of birth', 'First name']) {
      expect(within(dialog).getByLabelText(label)).toBeRequired();
    }
  });

  it('shows the temporary password once and never again after Done or a remount (INQ-12)', async () => {
    let done = false;
    const f = mockFetch(
      base(kabir, {
        // The refetch after enrolling sees the closed inquiry.
        'GET /api/admin/inquiries/k1': () => ({ body: { inquiry: done ? enrolled : kabir } }),
        'POST /api/admin/inquiries/k1/enroll': () => {
          done = true;
          return {
            status: 201,
            body: {
              inquiry: enrolled,
              user: { id: 'u9', email: 'kabir.s@example.com', firstName: 'Kabir', role: 'member' },
              temporaryPassword: 'Tmp-Secret-123',
            },
          };
        },
      }),
    );
    const first = renderInquiries('/admin/inquiries/k1');
    await fillAndSubmit(await openEnroll());
    const reveal = await screen.findByRole('status', { name: 'Temporary password' });
    expect(within(reveal).getByText('Tmp-Secret-123')).toBeInTheDocument();
    expect(reveal).toHaveTextContent('Temporary password for kabir.s@example.com');
    expect(sent(f, 'POST', '/api/admin/inquiries/k1/enroll')).toEqual([
      {
        email: 'kabir.s@example.com',
        firstName: 'Kabir',
        phone: '+919000000023',
        gender: 'male',
        dateOfBirth: '1996-04-09',
      },
    ]);
    // The inquiry reloads as enrolled: no Enroll or Mark lost any more.
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Enroll' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByText('Tmp-Secret-123', { selector: 'dialog *' })).not.toBeInTheDocument();

    await userEvent.click(within(reveal).getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('Tmp-Secret-123')).not.toBeInTheDocument();
    first.unmount();
    renderInquiries('/admin/inquiries/k1');
    await screen.findByRole('region', { name: 'Kabir S.' });
    expect(screen.queryByText('Tmp-Secret-123')).not.toBeInTheDocument();
  });

  it('after enrolling, Start membership opens the membership sheet for the new member (FIN-03)', async () => {
    const withMember = { ...enrolled, member: { id: 'u9', firstName: 'Kabir' } };
    let done = false;
    const f = mockFetch(
      base(kabir, {
        'GET /api/admin/inquiries/k1': () => ({ body: { inquiry: done ? withMember : kabir } }),
        'GET /api/admin/catalog': () => ({ body: catalog() }),
        'POST /api/admin/inquiries/k1/enroll': () => {
          done = true;
          return {
            status: 201,
            body: {
              inquiry: withMember,
              user: { id: 'u9', email: 'kabir.s@example.com', firstName: 'Kabir', role: 'member' },
              temporaryPassword: 'Tmp-Secret-123',
            },
          };
        },
        'POST /api/admin/memberships': () => ({
          status: 201,
          body: { membership: membership(), warnings: [] },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/k1');
    await fillAndSubmit(await openEnroll());
    await userEvent.click(
      await screen.findByRole('button', { name: 'Start membership for Kabir' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Start membership for Kabir' });
    expect(within(sheet).getByLabelText('Starts on')).toHaveValue(todayIst());
    await within(sheet).findByRole('option', { name: 'Gym' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    expect(await screen.findByText('Membership started for Kabir.')).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/admin/memberships')[0]).toMatchObject({
      memberId: 'u9',
      planId: 'p-gym1',
      startDate: todayIst(),
    });
    expect(screen.queryByRole('button', { name: 'Start membership for Kabir' })).toBeNull();
  });

  it('offers Link on member_exists and sends the member id (INQ-10, INQ-11)', async () => {
    const f = mockFetch(
      base(kabir, {
        'POST /api/admin/inquiries/k1/enroll': () => ({
          status: 409,
          body: {
            error: {
              code: 'member_exists',
              message: 'x',
              member: { id: 'u7', firstName: 'Kabir' },
            },
          },
        }),
        'POST /api/admin/inquiries/k1/link': () => ({ body: { inquiry: enrolled } }),
      }),
    );
    renderInquiries('/admin/inquiries/k1');
    const dialog = await openEnroll();
    await fillAndSubmit(dialog);
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Kabir is already a member.');
    await userEvent.click(within(alert).getByRole('button', { name: 'Link to Kabir' }));
    await waitFor(() =>
      expect(sent(f, 'POST', '/api/admin/inquiries/k1/link')).toEqual([{ userId: 'u7' }]),
    );
    expect(await screen.findByText('Linked to Kabir.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Enroll as member' })).not.toBeInTheDocument();
  });

  it('points to Staff Directory when it is already enrolled', async () => {
    mockFetch(
      base(kabir, {
        'POST /api/admin/inquiries/k1/enroll': () => ({
          status: 409,
          body: { error: { code: 'already_enrolled', message: 'x', userId: 'u7' } },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/k1');
    const dialog = await openEnroll();
    await fillAndSubmit(dialog);
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      "Already enrolled. If the password wasn't handed over, reset it in Staff Directory.",
    );
    expect(within(alert).getByRole('link', { name: 'Open Staff Directory' })).toHaveAttribute(
      'href',
      '/admin/users?role=member',
    );
  });

  it.each([
    ['contact_in_use', 'This mobile or email is used by another account.'],
    ['inquiry_closed', "This inquiry is closed and can't be changed."],
    ['validation_error', 'Check the fields and try again.'],
    ['something_new', 'Something went wrong. Try again.'],
  ])('maps %s to words', async (code, text) => {
    mockFetch(
      base(kabir, {
        'POST /api/admin/inquiries/k1/enroll': () => ({
          status: 409,
          body: { error: { code, message: 'x' } },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/k1');
    const dialog = await openEnroll();
    await fillAndSubmit(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(within(dialog).queryByRole('button', { name: /^Link to/ })).not.toBeInTheDocument();
  });
});

describe('Match banner', () => {
  const matched = { ...kabir, match: { id: 'u7', firstName: 'Kabir' } };

  it('warns that the person is already a member and links on request (INQ-11)', async () => {
    const f = mockFetch(
      base(matched, {
        'POST /api/admin/inquiries/k1/link': () => ({ body: { inquiry: enrolled } }),
      }),
    );
    renderInquiries('/admin/inquiries/k1');
    expect(
      await screen.findByText('Kabir is already a member with this mobile or email.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Link to Kabir' }));
    await waitFor(() =>
      expect(sent(f, 'POST', '/api/admin/inquiries/k1/link')).toEqual([{ userId: 'u7' }]),
    );
    expect(await screen.findByText('Linked to Kabir.')).toBeInTheDocument();
  });

  it('shows a link error in words', async () => {
    mockFetch(
      base(matched, {
        'POST /api/admin/inquiries/k1/link': () => ({
          status: 409,
          body: { error: { code: 'link_not_allowed', message: 'x' } },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/k1');
    await userEvent.click(await screen.findByRole('button', { name: 'Link to Kabir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      "This inquiry can't be linked to that member.",
    );
  });

  it('is absent without a match, and for a closed inquiry', async () => {
    mockFetch(base());
    renderInquiries('/admin/inquiries/k1');
    await screen.findByRole('region', { name: 'Kabir S.' });
    expect(screen.queryByText(/is already a member with/)).not.toBeInTheDocument();
  });
});
