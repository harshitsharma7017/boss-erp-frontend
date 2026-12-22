import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../../i18n';
import { addDays, todayIst } from '../../../lib/dates';
import { loadPreviewStrings } from '../../../preview/i18n/load';
import { calls, expectNoOutsideLinks, renderPreview } from '../../../preview/testing';
import { progressApi } from '../../../test/progressApi';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import ProgressPage from './ProgressPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const card = (name: string) => within(screen.getByRole('region', { name }));
const open = async (fake = progressApi()) => {
  const r = await renderPreview(<ProgressPage />, { role: 'member', api: fake.api });
  await screen.findAllByRole('region');
  return { ...r, fake };
};
const sent = (fetchMock: { mock: { calls: unknown[][] } }, method: string) =>
  fetchMock.mock.calls
    .map(([, init]) => init as RequestInit | undefined)
    .filter((init) => init?.method === method && init.body)
    .map((init) => JSON.parse(String(init!.body)) as Record<string, unknown>);

describe('Member progress', () => {
  it('shows the weight from the API with its change, chart and table, and no preview notice', async () => {
    const { fetchMock } = await open();
    expect(screen.getByRole('heading', { level: 1, name: 'My progress' })).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(calls(fetchMock)).toEqual(['GET /members/me/progress']);
    const weight = card('Weight');
    expect(weight.getByText(/^Latest: 79\.1 kg on /)).toBeInTheDocument();
    expect(weight.getByText('Down 3.3 kg since your first weight')).toBeInTheDocument();
    expect(
      weight.getByRole('img', { name: /^Weight in kilograms: 82\.4 kg on .+, 79\.1 kg on / }),
    ).toBeInTheDocument();
    const table = weight.getByRole('table', { hidden: true });
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(13);
    expect(weight.getAllByRole('listitem')).toHaveLength(5);
    expect(weight.getByText(/Body fat 22\.1% · Waist 88\.5 cm/)).toBeInTheDocument();
    // A desk entry says so and has no Delete.
    expect(weight.getByText(/Recorded by staff/)).toBeInTheDocument();
    expect(weight.getAllByRole('button', { name: /^Delete the measurement of/ })).toHaveLength(4);
  });

  it('shows attendance and diet as sentences', async () => {
    await open();
    expect(
      screen.getByText('16 visits in the last 30 days (12 the 30 before)'),
    ).toBeInTheDocument();
    expect(screen.getByText('Streak: 18 days')).toBeInTheDocument();
    expect(screen.getByText('Logged 5 of 7 days')).toBeInTheDocument();
    expect(screen.getByText('On goal 3 of 7')).toBeInTheDocument();
    expect(screen.getByText('Protein goal met 8 of 30 days')).toBeInTheDocument();
  });

  it('shows 7 of 10 badges, each with the server rule in words, earned or locked', async () => {
    await open();
    const badges = card('Badges');
    expect(badges.getByText('7 of 10')).toBeInTheDocument();
    expect(badges.getAllByRole('listitem')).toHaveLength(10);
    expect(badges.getAllByText(/^Earned /)).toHaveLength(7);
    expect(badges.getAllByText('Locked')).toHaveLength(3);
    expect(badges.getByText('Check in before 7 am, 10 times.')).toBeInTheDocument();
    expect(badges.getByText('Meet your protein goal on 7 days in a month.')).toBeInTheDocument();
    expect(badges.getByText('2 kg down')).toBeInTheDocument();
  });

  it('adds a measurement within the contract bounds and shows what the server returns', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await open();
    await user.click(screen.getByRole('button', { name: 'Add measurement' }));
    const sheet = within(screen.getByRole('dialog', { name: 'Add measurement' }));
    await user.type(sheet.getByLabelText('Weight (kg)'), '10');
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Enter a weight from 20 to 300 kg.');
    await user.clear(sheet.getByLabelText('Weight (kg)'));
    await user.type(sheet.getByLabelText('Weight (kg)'), '78.6');
    await user.type(sheet.getByLabelText('Body fat % (optional)'), '99');
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Body fat must be between 3 and 70.');
    await user.clear(sheet.getByLabelText('Body fat % (optional)'));
    await user.type(sheet.getByLabelText('Waist in cm (optional)'), '35');
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(sheet.getByRole('alert')).toHaveTextContent('Waist must be between 40 and 200 cm.');
    await user.clear(sheet.getByLabelText('Waist in cm (optional)'));
    await user.click(sheet.getByRole('button', { name: 'Save measurement' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Added');
    expect(await card('Weight').findByText(/^Latest: 78\.6 kg on /)).toBeInTheDocument();
    expect(sent(fetchMock, 'POST')).toEqual([
      { date: todayIst(), weightKg: 78.6, bodyFatPct: null, waistCm: null },
    ]);
  });

  it('refuses a date older than 30 days', async () => {
    const user = userEvent.setup();
    await open();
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
    const { fetchMock } = await open();
    await user.click(
      card('Weight').getAllByRole('button', { name: /^Delete the measurement of/ })[0]!,
    );
    expect(await screen.findByRole('status')).toHaveTextContent('Removed');
    expect(await card('Weight').findByText(/^Latest: 79\.5 kg on /)).toBeInTheDocument();
    expect(calls(fetchMock)).toContain('DELETE /members/me/measurements/m-12');
  });

  it('asks for the agreement, records it, then gets today’s suggestions; the disclaimer stays', async () => {
    const user = userEvent.setup();
    const { fetchMock, fake } = await open();
    const disclaimer =
      'AI suggestions, not medical advice. Check with your trainer or doctor before big changes.';
    expect(screen.getByText(disclaimer)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: "Get today's suggestions" }));
    const sheet = within(screen.getByRole('dialog', { name: 'Before the suggestions' }));
    expect(sheet.getByText('Agreement text: progress-ai-v1')).toBeInTheDocument();
    await user.click(sheet.getByRole('button', { name: 'Cancel' }));
    expect(calls(fetchMock).some((c) => c.startsWith('POST'))).toBe(false);

    await user.click(screen.getByRole('button', { name: "Get today's suggestions" }));
    await user.click(screen.getByRole('button', { name: 'Agree' }));
    expect(
      await screen.findByText(
        'You came in 16 times in the last 30 days, 4 more than the month before.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Next step: Log meals on 6 of the next 7 days.')).toBeInTheDocument();
    expect(screen.getByText(disclaimer)).toBeInTheDocument();
    expect(sent(fetchMock, 'POST')).toEqual([{ version: 'progress-ai-v1' }, { lang: 'en' }]);
    expect(fake.state.aiCalls).toBe(1);

    // Hidden and shown again: no new agreement is asked for.
    await user.click(screen.getByRole('button', { name: 'Hide' }));
    await user.click(screen.getByRole('button', { name: "Get today's suggestions" }));
    expect(
      screen.queryByRole('dialog', { name: 'Before the suggestions' }),
    ).not.toBeInTheDocument();
    expect(await screen.findByText(/You came in 16 times/)).toBeInTheDocument();
    expectNoOutsideLinks();
  });

  it('with the agreement given it asks for no new one, and stops the suggestions on request', async () => {
    const user = userEvent.setup();
    const fake = progressApi();
    fake.state.insights = { ...fake.state.insights, consented: true };
    await open(fake);
    await user.click(screen.getByRole('button', { name: "Get today's suggestions" }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText(/You came in 16 times/)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Stop AI suggestions' }));
    expect(
      await screen.findByText('AI suggestions stopped. Your saved suggestions were deleted.'),
    ).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/You came in 16 times/)).not.toBeInTheDocument());
    expect(fake.state.insights.consented).toBe(false);
  });

  it.each([
    [{ available: false }, 'AI suggestions are switched off for now.'],
    [{ eligibility: 'under_18' }, 'AI suggestions are for members aged 18 and over.'],
    [
      { eligibility: 'age_unknown' },
      'Ask the front desk to add your date of birth to use AI suggestions.',
    ],
  ] as const)('says why there are no suggestions (%o), with no button', async (insights, text) => {
    const fake = progressApi();
    fake.state.insights = { ...fake.state.insights, ...insights };
    await open(fake);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: "Get today's suggestions" }),
    ).not.toBeInTheDocument();
  });

  it("shows today's stored set at once, with no model call", async () => {
    const fake = progressApi();
    fake.state.insights = {
      ...fake.state.insights,
      consented: true,
      today: {
        date: todayIst(),
        lang: 'en',
        items: [{ area: 'general', text: 'Stored text' }],
        nextStep: 'Keep going.',
      },
    };
    const { fetchMock } = await open(fake);
    expect(screen.getByText('Stored text')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide' })).toBeInTheDocument();
    expect(calls(fetchMock)).toEqual(['GET /members/me/progress']);
  });

  it('says so when the AI cannot answer', async () => {
    const user = userEvent.setup();
    const fake = progressApi();
    fake.state.insights = { ...fake.state.insights, consented: true };
    fake.state.aiStatus = 503;
    await open(fake);
    await user.click(screen.getByRole('button', { name: "Get today's suggestions" }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The suggestions could not be made just now. Try again later.',
    );
  });

  it('asks for the suggestions in Hindi when the app is in Hindi', async () => {
    const user = userEvent.setup();
    await i18n.changeLanguage('hi');
    try {
      await loadPreviewStrings();
      const fake = progressApi();
      fake.state.insights = { ...fake.state.insights, consented: true };
      const { fetchMock } = await open(fake);
      await user.click(screen.getByRole('button', { name: 'आज के सुझाव देखें' }));
      expect(
        await screen.findByText('पिछले 30 दिनों में आप 16 बार आए, पिछले महीने से 4 बार ज़्यादा।'),
      ).toBeInTheDocument();
      expect(sent(fetchMock, 'POST')).toEqual([{ lang: 'hi' }]);
    } finally {
      await i18n.changeLanguage('en');
    }
  });

  it('says so when the progress cannot be loaded', async () => {
    await renderPreview(<ProgressPage />, { role: 'member', api: () => ({ status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
  });
});

describe('Progress route', () => {
  it('opens for a member, listed after Diet, also with the preview flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch(asRole('member'));
    renderApp('/member/progress');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My progress' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'My progress' }).length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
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
