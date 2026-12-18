import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayIst, tomorrow } from '../../lib/dates';
import { asRole, mockFetch } from '../../test/render';
import { inquiry, renderInquiries } from './inquiryTestKit';

afterEach(() => vi.unstubAllGlobals());

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const staff = { id: 'a1', firstName: 'Priya', role: 'admin' as const };
const withLog = inquiry({
  id: 'i2',
  name: 'Karan Mehta',
  status: 'follow_up',
  due: 'overdue',
  followUpOn: '2026-12-14',
  email: 'karan@example.com',
  gender: 'male',
  dateOfBirth: '1995-03-02',
  followUps: [
    {
      id: 'f2',
      at: '2026-12-13T09:30:00.000Z',
      by: staff,
      note: 'Visited the gym, liked the floor',
      nextFollowUpOn: '2026-12-14',
    },
    {
      id: 'f1',
      at: '2026-12-11T05:00:00.000Z',
      by: { id: 'o1', firstName: 'Owner', role: 'owner' },
      note: 'Called, asked for a call back',
      nextFollowUpOn: '2026-12-13',
    },
  ],
});
const base = (role: 'owner' | 'admin', i = withLog, extra: Record<string, H> = {}) => ({
  ...asRole(role),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  [`GET /api/admin/inquiries/${i.id}`]: () => ({ body: { inquiry: i } }),
  'GET /api/admin/inquiries?view=due': () => ({ body: { inquiries: [], nextCursor: null } }),
  ...extra,
});
const sent = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === method)
    .map(([, i]) => (i?.body ? JSON.parse(String(i.body)) : null));

