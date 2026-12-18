import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RenewalRow } from '@contract';
import { mockFetch } from '../../test/render';
import {
  authAs,
  catalog,
  membership,
  renewalRow,
  renderFinance,
  sent,
  type Handlers,
} from './financeTestKit';

afterEach(() => vi.unstubAllGlobals());

const meera = renewalRow({
  membership: membership({
    id: 'ms2',
    member: { id: 'u2', firstName: 'Meera' },
    state: 'expired',
    renewal: 'overdue',
    daysLeft: -4,
    endDate: '2026-12-13',
    balancePaise: 0,
  }),
  member: { id: 'u2', firstName: 'Meera', phone: '+919000000012', status: 'active' },
  // `message` is always not_configured today: the page must not turn it into "messaged".
  lastReminder: { stage: 'overdue', at: '2026-12-14T05:00:00.000Z', message: 'not_configured' },
  lastContact: { channel: 'whatsapp', at: '2026-12-15T05:00:00.000Z', by: { firstName: 'Priya' } },
});

const list = (rows: RenewalRow[], total = rows.length) => ({
  body: { rows, total },
});
const base = (extra: Handlers = {}): Handlers => ({
  ...authAs('admin'),
  'GET /api/admin/renewals/count': () => ({ body: { due: 1, overdue: 1 } }),
  'GET /api/admin/renewals?view=due': () => list([renewalRow()]),
  'GET /api/admin/renewals?view=overdue': () => list([meera]),
  'GET /api/admin/renewals?view=lapsed': () => list([]),
  ...extra,
});

