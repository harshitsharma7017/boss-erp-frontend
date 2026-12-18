import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, formatDate, todayIst } from '../../lib/dates';
import { resetPreviewStores } from '../../preview/store';
import { expectNoOutreach, renderPreview } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import AbsencesPage from './AbsencesPage';
import { demoAbsences } from './demoData';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const card = (name: string) => within(screen.getByRole('heading', { name }).closest('li')!);

describe('Absences page', () => {
  it('shows the sample tag, the rule and the three away members with relative dates', async () => {
    await renderPreview(<AbsencesPage />, { role: 'admin' });
    const today = todayIst();
    expect(screen.getByRole('heading', { level: 1, name: 'Absences' })).toBeInTheDocument();
    expect(screen.getByText('Sample data')).toBeInTheDocument();
    expect(screen.getByText(/has not checked in for 3 days in a row/)).toBeInTheDocument();
    const kabir = card('Kabir');
    expect(
      kabir.getByText(`Last visit ${formatDate(addDays(today, -4), 'en')}`),
    ).toBeInTheDocument();
    expect(kabir.getByText('4 days away')).toBeInTheDocument();
    expect(kabir.getByText('Trainer: Rahul')).toBeInTheDocument();
    expect(
      kabir.getByText(
        `Alert: sent ${formatDate(addDays(today, -1), 'en')} 10:00, to Kabir and Rahul`,
      ),
    ).toBeInTheDocument();
    expect(card('Ishaan').getByText('Alert: sent today 10:00')).toBeInTheDocument();
    expect(card('Diya').getByText(/^No visit since joining on /)).toBeInTheDocument();
    expect(card('Diya').getByText('9 days away')).toBeInTheDocument();
  });

  it('shows who is back this week on the second tab', async () => {
    const user = userEvent.setup();
    await renderPreview(<AbsencesPage />, { role: 'owner' });
    await user.click(screen.getByRole('tab', { name: 'Back this week' }));
    const aarav = card('Aarav');
    expect(
      aarav.getByText(`Back on ${formatDate(addDays(todayIst(), -2), 'en')} after 3 days`),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kabir' })).not.toBeInTheDocument();
  });

  it('marks a member contacted in words and takes it back, locally', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<AbsencesPage />, { role: 'admin' });
    const kabir = card('Kabir');
    await user.click(kabir.getByRole('button', { name: 'Mark contacted' }));
    expect(kabir.getByText('Contacted')).toBeInTheDocument();
    expect(kabir.getByRole('button', { name: 'Undo contacted' })).toBeInTheDocument();
    expect(card('Ishaan').queryByText('Contacted')).not.toBeInTheDocument();
    await user.click(kabir.getByRole('button', { name: 'Undo contacted' }));
    expect(kabir.queryByText('Contacted')).not.toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('opens the Not sent sheet for Remind on WhatsApp and changes nothing', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<AbsencesPage />, { role: 'admin' });
    await user.click(card('Kabir').getByRole('button', { name: 'Remind on WhatsApp' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Not sent' }));
    expect(dialog.getByText(/send Kabir a WhatsApp reminder/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Contacted')).not.toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('links the footnote to the real Renewals page and has no phone values', async () => {
    await renderPreview(<AbsencesPage />, { role: 'owner' });
    expect(screen.getByRole('link', { name: 'See Renewals' })).toHaveAttribute(
      'href',
      '/admin/renewals',
    );
    expect(JSON.stringify(demoAbsences())).not.toMatch(/\d{5}|\+91|@/);
  });
});

describe('Absences route', () => {
  it.each(['owner', 'admin'] as const)('opens for the %s', async (role) => {
    mockFetch(asRole(role));
    renderApp('/admin/absences');
    expect(await screen.findByRole('heading', { level: 1, name: 'Absences' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Absences' }).length).toBeGreaterThan(0);
  });

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/absences');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
  });
});