describe('Inquiry detail', () => {
  it('shows every field and the log newest first with its authors (INQ-05)', async () => {
    mockFetch(base('owner'));
    renderInquiries('/admin/inquiries/i2');
    const summary = await screen.findByRole('region', { name: 'Karan Mehta' });
    // The status badge and the "Follow-up" date label.
    expect(within(summary).getAllByText('Follow-up')).toHaveLength(2);
    expect(within(summary).getByText('Overdue')).toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: '+91 90001 00001' })).toHaveAttribute(
      'href',
      'tel:+919000100001',
    );
    expect(within(summary).getByRole('link', { name: 'karan@example.com' })).toBeInTheDocument();
    for (const text of [
      'Walk-in',
      'Fat loss',
      'Evening',
      'Male',
      'Thu 2 Mar',
      'Wants evening batch',
    ]) {
      expect(within(summary).getByText(text)).toBeInTheDocument();
    }
    expect(within(summary).getByText(/Created by Owner on/)).toBeInTheDocument();

    const history = screen.getByRole('region', { name: 'History' });
    const items = within(within(history).getByRole('list')).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('by Priya');
    expect(items[0]).toHaveTextContent('Visited the gym, liked the floor');
    expect(items[0]).toHaveTextContent('Next: Mon 14 Dec');
    expect(items[1]).toHaveTextContent('by Owner');
    expect(items[1]).toHaveTextContent('Called, asked for a call back');
    expect(items[2]).toHaveTextContent('Inquiry created');
  });

  it('adds a follow-up with a bounded date, then clears the form (INQ-06)', async () => {
    const f = mockFetch(
      base('owner', withLog, {
        'POST /api/admin/inquiries/i2/follow-ups': () => ({
          status: 201,
          body: { inquiry: withLog },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/i2');
    const form = await screen.findByRole('region', { name: 'Add follow-up' });
    const next = within(form).getByLabelText('Next follow-up');
    expect(next).toHaveValue(tomorrow());
    expect(next).toHaveAttribute('min', todayIst());
    expect(next).toHaveAttribute('max', addDays(todayIst(), 365));
    expect(within(form).getByLabelText('Note')).toBeRequired();
    await userEvent.type(within(form).getByLabelText('Note'), '  Will join on Monday ');
    await userEvent.click(within(form).getByRole('button', { name: 'Save follow-up' }));
    expect(await within(form).findByText('Follow-up saved')).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/admin/inquiries/i2/follow-ups')).toEqual([
      { note: 'Will join on Monday', nextFollowUpOn: tomorrow() },
    ]);
    expect(within(form).getByLabelText('Note')).toHaveValue('');
  });

  it('maps follow-up errors to words', async () => {
    mockFetch(
      base('owner', withLog, {
        'POST /api/admin/inquiries/i2/follow-ups': () => ({
          status: 409,
          body: { error: { code: 'follow_up_limit', message: 'x' } },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/i2');
    const form = await screen.findByRole('region', { name: 'Add follow-up' });
    await userEvent.type(within(form).getByLabelText('Note'), 'x');
    await userEvent.click(within(form).getByRole('button', { name: 'Save follow-up' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(
      'This inquiry has reached the limit of 100 follow-ups.',
    );
  });

  it('Mark lost needs a reason and sends it with the note (INQ-08)', async () => {
    const f = mockFetch(
      base('owner', withLog, {
        'POST /api/admin/inquiries/i2/lose': () => ({
          body: { inquiry: { ...withLog, status: 'lost', lostReason: 'price' } },
        }),
      }),
    );
    renderInquiries('/admin/inquiries/i2');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark lost' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mark lost' });
    const confirm = within(dialog).getByRole('button', { name: 'Mark lost' });
    expect(confirm).toBeDisabled();
    expect(
      within(dialog).getByText('Lost inquiries are deleted after 180 days.'),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByRole('radio')).toHaveLength(7);
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Price' }));
    await userEvent.type(within(dialog).getByLabelText('Note (optional)'), 'Too far from home');
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(sent(f, 'POST', '/api/admin/inquiries/i2/lose')).toEqual([
        { reason: 'price', note: 'Too far from home' },
      ]),
    );
  });

  it('Delete is only for the owner, confirms, and goes back to the list (INQ-13)', async () => {
    mockFetch(base('admin'));
    const admin = renderInquiries('/admin/inquiries/i2');
    await screen.findByRole('region', { name: 'Karan Mehta' });
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    admin.unmount();

    const f = mockFetch(
      base('owner', withLog, {
        // The mock cannot build a bodyless 204; the client reads any empty body as null.
        'DELETE /api/admin/inquiries/i2': () => ({ body: null }),
      }),
    );
    renderInquiries('/admin/inquiries/i2');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete inquiry' });
    expect(within(dialog).getByText(/can't be undone/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent(/^\/admin\/inquiries$/),
    );
    expect(sent(f, 'DELETE', '/api/admin/inquiries/i2')).toHaveLength(1);
  });

  it('closed inquiries are read-only: no Edit, follow-up form or Mark lost (INQ-07)', async () => {
    const lost = inquiry({
      id: 'i3',
      name: 'Vivek Nair',
      status: 'lost',
      due: null,
      followUpOn: null,
      lostReason: 'price',
      lostNote: 'Found a cheaper gym',
      closedAt: '2026-12-06T05:00:00.000Z',
    });
    mockFetch(base('owner', lost));
    renderInquiries('/admin/inquiries/i3');
    const summary = await screen.findByRole('region', { name: 'Vivek Nair' });
    expect(within(summary).getByText('Lost: Price')).toBeInTheDocument();
    expect(within(summary).getByText('Found a cheaper gym')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit inquiry details' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Add follow-up' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark lost' })).not.toBeInTheDocument();
    // The owner can still delete it.
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('an enrolled inquiry has no contact details and links to the member', async () => {
    const enrolled = inquiry({
      id: 'i4',
      name: 'Aarav Shah',
      status: 'enrolled',
      phone: null,
      email: null,
      due: null,
      followUpOn: null,
      member: { id: 'u9', firstName: 'Aarav' },
    });
    mockFetch(base('admin', enrolled));
    renderInquiries('/admin/inquiries/i4');
    const summary = await screen.findByRole('region', { name: 'Aarav Shah' });
    expect(within(summary).queryByText('Mobile')).not.toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: 'Enrolled as Aarav' })).toHaveAttribute(
      'href',
      '/admin/users?role=member',
    );
  });

  it('edit sends only what changed, and null for a cleared optional field', async () => {
    const f = mockFetch(
      base('owner', withLog, {
        'PATCH /api/admin/inquiries/i2': () => ({ body: { inquiry: withLog } }),
      }),
    );
    renderInquiries('/admin/inquiries/i2');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit inquiry details' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit inquiry' });
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Karan Mehta');
    expect(within(dialog).getByLabelText('Mobile number')).toHaveValue('9000100001');
    // The overdue follow-up date is kept as it is: it must not block saving.
    expect(within(dialog).getByLabelText('Follow up on')).toHaveValue('2026-12-14');
    await userEvent.clear(within(dialog).getByLabelText('Email (optional)'));
    await userEvent.type(within(dialog).getByLabelText('Name'), ' Jr');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Details saved')).toBeInTheDocument();
    expect(sent(f, 'PATCH', '/api/admin/inquiries/i2')).toEqual([
      { name: 'Karan Mehta Jr', email: null },
    ]);
  });

  it('shows the campaign of a Meta ads lead, and edit sends it, or null when cleared (ANA-07 UI)', async () => {
    const meta = inquiry({
      id: 'i8',
      name: 'Ritika Test',
      source: 'meta_ads',
      campaign: 'New Year Transformation',
    });
    const f = mockFetch(
      base('owner', meta, { 'PATCH /api/admin/inquiries/i8': () => ({ body: { inquiry: meta } }) }),
    );
    renderInquiries('/admin/inquiries/i8');
    const summary = await screen.findByRole('region', { name: 'Ritika Test' });
    expect(within(summary).getByText('Meta ads')).toBeInTheDocument();
    expect(within(summary).getByText('New Year Transformation')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Edit inquiry details' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit inquiry' });
    const field = within(dialog).getByLabelText('Campaign (optional)');
    expect(field).toHaveValue('New Year Transformation');
    await userEvent.clear(field);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Details saved');
    expect(sent(f, 'PATCH', '/api/admin/inquiries/i8')).toEqual([{ campaign: null }]);
  });

  it('moving a lead off Meta ads hides Campaign and does not send one', async () => {
    const meta = inquiry({
      id: 'i8',
      name: 'Ritika Test',
      source: 'meta_ads',
      campaign: 'Pilates Launch',
    });
    const f = mockFetch(
      base('owner', meta, { 'PATCH /api/admin/inquiries/i8': () => ({ body: { inquiry: meta } }) }),
    );
    renderInquiries('/admin/inquiries/i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit inquiry details' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit inquiry' });
    await userEvent.selectOptions(within(dialog).getByLabelText('Source'), 'referral');
    expect(within(dialog).queryByLabelText('Campaign (optional)')).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Details saved');
    expect(sent(f, 'PATCH', '/api/admin/inquiries/i8')).toEqual([{ source: 'referral' }]);
  });

  it('says so when the inquiry no longer exists', async () => {
    mockFetch({
      ...base('owner'),
      'GET /api/admin/inquiries/zz': () => ({
        status: 404,
        body: { error: { code: 'inquiry_not_found', message: 'x' } },
      }),
    });
    renderInquiries('/admin/inquiries/zz');
    expect(await screen.findByRole('alert')).toHaveTextContent('This inquiry no longer exists.');
  });
});