describe('Renewals page (FIN-10 UI)', () => {
  it('lists who is due with the plan, the end date in words and the tab counts', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/renewals');
    const card = (await screen.findByRole('link', { name: 'Aarav' })).closest('li')!;
    expect(f.mock.calls.map(([u]) => String(u))).toContain('/api/admin/renewals?view=due');
    expect(within(card).getByText('Gym · 1 month')).toBeInTheDocument();
    expect(within(card).getByText('Due')).toBeInTheDocument();
    expect(within(card).getByText('3 days left')).toBeInTheDocument();
    expect(within(card).getByText('No app reminder sent yet')).toBeInTheDocument();
    expect(within(card).getByText('Nobody has contacted them yet')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Due (1)' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Overdue (1)' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Lapsed' })).toBeInTheDocument();
  });

  it('switches to Overdue and Lapsed with ?view=, and shows an empty state in words', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/renewals');
    await screen.findByRole('link', { name: 'Aarav' });
    await userEvent.click(screen.getByRole('tab', { name: 'Overdue (1)' }));
    const card = (await screen.findByRole('link', { name: 'Meera' })).closest('li')!;
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/renewals?view=overdue');
    expect(within(card).getByText('Overdue')).toBeInTheDocument();
    expect(within(card).getByText('Ended 4 days ago')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Lapsed' }));
    expect(await screen.findByText('Nobody has lapsed')).toBeInTheDocument();
    expect(f.mock.calls.map(([u]) => String(u))).toContain('/api/admin/renewals?view=lapsed');
  });

  it('opens a deep link on the Overdue tab', async () => {
    mockFetch(base());
    renderFinance('/admin/renewals?view=overdue');
    expect(await screen.findByRole('link', { name: 'Meera' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^Overdue/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the last reminder and the last contact in words, never as messaged or delivered', async () => {
    mockFetch(base());
    renderFinance('/admin/renewals?view=overdue');
    const card = (await screen.findByRole('link', { name: 'Meera' })).closest('li')!;
    expect(
      within(card).getByText('App reminder sent Mon 14 Dec (the day after)'),
    ).toBeInTheDocument();
    expect(within(card).getByText('WhatsApp opened by Priya on Tue 15 Dec')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/delivered|messaged|not_configured/i);
  });

  it('builds the WhatsApp and SMS links on the device from the stored number, without amounts (FIN-12 UI)', async () => {
    mockFetch(base());
    renderFinance('/admin/renewals');
    const wa = await screen.findByRole('link', { name: 'WhatsApp Aarav' });
    const sms = screen.getByRole('link', { name: 'SMS Aarav' });
    const url = new URL(wa.getAttribute('href')!);
    expect(url.origin + url.pathname).toBe('https://wa.me/919000000011');
    const text = url.searchParams.get('text')!;
    expect(text).toBe(
      'Hi Aarav, your 1 month membership at BOSS Fitness ends on Sat 9 Jan. Please renew at the front desk. Thank you!',
    );
    expect(text).not.toMatch(/₹|\d{4,}/);
    expect(wa).toHaveAttribute('target', '_blank');
    expect(wa).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(sms.getAttribute('href')).toBe(`sms:+919000000011?body=${encodeURIComponent(text)}`);
    // The member's number is not shown as text.
    expect(document.body.textContent).not.toContain('9000000011');
  });

  it('words the text as "ended" once the membership has ended', async () => {
    mockFetch(base());
    renderFinance('/admin/renewals?view=overdue');
    const wa = await screen.findByRole('link', { name: 'WhatsApp Meera' });
    const text = new URL(wa.getAttribute('href')!).searchParams.get('text')!;
    expect(text).toContain('membership at BOSS Fitness ended on');
  });

  it('logs the tap without stopping the link, and the contact line updates', async () => {
    let logged = false;
    const f = mockFetch(
      base({
        'GET /api/admin/renewals?view=due': () =>
          list([
            renewalRow(
              logged
                ? {
                    lastContact: {
                      channel: 'sms',
                      at: new Date().toISOString(),
                      by: { firstName: 'Priya' },
                    },
                  }
                : {},
            ),
          ]),
        'POST /api/admin/renewals/ms1/contacts': () => {
          logged = true;
          return {
            status: 201,
            body: {
              contact: {
                id: 'c1',
                membershipId: 'ms1',
                channel: 'sms',
                at: new Date().toISOString(),
                by: { firstName: 'Priya' },
              },
            },
          };
        },
      }),
    );
    renderFinance('/admin/renewals');
    const sms = await screen.findByRole('link', { name: 'SMS Aarav' });
    // The link's default action must still run: nothing calls preventDefault.
    let prevented: boolean | undefined;
    const spy = (e: Event) => {
      prevented = e.defaultPrevented;
      e.preventDefault(); // keep jsdom from trying to navigate
    };
    document.addEventListener('click', spy);
    fireEvent.click(sms);
    document.removeEventListener('click', spy);
    expect(prevented).toBe(false);
    await waitFor(() =>
      expect(sent(f, 'POST', '/api/admin/renewals/ms1/contacts')).toEqual([{ channel: 'sms' }]),
    );
    expect(await screen.findByText(/SMS opened by Priya on/)).toBeInTheDocument();
  });

  it('shows a failed contact log but keeps both links', async () => {
    mockFetch(
      base({
        'POST /api/admin/renewals/ms1/contacts': () => ({
          status: 500,
          body: { error: { message: 'x' } },
        }),
      }),
    );
    renderFinance('/admin/renewals');
    const wa = await screen.findByRole('link', { name: 'WhatsApp Aarav' });
    const href = wa.getAttribute('href');
    const spy = (e: Event) => e.preventDefault();
    document.addEventListener('click', spy);
    fireEvent.click(wa);
    document.removeEventListener('click', spy);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The link opened, but this contact could not be logged.',
    );
    expect(screen.getByRole('link', { name: 'WhatsApp Aarav' })).toHaveAttribute('href', href);
    expect(screen.getByRole('link', { name: 'SMS Aarav' })).toBeInTheDocument();
  });

  it('handles a member with no mobile number: no links, a note, and Renew still there', async () => {
    mockFetch(
      base({
        'GET /api/admin/renewals?view=due': () =>
          list([
            renewalRow({ member: { id: 'u1', firstName: 'Aarav', phone: null, status: 'active' } }),
          ]),
      }),
    );
    renderFinance('/admin/renewals');
    const card = (await screen.findByRole('link', { name: 'Aarav' })).closest('li')!;
    expect(within(card).queryByRole('link', { name: /WhatsApp|SMS/ })).toBeNull();
    expect(within(card).getByText('No mobile number on file.')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Renew Aarav' })).toBeInTheDocument();
  });

  it('marks a suspended member in words and says no app reminders go out', async () => {
    mockFetch(
      base({
        'GET /api/admin/renewals?view=due': () =>
          list([
            renewalRow({
              member: { id: 'u1', firstName: 'Aarav', phone: '+919000000011', status: 'suspended' },
            }),
          ]),
      }),
    );
    renderFinance('/admin/renewals');
    const card = (await screen.findByRole('link', { name: 'Aarav' })).closest('li')!;
    expect(within(card).getByText('Suspended')).toBeInTheDocument();
    expect(within(card).getByText('Suspended: no app reminders are sent.')).toBeInTheDocument();
  });

  it('says when the list is capped and links to the whole view in Members', async () => {
    mockFetch(base({ 'GET /api/admin/renewals?view=due': () => list([renewalRow()], 340) }));
    renderFinance('/admin/renewals');
    expect(await screen.findByText('Showing the first 1 of 340.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See everyone in Members' })).toHaveAttribute(
      'href',
      '/admin/members?view=due',
    );
  });

  it('shows no cap note when every row is shown', async () => {
    mockFetch(base());
    renderFinance('/admin/renewals');
    await screen.findByRole('link', { name: 'Aarav' });
    expect(screen.queryByText(/Showing the first/)).toBeNull();
  });

  it('keeps the member number out of browser storage and our own URL', async () => {
    mockFetch(base());
    renderFinance('/admin/renewals');
    await screen.findByRole('link', { name: 'WhatsApp Aarav' });
    const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(stored).not.toContain('9000000011');
    expect(window.location.href).not.toContain('9000000011');
    expect(screen.getByTestId('where').textContent).not.toContain('9000000011');
  });

  it('renews from a row: the sheet starts on the API suggestion and renews that membership', async () => {
    let renewed = false;
    const f = mockFetch(
      base({
        'GET /api/admin/renewals?view=due': () => list(renewed ? [] : [renewalRow()]),
        'GET /api/admin/renewals/count': () => ({ body: { due: renewed ? 0 : 1, overdue: 1 } }),
        'GET /api/admin/members/u1': () => ({
          body: {
            member: {
              id: 'u1',
              firstName: 'Aarav',
              email: 'a@x.in',
              phone: '+919000000011',
              status: 'active',
            },
            memberships: [],
            payments: [],
            assignments: [],
            suggestedStart: '2027-01-10',
          },
        }),
        'GET /api/admin/catalog': () => ({ body: catalog() }),
        'GET /api/users': () => ({
          body: { users: [{ id: 't1', firstName: 'Rahul', role: 'trainer', status: 'active' }] },
        }),
        'POST /api/admin/memberships': () => {
          renewed = true;
          return { status: 201, body: { membership: membership(), warnings: [] } };
        },
      }),
    );
    renderFinance('/admin/renewals');
    await userEvent.click(await screen.findByRole('button', { name: 'Renew Aarav' }));
    const sheet = await screen.findByRole('dialog', { name: 'Renew membership for Aarav' });
    expect(within(sheet).getByLabelText('Starts on')).toHaveValue('2027-01-10');
    await within(sheet).findByRole('option', { name: 'Rahul' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    expect(await screen.findByText('Renewal saved for Aarav.')).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/admin/memberships')[0]).toMatchObject({
      memberId: 'u1',
      previousMembershipId: 'ms1',
      startDate: '2027-01-10',
    });
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Aarav' })).toBeNull());
    expect(await screen.findByRole('tab', { name: 'Due (0)' })).toBeInTheDocument();
  });

  it('shows a load error with Retry', async () => {
    mockFetch(base({ 'GET /api/admin/renewals?view=due': () => ({ status: 500, body: {} }) }));
    renderFinance('/admin/renewals');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
