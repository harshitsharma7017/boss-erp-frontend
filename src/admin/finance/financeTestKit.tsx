/* eslint-disable react-refresh/only-export-components -- test helpers, never hot-reloaded */
// Test helpers for the finance screens: fixtures, and a render that mounts pages under their real
// paths inside the auth and query providers (the shell is not needed).
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import type {
  Catalog,
  ExpenseRow,
  MemberRow,
  MembershipSummary,
  PaymentRow,
  RenewalRow,
  TrainerLoad,
} from '@contract';
import '../../i18n';
import { AuthProvider } from '../../lib/auth';
import { mockFetch } from '../../test/render';
import { CatalogPage } from './CatalogPage';
import { ExpensesPage } from './ExpensesPage';
import { MemberDetailPage } from './MemberDetailPage';
import { MembersPage } from './MembersPage';
import { PaymentsPage } from './PaymentsPage';
import { RenewalsPage } from './RenewalsPage';
import { ReceiptPage } from './ReceiptPage';
import { ReportsPage } from '../reports/ReportsPage';
import { TrainerClientsPage } from './TrainerClientsPage';
import { TrainerLoadPage } from './TrainerLoadPage';

type Handler = Parameters<typeof mockFetch>[0][string];
export type Handlers = Record<string, Handler>;

export const ME = {
  owner: { id: 'o1', firstName: 'Boss', role: 'owner' as const },
  admin: { id: 'a1', firstName: 'Priya', role: 'admin' as const },
};
export const rahul = { id: 't1', firstName: 'Rahul', role: 'trainer' as const };
export const neha = { id: 't2', firstName: 'Neha', role: 'trainer' as const };

/** Gym (default plan 1 month, floor batch) and Pilates (3 months, 7 AM, Neha). Fees are in paise. */
export const catalog = (over: Partial<Catalog> = {}): Catalog => ({
  modes: [
    {
      id: 'm-gym',
      name: 'Gym',
      active: true,
      defaultPlanId: 'p-gym1',
      defaultBatchId: 'b-gym-am',
      preset: { planId: 'p-gym1', batchId: 'b-gym-am', trainerId: 't1', feePaise: 150000 },
    },
    {
      id: 'm-pil',
      name: 'Pilates',
      active: true,
      defaultPlanId: 'p-pil3',
      defaultBatchId: 'b-pil-am',
      preset: { planId: 'p-pil3', batchId: 'b-pil-am', trainerId: 't2', feePaise: 800000 },
    },
  ],
  plans: [
    {
      id: 'p-gym1',
      modeId: 'm-gym',
      name: '1 month',
      durationMonths: 1,
      feePaise: 150000,
      active: true,
    },
    {
      id: 'p-gym12',
      modeId: 'm-gym',
      name: '12 months',
      durationMonths: 12,
      feePaise: 1200000,
      active: true,
    },
    {
      id: 'p-pil3',
      modeId: 'm-pil',
      name: '3 months',
      durationMonths: 3,
      feePaise: 800000,
      active: true,
    },
    {
      id: 'p-old',
      modeId: 'm-gym',
      name: 'Old plan',
      durationMonths: 6,
      feePaise: 700000,
      active: false,
    },
  ],
  batches: [
    {
      id: 'b-gym-am',
      modeId: 'm-gym',
      name: 'Morning floor',
      days: [1, 2, 3, 4, 5, 6],
      startTime: '06:00',
      endTime: '10:00',
      trainer: rahul,
      capacity: 40,
      enrolled: 10,
      active: true,
    },
    {
      id: 'b-pil-am',
      modeId: 'm-pil',
      name: 'Pilates 7 AM',
      days: [1, 3, 5],
      startTime: '07:00',
      endTime: '08:00',
      trainer: neha,
      capacity: 12,
      enrolled: 3,
      active: true,
    },
  ],
  offers: [
    {
      id: 'o-ny',
      name: 'New Year',
      kind: 'percent',
      value: 10,
      validFrom: '2000-01-01',
      validTo: '2099-01-31',
      planIds: [],
      active: true,
    },
    {
      id: 'o-flat',
      name: 'Flat 500',
      kind: 'flat',
      value: 50000,
      validFrom: '2000-01-01',
      validTo: '2099-12-31',
      planIds: ['p-gym12'],
      active: true,
    },
  ],
  ...over,
});

