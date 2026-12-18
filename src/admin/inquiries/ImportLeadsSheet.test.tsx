import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ImportResult } from '@contract';
import { asRole, mockFetch } from '../../test/render';
import { listItem, renderInquiries } from './inquiryTestKit';

afterEach(() => vi.unstubAllGlobals());

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const DRY = 'POST /api/admin/inquiries/import?dryRun=true';
const REAL = 'POST /api/admin/inquiries/import';

const result = (over: Partial<ImportResult> = {}): ImportResult => ({
  dryRun: true,
  total: 10,
  created: 4,
  duplicates: { externalLeadId: 1, openInquiry: 1, member: 1, suppressed: 1 },
  invalid: [
    { row: 4, reason: 'bad_phone' },
    { row: 9, reason: 'no_name' },
  ],
  missingColumns: [],
  ...over,
});
const base = (extra: Record<string, H> = {}) => ({
  ...asRole('owner'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/inquiries?view=due': () => ({
    body: { inquiries: [listItem()], nextCursor: null },
  }),
  ...extra,
});
// Fake leads only: made-up names and the +9190001000NN style numbers.
const csv = () =>
  new File(['full_name,phone_number\nTest Lead One,+919000100011\n'], 'leads.csv', {
    type: 'text/csv',
  });
const calls = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls.filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === method);

async function openSheet() {
  renderInquiries('/admin/inquiries');
  const opener = await screen.findByRole('button', { name: 'Import Meta leads' });
  await userEvent.click(opener);
  const dialog = await screen.findByRole('dialog', { name: 'Import Meta leads' });
  return { dialog, opener };
}
const pick = async (dialog: HTMLElement, file = csv()) =>
  userEvent.upload(within(dialog).getByLabelText('Lead Ads CSV file'), file);

