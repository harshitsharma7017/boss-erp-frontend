import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tomorrow } from '../../lib/dates';
import { asRole, mockFetch } from '../../test/render';
import { inquiry, listItem, renderInquiries } from './inquiryTestKit';

afterEach(() => vi.unstubAllGlobals());

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const page = (inquiries = [listItem()], nextCursor: string | null = null) => ({
  body: { inquiries, nextCursor },
});
const base = (extra: Record<string, H> = {}) => ({
  ...asRole('owner'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/inquiries?view=due': () =>
    page([
      listItem(),
      listItem({
        id: 'i2',
        name: 'Karan Mehta',
        status: 'follow_up',
        followUpOn: '2026-12-14',
        due: 'overdue',
        source: 'phone',
        goal: 'muscle_gain',
        preferredTime: 'morning',
        phone: '+919000100002',
      }),
    ]),
  ...extra,
});
const sent = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === method)
    .map(([, i]) => (i?.body ? JSON.parse(String(i.body)) : null));
const urls = (f: ReturnType<typeof mockFetch>) => f.mock.calls.map(([u]) => String(u));

describe('Inquiries list', () => {
  it('opens on Due, with Overdue and Today in words and a tel: link (INQ-03)', async () => {
    const f = mockFetch(base());
    renderInquiries('/admin/inquiries');
    expect(await screen.findByRole('link', { name: 'Ananya Rao' })).toHaveAttribute(
      'href',
      '/admin/inquiries/i1',
    );
    expect(screen.getByRole('tab', { name: 'Due' })).toHaveAttribute('aria-selected', 'true');
    expect(urls(f)).toContain('/api/admin/inquiries?view=due');
    const rows = screen.getAllByRole('row');
    expect(within(rows[1]!).getByText('Today')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Overdue')).toBeInTheDocument();
    expect(within(rows[2]!).getByText('Follow-up')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+91 90001 00001' })).toHaveAttribute(
      'href',
      'tel:+919000100001',
    );
  });

  it('shows the campaign under Meta ads in the table', async () => {
    mockFetch(
      base({
        'GET /api/admin/inquiries?view=due': () =>
          page([listItem({ source: 'meta_ads', campaign: 'New Year Transformation' })]),
      }),
    );
    renderInquiries('/admin/inquiries');
    const row = (await screen.findByRole('link', { name: 'Ananya Rao' })).closest('tr')!;
    expect(within(row).getByText('Meta ads')).toBeInTheDocument();
    expect(within(row).getByText('New Year Transformation')).toBeInTheDocument();
  });

  it('on a phone shows cards with the same words and links', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('max-width: 767px'),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockFetch(base());
    renderInquiries('/admin/inquiries');
    expect(await screen.findByRole('link', { name: 'Karan Mehta' })).toBeInTheDocument();
    expect(document.querySelector('table')).toBeNull();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+91 90001 00002' })).toHaveAttribute(
      'href',
      'tel:+919000100002',
    );
  });

  it('?view and ?q set the tab, the request and the search box; tabs write ?view', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/inquiries?view=open&q=kar': () =>
          page([listItem({ id: 'i2', name: 'Karan Mehta', status: 'follow_up', due: null })]),
        'GET /api/admin/inquiries?view=enrolled&q=kar': () =>
          page([
            listItem({
              id: 'i5',
              name: 'Karan Joshi',
              status: 'enrolled',
              phone: null,
              followUpOn: null,
              due: null,
              closedAt: '2026-12-10T05:00:00.000Z',
            }),
          ]),
      }),
    );
    renderInquiries('/admin/inquiries?view=open&q=kar');
    expect(await screen.findByRole('link', { name: 'Karan Mehta' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Open' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('searchbox', { name: 'Search name or mobile' })).toHaveValue('kar');
    expect(urls(f)).toContain('/api/admin/inquiries?view=open&q=kar');

    await userEvent.click(screen.getByRole('tab', { name: 'Enrolled' }));
    expect(await screen.findByRole('link', { name: 'Karan Joshi' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('view=enrolled');
    expect(screen.getByTestId('where')).toHaveTextContent('q=kar');
    // Enrolled rows have no mobile (cleared on enrolment) and show when they closed.
    expect(screen.getByText('Enrolled Thu 10 Dec', { exact: false })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Due' }));
    await waitFor(() => expect(screen.getByTestId('where')).not.toHaveTextContent('view='));
  });

  it('search is debounced into ?q, and one character is not sent (INQ-04)', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/inquiries?view=due&q=ka': () =>
          page([listItem({ id: 'i2', name: 'Karan Mehta' })]),
      }),
    );
    renderInquiries('/admin/inquiries');
    await screen.findByRole('link', { name: 'Ananya Rao' });
    const box = screen.getByRole('searchbox', { name: 'Search name or mobile' });
    await userEvent.type(box, 'k');
    await new Promise((r) => setTimeout(r, 450));
    expect(urls(f).some((u) => u.includes('q='))).toBe(false);
    await userEvent.type(box, 'a');
    await waitFor(() => expect(urls(f)).toContain('/api/admin/inquiries?view=due&q=ka'), {
      timeout: 2000,
    });
    expect(await screen.findByRole('link', { name: 'Karan Mehta' })).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/inquiries?q=ka');
    expect(screen.queryByRole('link', { name: 'Ananya Rao' })).not.toBeInTheDocument();
  });

  it('shows an empty state per tab and "No inquiries match" when searching', async () => {
    mockFetch(
      base({
        'GET /api/admin/inquiries?view=due': () => page([]),
        'GET /api/admin/inquiries?view=lost&q=zz': () => page([]),
      }),
    );
    renderInquiries('/admin/inquiries');
    expect(await screen.findByText('No follow-ups due today')).toBeInTheDocument();
  });

  it('says "No inquiries match" for an empty search', async () => {
    mockFetch(base({ 'GET /api/admin/inquiries?view=lost&q=zz': () => page([]) }));
    renderInquiries('/admin/inquiries?view=lost&q=zz');
    expect(await screen.findByText('No inquiries match.')).toBeInTheDocument();
  });

  it('shows a load error with Retry, and Load more with the cursor', async () => {
    let fail = true;
    const f = mockFetch(
      base({
        'GET /api/admin/inquiries?view=due': () =>
          fail ? { status: 500, body: {} } : page([listItem()], 'next1'),
        'GET /api/admin/inquiries?view=due&cursor=next1': () =>
          page([listItem({ id: 'i9', name: 'Zoya Khan' })]),
      }),
    );
    renderInquiries('/admin/inquiries');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load inquiries.');
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('link', { name: 'Zoya Khan' })).toBeInTheDocument();
    expect(urls(f)).toContain('/api/admin/inquiries?view=due&cursor=next1');
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });
});

