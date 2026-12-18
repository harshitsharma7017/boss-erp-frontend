import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../../i18n';
import { addDays, todayIst } from '../../../lib/dates';
import { loadPreviewStrings } from '../../../preview/i18n/load';
import { resetPreviewStores } from '../../../preview/store';
import { expectNoOutreach, renderPreview } from '../../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { demoInsights, demoMeasurements, demoProgress } from './demoData';
import ProgressPage from './ProgressPage';

afterEach(() => {
  resetPreviewStores();
  vi.unstubAllGlobals();
});

const card = (name: string) => within(screen.getByRole('region', { name }));

describe('Member progress', () => {
  it('shows the preview notice and the weight with its change, chart and table', async () => {
    await renderPreview(<ProgressPage />, { role: 'member' });
    expect(screen.getByRole('heading', { level: 1, name: 'My progress' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent(
      'Preview: the figures on this page are examples',
    );
    const weight = card('Weight');
    expect(weight.getByText(/^Latest: 79\.1 kg on /)).toBeInTheDocument();
    expect(weight.getByText('Down 3.3 kg since your first weight')).toBeInTheDocument();
    expect(
      weight.getByRole('img', { name: /^Weight in kilograms: 82\.4 kg on .+, 79\.1 kg on / }),
    ).toBeInTheDocument();
    // The same twelve figures are in a table for screen readers.
    const table = weight.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(13);
    expect(weight.getByText('Recent measurements')).toBeInTheDocument();
    expect(weight.getAllByRole('listitem')).toHaveLength(5);
    expect(weight.getByText(/Body fat 22\.1% · Waist 88\.5 cm/)).toBeInTheDocument();
  });

  it('shows attendance and diet as sentences', async () => {
    await renderPreview(<ProgressPage />, { role: 'member' });
    expect(
      screen.getByText('16 visits in the last 30 days (12 the 30 before)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Streak: 18 days')).toBeInTheDocument();
    expect(screen.getByText('Logged 5 of 7 days')).toBeInTheDocument();
    expect(screen.getByText('On goal 3 of 7')).toBeInTheDocument();
    expect(screen.getByText('Protein goal met 8 of 30 days')).toBeInTheDocument();
  });

  it('shows 7 of 10 badges, each with its rule, earned or locked in words', async () => {
    await renderPreview(<ProgressPage />, { role: 'member' });
    const badges = card('Badges');
    expect(badges.getByText('7 of 10')).toBeInTheDocument();
    expect(badges.getAllByRole('listitem')).toHaveLength(10);
    expect(badges.getAllByText(/^Earned /)).toHaveLength(7);
    expect(badges.getAllByText('Locked')).toHaveLength(3);
    expect(badges.getByText('Keep a 21-day check-in streak.')).toBeInTheDocument();
    expect(badges.getByText('2 kg down')).toBeInTheDocument();
  });

  it('adds a measurement after checking it; the summary figure and badges stay as stored', async () => {
    const user = userEvent.setup();
    await renderPreview(<ProgressPage />, { role: 'member' });
    await user.click(screen.getByRole('button', { name: 'Add measurement' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Add measurement' }));
    expect(sheet.getByText('Weigh at the same time of day.')).toBeInTheDocument();
    await user.type(sheet.getByLabelText('Weight (kg)'), '10');
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Enter a weight from 20 to 300 kg.');
    await user.clear(sheet.getByLabelText('Weight (kg)'));
    await user.type(sheet.getByLabelText('Weight (kg)'), '78.6');
    await user.type(sheet.getByLabelText('Body fat % (optional)'), '99');
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Body fat must be between 3 and 60.');
    await user.clear(sheet.getByLabelText('Body fat % (optional)'));
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(screen.getByRole('status')).toHaveTextContent('Added to this preview (not saved)');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Summary figures and badges update when this is live.',
    );
    const weight = card('Weight');
    expect(weight.getByText(/^Latest: 78\.6 kg on /)).toBeInTheDocument();
    expect(weight.getByText('Down 3.3 kg since your first weight')).toBeInTheDocument();
    expect(card('Badges').getByText('7 of 10')).toBeInTheDocument();
  });

  it('refuses a date older than 30 days', async () => {
    const user = userEvent.setup();
    await renderPreview(<ProgressPage />, { role: 'member' });
    await user.click(screen.getByRole('button', { name: 'Add measurement' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Add measurement' }));
    const date = sheet.getByLabelText('Date');
    await user.clear(date);
    await user.type(date, addDays(todayIst(), -45));
    await user.type(sheet.getByLabelText('Weight (kg)'), '80');
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Pick a date in the last 30 days.');
  });

  it('deletes one of the member own measurements', async () => {
    const user = userEvent.setup();
    await renderPreview(<ProgressPage />, { role: 'member' });
    const weight = card('Weight');
    await user.click(weight.getAllByRole('button', { name: /^Delete the measurement of/ })[0]!);
    expect(screen.getByRole('status')).toHaveTextContent('Removed from this preview (not saved)');
    expect(weight.getByText(/^Latest: 79\.5 kg on /)).toBeInTheDocument();
  });

  it('asks for the agreement before showing sample insights, and shows the disclaimer all along', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await renderPreview(<ProgressPage />, { role: 'member' });
    const disclaimer =
      'AI suggestions, not medical advice. Check with your trainer or doctor before big changes.';
    expect(screen.getByText(disclaimer)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show sample insights' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Before the suggestions' }));
    expect(sheet.getByText('Agreement text: progress-ai-v1')).toBeInTheDocument();
    expect(sheet.getByText('Your agreement is not recorded in this preview.')).toBeInTheDocument();
    await user.click(sheet.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText(/You came in 16 times/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Show sample insights' }));
    await user.click(screen.getByRole('button', { name: 'Agree' }));
    expect(
      screen.getByText('You came in 16 times in the last 30 days, 4 more than the month before.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Next step: Log meals on 6 of the next 7 days.')).toBeInTheDocument();
    expect(screen.getByText(disclaimer)).toBeInTheDocument();

    // Hidden and shown again: the agreement is remembered for this visit.
    await user.click(screen.getByRole('button', { name: 'Hide' }));
    await user.click(screen.getByRole('button', { name: 'Show sample insights' }));
    expect(
      screen.queryByRole('dialog', { name: 'Before the suggestions' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/You came in 16 times/)).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('shows the sample insights in Hindi when the app is in Hindi', async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage('hi');
    try {
      await loadPreviewStrings();
      await renderPreview(<ProgressPage />, { role: 'member' });
      await user.click(screen.getByRole('button', { name: 'सैंपल सुझाव दिखाएँ' }));
      await user.click(screen.getByRole('button', { name: 'सहमत हूँ' }));
      expect(screen.getByText(demoInsights('hi').items[0]!.text)).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage('en');
    }
  });
});

describe('Progress route', () => {
  it('opens for a member, with Progress in the Coming soon section', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/progress');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My progress' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Progress' }).length).toBeGreaterThan(0);
  });

  it.each([
    ['owner', '/admin/overview'],
    ['trainer', '/trainer/overview'],
  ] as const)('sends a %s to %s', async (role, to) => {
    mockFetch(asRole(role));
    const router = renderApp('/member/progress');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(to);
  });
});

describe('demo fixture', () => {
  it('has 12 weekly-ish measurements from 82.4 to 79.1 kg and the planned badges', () => {
    const rows = demoMeasurements('2026-12-18');
    expect(rows).toHaveLength(12);
    expect([rows[0]?.weightKg, rows[11]?.weightKg]).toEqual([82.4, 79.1]);
    expect(rows[0]?.date).toBe(addDays('2026-12-18', -84));
    expect(rows[11]?.date).toBe(addDays('2026-12-18', -3));
    expect(rows.filter((r) => r.bodyFatPct !== null)).toHaveLength(4);
    expect(rows.filter((r) => r.waistCm !== null)).toHaveLength(3);
    expect(rows.some((r) => r.recordedByRole === 'staff')).toBe(true);
    const p = demoProgress('2026-12-18');
    expect(p.weightChangeKg).toBe(-3.3);
    expect(p.badges.badges.filter((b) => b.earned).map((b) => b.id)).toEqual([
      'first_visit',
      'visits_10',
      'visits_50',
      'early',
      'protein',
      'tracker_4w',
      'down_2kg',
    ]);
    expect(p.insights).toMatchObject({ eligibility: 'ok', consented: false });
  });
});