describe('Import Meta leads (ANA-08 UI)', () => {
  it('has a labelled file field and says plainly that nothing is synced from Meta', async () => {
    mockFetch(base());
    const { dialog } = await openSheet();
    const input = within(dialog).getByLabelText('Lead Ads CSV file');
    expect(input).toHaveAttribute('type', 'file');
    expect(input).toHaveAttribute('accept', '.csv,text/csv');
    expect(input).toHaveAccessibleDescription(/nothing is added until you press Import/);
    expect(dialog).toHaveTextContent('Nothing is synced from Meta.');
    expect(within(dialog).getByRole('button', { name: /^Import new leads/ })).toBeDisabled();
  });

  it('checks the file first (a dry run, as multipart) and shows counts that add up to the rows', async () => {
    const f = mockFetch(base({ [DRY]: () => ({ body: result() }) }));
    const { dialog } = await openSheet();
    await pick(dialog);
    const table = await within(dialog).findByRole('region', {
      name: 'The rows of the file, by what happens to each',
    });
    const row = (label: string) =>
      within(within(table).getByRole('rowheader', { name: label }).closest('tr')!).getByRole(
        'cell',
      );
    expect(row('New leads to add')).toHaveTextContent('4');
    expect(row('Already imported before')).toHaveTextContent('1');
    expect(row('Already an open inquiry')).toHaveTextContent('1');
    expect(row('Already a member')).toHaveTextContent('1');
    expect(row('Skipped (removed earlier)')).toHaveTextContent('1');
    expect(row('Rows with problems')).toHaveTextContent('2');
    expect(row('Rows in the file')).toHaveTextContent('10'); // 4 + 4 + 2
    // The sheet never says why a row was skipped, or that anyone was erased.
    expect(dialog).not.toHaveTextContent(/erase/i);
    // Announced.
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'File checked. 4 new leads can be added. 6 rows will be skipped.',
    );
    const init = calls(f, 'POST', '/api/admin/inquiries/import?dryRun=true')[0]![1];
    expect((init!.body as FormData).get('file')).toBeInstanceOf(File);
    expect((init!.headers as Record<string, string>)['X-CSRF-Token']).toBe('x');
    expect(calls(f, 'POST', '/api/admin/inquiries/import')).toHaveLength(0);
  });

  it('lists problem rows by number and reason only', async () => {
    mockFetch(base({ [DRY]: () => ({ body: result() }) }));
    const { dialog } = await openSheet();
    await pick(dialog);
    const list = await within(dialog).findByRole('list');
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Row 4: not a valid Indian mobile number', 'Row 9: no name']);
    expect(dialog).not.toHaveTextContent('Test Lead One');
    expect(dialog).not.toHaveTextContent('9000100011');
  });

  it('imports on Import, then closes, says what was added and shows the Due list', async () => {
    const f = mockFetch(
      base({
        [DRY]: () => ({ body: result() }),
        [REAL]: () => ({
          body: result({
            dryRun: false,
            invalid: [],
            total: 8,
            duplicates: { externalLeadId: 1, openInquiry: 1, member: 1, suppressed: 1 },
          }),
        }),
      }),
    );
    renderInquiries('/admin/inquiries?view=open');
    await userEvent.click(await screen.findByRole('button', { name: 'Import Meta leads' }));
    const dialog = await screen.findByRole('dialog', { name: 'Import Meta leads' });
    await pick(dialog);
    const go = await within(dialog).findByRole('button', { name: 'Import new leads (4)' });
    await waitFor(() => expect(go).toBeEnabled());
    await userEvent.click(go);
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent(/^\/admin\/inquiries$/),
    );
    expect(await screen.findByText('4 leads added. They are in Due today.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('4 leads added');
    expect(calls(f, 'POST', '/api/admin/inquiries/import')).toHaveLength(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reports rows that could not be saved without hiding the leads that were', async () => {
    mockFetch(
      base({
        [DRY]: () => ({ body: result() }),
        [REAL]: () => ({
          body: result({ dryRun: false, invalid: [{ row: 5, reason: 'save_failed' }] }),
        }),
      }),
    );
    const { dialog } = await openSheet();
    await pick(dialog);
    const go = await within(dialog).findByRole('button', { name: 'Import new leads (4)' });
    await userEvent.click(go);
    expect(
      await screen.findByText('4 leads added. 6 rows were not added. They are in Due today.'),
    ).toBeInTheDocument();
  });

  it('stays open and says so when nothing was added', async () => {
    mockFetch(
      base({
        [DRY]: () => ({ body: result() }),
        [REAL]: () => ({
          body: result({
            dryRun: false,
            created: 0,
            invalid: [{ row: 2, reason: 'save_failed' }],
            total: 7,
          }),
        }),
      }),
    );
    const { dialog } = await openSheet();
    await pick(dialog);
    await userEvent.click(
      await within(dialog).findByRole('button', { name: 'Import new leads (4)' }),
    );
    expect(await within(dialog).findByText('What the import did')).toBeInTheDocument();
    expect(within(dialog).getByRole('status')).toHaveTextContent('No leads were added.');
    expect(within(dialog).getByRole('listitem')).toHaveTextContent('Row 2: could not be saved');
  });

  it('names a missing column and does not offer Import', async () => {
    mockFetch(
      base({
        [DRY]: () => ({
          body: result({ total: 0, created: 0, invalid: [], missingColumns: ['phone'] }),
        }),
      }),
    );
    const { dialog } = await openSheet();
    await pick(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The file has no phone number column. Export the leads from Meta again.',
    );
    expect(within(dialog).getByRole('button', { name: /^Import new leads/ })).toBeDisabled();
  });

  it('says there is nothing to add when every row is a duplicate', async () => {
    mockFetch(
      base({
        [DRY]: () => ({
          body: result({
            created: 0,
            total: 3,
            invalid: [],
            duplicates: { externalLeadId: 3, openInquiry: 0, member: 0, suppressed: 0 },
          }),
        }),
      }),
    );
    const { dialog } = await openSheet();
    await pick(dialog);
    await waitFor(() =>
      expect(within(dialog).getByRole('status')).toHaveTextContent('There is nothing new to add.'),
    );
    expect(within(dialog).getByRole('button', { name: /^Import new leads/ })).toBeDisabled();
  });

  it.each([
    [400, { code: 'csv_too_large', limit: 'rows', max: 500 }, /more than 500 leads/],
    [400, { code: 'csv_too_large', limit: 'bytes', max: 1048576 }, /larger than 1 MB/],
    [400, { code: 'csv_malformed' }, /could not be read as a CSV/],
    [415, { code: 'not_csv' }, /not a CSV file/],
    [429, { code: 'rate_limited' }, /Too many imports this hour/],
    [403, { code: 'forbidden' }, /can't import leads/],
  ])('shows the reason for a %i in words', async (status, error, text) => {
    mockFetch(base({ [DRY]: () => ({ status, body: { error: { message: 'x', ...error } } }) }));
    const { dialog } = await openSheet();
    await pick(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
    expect(within(dialog).getByRole('button', { name: /^Import new leads/ })).toBeDisabled();
  });

  it('does not upload a file over 1 MB', async () => {
    const f = mockFetch(base());
    const { dialog } = await openSheet();
    const big = new File([new Uint8Array(1024 * 1024 + 1)], 'big.csv', { type: 'text/csv' });
    await pick(dialog, big);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('larger than 1 MB');
    expect(calls(f, 'POST', '/api/admin/inquiries/import?dryRun=true')).toHaveLength(0);
  });

  it('starts clean each time it opens, and Close returns focus to the button that opened it', async () => {
    mockFetch(base({ [DRY]: () => ({ body: result() }) }));
    const { dialog, opener } = await openSheet();
    await pick(dialog);
    await within(dialog).findByRole('table');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(opener).toHaveFocus());
    await userEvent.click(opener);
    const again = await screen.findByRole('dialog', { name: 'Import Meta leads' });
    expect(within(again).queryByRole('table')).not.toBeInTheDocument();
  });
});