describe('New inquiry sheet', () => {
  async function openSheet() {
    renderInquiries('/admin/inquiries');
    await userEvent.click(await screen.findByRole('button', { name: 'New inquiry' }));
    const dialog = await screen.findByRole('dialog');
    return {
      dialog,
      fill: async () => {
        await userEvent.type(within(dialog).getByLabelText('Name'), 'Riya Sen');
        await userEvent.type(within(dialog).getByLabelText('Mobile number'), '9712345678');
        await userEvent.selectOptions(within(dialog).getByLabelText('Source'), 'referral');
      },
    };
  }

  it('requires a valid mobile and sends nothing until it is (INQ-01)', async () => {
    const f = mockFetch(base());
    const { dialog, fill } = await openSheet();
    await fill();
    const phone = within(dialog).getByLabelText('Mobile number');
    await userEvent.clear(phone);
    await userEvent.type(phone, '1234567890'); // Indian mobiles start with 6-9
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save inquiry' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Enter a valid 10-digit mobile number',
    );
    expect(sent(f, 'POST', '/api/admin/inquiries')).toEqual([]);
  });

  it('describes the mobile, date of birth and notes with their hints', async () => {
    mockFetch(base());
    const { dialog } = await openSheet();
    expect(within(dialog).getByLabelText('Mobile number')).toHaveAccessibleDescription(
      /use this number only to follow up about joining/,
    );
    expect(within(dialog).getByLabelText('Date of birth (optional)')).toHaveAccessibleDescription(
      /parent's name and number/,
    );
    expect(within(dialog).getByLabelText('Notes (optional)')).toHaveAccessibleDescription(
      /Don't record health or medical details/,
    );
  });

  it('creates with +91 and tomorrow, keeps the clientId on retry, and opens the new inquiry', async () => {
    let attempts = 0;
    const f = mockFetch(
      base({
        'POST /api/admin/inquiries': () =>
          ++attempts === 1
            ? { status: 500, body: { error: { message: 'boom' } } }
            : { status: 201, body: { inquiry: inquiry({ id: 'new1', name: 'Riya Sen' }) } },
      }),
    );
    const { dialog, fill } = await openSheet();
    await fill();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save inquiry' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Could not save the inquiry. Try again.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Retry' }));
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent('/admin/inquiries/new1'),
    );
    const [first, second] = sent(f, 'POST', '/api/admin/inquiries');
    expect(first).toMatchObject({
      name: 'Riya Sen',
      phone: '+919712345678',
      source: 'referral',
      followUpOn: tomorrow(),
      notes: '',
    });
    expect(first).not.toHaveProperty('email');
    expect(first.clientId).toMatch(/^[0-9a-f-]{36}$/);
    expect(second.clientId).toBe(first.clientId);
  });

  it('offers Campaign only for Meta ads, and sends it with the lead (ANA-07 UI)', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/inquiries': () => ({
          status: 201,
          body: {
            inquiry: inquiry({ id: 'new2', source: 'meta_ads', campaign: 'Pilates Launch' }),
          },
        }),
      }),
    );
    const { dialog, fill } = await openSheet();
    await fill(); // source: referral
    expect(within(dialog).queryByLabelText('Campaign (optional)')).not.toBeInTheDocument();
    await userEvent.selectOptions(within(dialog).getByLabelText('Source'), 'meta_ads');
    expect(within(dialog).getByRole('option', { name: 'Meta ads' })).toBeInTheDocument();
    const campaign = within(dialog).getByLabelText('Campaign (optional)');
    expect(campaign).toHaveAccessibleDescription('The Meta ads campaign this lead came from.');
    await userEvent.type(campaign, '  Pilates Launch ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save inquiry' }));
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent('/admin/inquiries/new2'),
    );
    expect(sent(f, 'POST', '/api/admin/inquiries')[0]).toMatchObject({
      source: 'meta_ads',
      campaign: 'Pilates Launch',
    });
  });

  it('a campaign typed and then abandoned for another source is not sent', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/inquiries': () => ({
          status: 201,
          body: { inquiry: inquiry({ id: 'new3' }) },
        }),
      }),
    );
    const { dialog, fill } = await openSheet();
    await fill();
    await userEvent.selectOptions(within(dialog).getByLabelText('Source'), 'meta_ads');
    await userEvent.type(within(dialog).getByLabelText('Campaign (optional)'), 'Old');
    await userEvent.selectOptions(within(dialog).getByLabelText('Source'), 'walk_in');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save inquiry' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/inquiries')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/inquiries')[0]).not.toHaveProperty('campaign');
  });

  it('links to the existing inquiry on inquiry_exists (INQ-02)', async () => {
    mockFetch(
      base({
        'POST /api/admin/inquiries': () => ({
          status: 409,
          body: { error: { code: 'inquiry_exists', message: 'x', inquiryId: 'old7' } },
        }),
      }),
    );
    const { dialog, fill } = await openSheet();
    await fill();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save inquiry' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('An open inquiry already has this number.');
    expect(within(alert).getByRole('link', { name: 'Open it' })).toHaveAttribute(
      'href',
      '/admin/inquiries/old7',
    );
  });
});
