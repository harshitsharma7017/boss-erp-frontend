import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Absences, AwayRow } from '@contract';
import { addDays, formatDate, todayIst } from '../../lib/dates';
import { calls, expectNoOutsideLinks, renderPreview, type FakeApi } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import AbsencesPage from './AbsencesPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const card = (name: string) => within(screen.getByRole('heading', { name }).closest('li')!);
const RAHUL = { id: 'u-rahul', firstName: 'Rahul', role: 'trainer' as const };

function absences(today = todayIst()): Absences {
  const away = (
    id: string,
    firstName: string,
    lastVisit: string | null,
    daysAway: number,
    alert: AwayRow['alert'],
    trainer: AwayRow['trainer'] = RAHUL,
  ): AwayRow => ({
    member: { id, firstName },
    trainer,
    lastVisit,
    since: addDays(today, -40),
    daysAway,
    alert,
    contacted: null,
  });
  return {
    today,
    away: [
      away('m-kabir', 'Kabir', addDays(today, -5), 4, {
        status: 'sent',
        at: `${addDays(today, -1)}T04:30:00.000Z`,
        toTrainer: true,
      }),
      away('m-ishaan', 'Ishaan', addDays(today, -4), 3, {
        status: 'pending',
        at: null,
        toTrainer: false,
      }),
      away('m-diya', 'Diya', null, 9, { status: 'skipped', at: null, toTrainer: false }, null),
    ],
    back: [
      {
        member: { id: 'm-aarav', firstName: 'Aarav' },
        trainer: RAHUL,
        backOn: addDays(today, -2),
        daysAway: 3,
      },
    ],
  };
}

function absencesApi(data = absences()) {
  const api: FakeApi = (method, url, body) => {
    if (method === 'GET' && url === '/admin/absences') return { body: data };
    const id = /^\/admin\/absences\/([^/]+)\/contacted$/.exec(url)?.[1];
    if (method === 'PUT' && id) {
      const row = data.away.find((a) => a.member.id === id)!;
      const next: AwayRow = {
        ...row,
        contacted: (body as { contacted: boolean }).contacted
          ? { at: new Date().toISOString(), by: { firstName: 'Priya' } }
          : null,
      };
      data.away = data.away.map((a) => (a.member.id === id ? next : a));
      return { body: { row: next } };
    }
    return undefined;
  };
  return api;
}

const open = async (role: 'owner' | 'admin' = 'admin') => {
  const r = await renderPreview(<AbsencesPage />, { role, api: absencesApi() });
  await screen.findByRole('heading', { name: 'Kabir' });
  return r;
};

describe('Absences page', () => {
  it('shows the rule and the away members from the API, with what each alert did', async () => {
    const { fetchMock } = await open();
    expect(calls(fetchMock)).toEqual(['GET /admin/absences']);
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(screen.getByText(/has not checked in for 3 days in a row/)).toBeInTheDocument();
    const kabir = card('Kabir');
    expect(
      kabir.getByText(`Last visit ${formatDate(addDays(todayIst(), -5), 'en')}`),
    ).toBeInTheDocument();
    expect(kabir.getByText('4 days away')).toBeInTheDocument();
    expect(kabir.getByText('Trainer: Rahul')).toBeInTheDocument();
    expect(
      kabir.getByText(/^Alert: sent .+ 10:00, to the member and their trainer$/),
    ).toBeInTheDocument();
    expect(
      card('Ishaan').getByText('Alert: waiting, sent between 09:00 and 21:00'),
    ).toBeInTheDocument();
    const diya = card('Diya');
    expect(diya.getByText(/^No visit since joining on /)).toBeInTheDocument();
    expect(diya.getByText('Alert: not sent')).toBeInTheDocument();
    expect(diya.getByText('No trainer')).toBeInTheDocument();
    // No WhatsApp button: messaging is not connected.
    expect(screen.queryByRole('button', { name: /WhatsApp/ })).not.toBeInTheDocument();
  });

  it('shows who is back this week on the second tab', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(screen.getByRole('tab', { name: 'Back this week' }));
    expect(
      card('Aarav').getByText(`Back on ${formatDate(addDays(todayIst(), -2), 'en')} after 3 days`),
    ).toBeInTheDocument();
  });

  it('marks a member contacted on the server, says who did it, and takes it back', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await open();
    await user.click(card('Kabir').getByRole('button', { name: 'Mark contacted' }));
    expect(await card('Kabir').findByText('Contacted by Priya')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    expect(calls(fetchMock)).toContain('PUT /admin/absences/m-kabir/contacted');
    await user.click(card('Kabir').getByRole('button', { name: 'Undo contacted' }));
    expect(
      await card('Kabir').findByRole('button', { name: 'Mark contacted' }),
    ).toBeInTheDocument();
    expect(card('Kabir').queryByText('Contacted by Priya')).not.toBeInTheDocument();
  });

  it('links the footnote to Renewals and shows no phone or email', async () => {
    await open('owner');
    expect(screen.getByRole('link', { name: 'See Renewals' })).toHaveAttribute(
      'href',
      '/admin/renewals',
    );
    expect(document.body.textContent).not.toMatch(/\d{5} ?\d{5}|\+91|@/);
    expectNoOutsideLinks();
  });

  it('says so when no one is away', async () => {
    await renderPreview(<AbsencesPage />, {
      role: 'admin',
      api: absencesApi({ today: todayIst(), away: [], back: [] }),
    });
    expect(await screen.findByText('No one is away right now.')).toBeInTheDocument();
  });

  it('says so when the absences cannot be loaded', async () => {
    await renderPreview(<AbsencesPage />, { role: 'admin', api: () => ({ status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
  });
});

describe('Absences route', () => {
  it.each(['owner', 'admin'] as const)(
    'opens for the %s from Operations, also with the preview flag off',
    async (role) => {
      vi.stubEnv('DEV', false);
      vi.stubEnv('VITE_PREVIEW_PAGES', '');
      mockFetch(asRole(role));
      renderApp('/admin/absences');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Absences' }),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('link', { name: 'Absences' }).length).toBeGreaterThan(0);
      vi.unstubAllEnvs();
    },
  );

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/absences');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
  });
});
