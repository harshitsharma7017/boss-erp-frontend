/* eslint-disable react-refresh/only-export-components -- test helpers, never hot-reloaded */
// Test helpers for the inquiry screens: fixtures, and a render that mounts the pages under their
// real paths inside the auth and query providers (the shell is not needed).
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import type { Inquiry, InquiryListItem } from '@contract';
import '../../i18n';
import { AuthProvider } from '../../lib/auth';
import { InquiriesPage } from './InquiriesPage';
import { InquiryDetailPage } from './InquiryDetailPage';

export const listItem = (over: Partial<InquiryListItem> = {}): InquiryListItem => ({
  id: 'i1',
  name: 'Ananya Rao',
  phone: '+919000100001',
  email: null,
  source: 'walk_in',
  origin: 'staff',
  campaign: null,
  goal: 'fat_loss',
  preferredTime: 'evening',
  status: 'new',
  followUpOn: '2026-12-16',
  due: 'today',
  createdAt: '2026-12-15T10:00:00.000Z',
  closedAt: null,
  ...over,
});

export const inquiry = (over: Partial<Inquiry> = {}): Inquiry => ({
  ...listItem(),
  gender: null,
  dateOfBirth: null,
  notes: 'Wants evening batch',
  lostReason: null,
  lostNote: null,
  createdBy: { id: 'o1', firstName: 'Owner', role: 'owner' },
  followUps: [],
  member: null,
  match: null,
  consent: null,
  updatedAt: '2026-12-15T10:00:00.000Z',
  ...over,
});

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

export function renderInquiries(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <Where />
          <Routes>
            <Route path="/admin/inquiries" element={<InquiriesPage />} />
            <Route path="/admin/inquiries/:id" element={<InquiryDetailPage />} />
            <Route path="/admin/users" element={<p>Staff Directory page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}