export const membership = (over: Partial<MembershipSummary> = {}): MembershipSummary => ({
  id: 'ms1',
  member: { id: 'u1', firstName: 'Aarav' },
  kind: 'new',
  source: 'sale',
  plan: { id: 'p-gym1', name: '1 month', modeId: 'm-gym', modeName: 'Gym', durationMonths: 1 },
  startDate: '2026-12-10',
  endDate: '2027-01-09',
  state: 'active',
  renewal: null,
  daysLeft: 23,
  batch: { id: 'b-gym-am', label: 'Morning floor 06:00-10:00' },
  trainer: rahul,
  offer: null,
  feePaise: 150000,
  discountPaise: 0,
  pricePaise: 150000,
  priorPaidPaise: 0,
  paidPaise: 100000,
  balancePaise: 50000,
  note: '',
  previousMembershipId: null,
  renewedById: null,
  soldOn: '2026-12-10',
  voided: false,
  voidReason: null,
  ...over,
});

export const memberRow = (over: Partial<MemberRow> = {}): MemberRow => ({
  member: { id: 'u1', firstName: 'Aarav' },
  current: membership(),
  balancePaise: 50000,
  suggestedStart: '2027-01-10',
  ...over,
});

/** A renewals row: Aarav, due in 3 days, with a mobile, no reminder and no contact yet. */
export const renewalRow = (over: Partial<RenewalRow> = {}): RenewalRow => ({
  membership: membership({ renewal: 'due', daysLeft: 3, balancePaise: 0, paidPaise: 150000 }),
  member: { id: 'u1', firstName: 'Aarav', phone: '+919000000011', status: 'active' },
  lastReminder: null,
  lastContact: null,
  ...over,
});

export const payment = (over: Partial<PaymentRow> = {}): PaymentRow => ({
  id: 'pay1',
  receiptNo: 'BOSS/2026-27/000001',
  membershipId: 'ms1',
  member: { id: 'u1', firstName: 'Aarav' },
  amountPaise: 100000,
  method: 'upi',
  reference: '123456789012',
  receivedOn: '2026-12-10',
  recordedBy: ME.admin,
  voided: false,
  voidReason: null,
  createdAt: '2026-12-10T05:00:00.000Z',
  ...over,
});

export const expense = (over: Partial<ExpenseRow> = {}): ExpenseRow => ({
  id: 'ex1',
  date: '2026-12-01',
  category: 'rent',
  amountPaise: 6000000,
  note: '',
  channel: null,
  campaign: null,
  recordedBy: ME.owner,
  voided: false,
  voidReason: null,
  createdAt: '2026-12-01T05:00:00.000Z',
  ...over,
});

export const trainerLoad = (over: Partial<TrainerLoad> = {}): TrainerLoad => ({
  limit: 25,
  trainers: [
    { trainer: rahul, clients: 27, over: true },
    { trainer: neha, clients: 3, over: false },
  ],
  anyOver: true,
  ...over,
});

export const authAs = (role: 'owner' | 'admin' | 'trainer' | 'member'): Handlers => ({
  'GET /api/auth/me': () => ({
    body: {
      user: {
        id: role === 'owner' ? 'o1' : 'a1',
        firstName: role === 'owner' ? 'Boss' : 'Priya',
        email: `${role}@boss.local`,
        phone: '+919000000004',
        avatarUrl: null,
        role,
      },
      mustChangePassword: false,
    },
  }),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
});

export function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

/** Mounts the finance routes that exist so far. */
export function renderFinance(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Where />
          <Routes>
            <Route path="/admin/catalog" element={<CatalogPage />} />
            <Route path="/admin/members" element={<MembersPage />} />
            <Route path="/admin/members/:id" element={<MemberDetailPage />} />
            <Route path="/admin/renewals" element={<RenewalsPage />} />
            <Route path="/admin/expenses" element={<ExpensesPage />} />
            <Route path="/admin/reports" element={<ReportsPage />} />
            <Route path="/admin/payments" element={<PaymentsPage />} />
            <Route path="/admin/payments/:id/receipt" element={<ReceiptPage />} />
            <Route path="/admin/trainers" element={<TrainerLoadPage />} />
            <Route path="/admin/trainers/:id" element={<TrainerClientsPage />} />
            <Route path="/admin/users" element={<p>Staff Directory page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

/** The parsed JSON bodies sent with `method` to `path`. */
export const sent = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === method)
    .map(([, i]) => (i?.body ? JSON.parse(String(i.body)) : null));
