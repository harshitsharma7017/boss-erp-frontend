import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, formatDate, todayIst } from '../../../lib/dates';
import { calls, expectNoOutsideLinks, renderPreview } from '../../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { waterApi } from '../../../test/waterApi';
import WaterPage from './WaterPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const card = (name: string) => within(screen.getByRole('region', { name }));
const open = async (fake = waterApi()) => {
  const r = await renderPreview(<WaterPage />, { role: 'member', api: fake.api });
  await screen.findByRole('region', { name: 'Today' });
  return { ...r, fake };
};

describe('Member water', () => {
  it('shows the day total and the goal from the API, with no preview notice', async () => {
    const { fetchMock } = await open();
    expect(calls(fetchMock)).toEqual(['GET /members/me/water?days=8']);
    expect(screen.getByRole('heading', { level: 1, name: 'Water' })).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    const today = card('Today');
    expect(today.getByText('0 L / 3 L')).toBeInTheDocument();
    expect(today.getByText('3 L left')).toBeInTheDocument();
    expect(today.getAllByRole('button', { pressed: false })).toHaveLength(12);
    expect(today.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Daily goal' })).toHaveValue('3000');
    expect(screen.queryByText(/Reminders/)).not.toBeInTheDocument();
    expectNoOutsideLinks();
  });

  it('adds 250 ml and undoes it, saving the day total each time', async () => {
    const user = userEvent.setup();
    const { fake } = await open();
    const today = card('Today');
    await user.click(today.getByRole('button', { name: '+250 ml' }));
    await waitFor(() => expect(today.getByText('0.25 L / 3 L')).toBeInTheDocument());
    await user.click(today.getByRole('button', { name: '+250 ml' }));
    await waitFor(() => expect(today.getByText('0.5 L / 3 L')).toBeInTheDocument());
    await user.click(today.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(today.getByText('0.25 L / 3 L')).toBeInTheDocument());
    expect(fake.puts.map((p) => p.body)).toEqual([{ ml: 250 }, { ml: 500 }, { ml: 250 }]);
    expect(today.getByRole('progressbar', { name: 'Water today' })).toHaveAttribute(
      'aria-valuetext',
      '0.25 of 3 litres',
    );
  });

  it('says when the goal is reached and still takes more', async () => {
    await open(waterApi({ todayMl: 3250 }));
    const today = card('Today');
    expect(today.getByText('3.25 L / 3 L')).toBeInTheDocument();
    expect(today.getByText('Goal reached')).toBeInTheDocument();
    // One drop past the goal is shown as a thirteenth drop.
    expect(today.getAllByRole('button', { pressed: true })).toHaveLength(13);
    expect(today.getByRole('button', { name: '+250 ml' })).toBeEnabled();
  });

  it('changes the daily goal on the server', async () => {
    const user = userEvent.setup();
    const { fake } = await open();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Daily goal' }), '2.5 L');
    expect(await screen.findByRole('status')).toHaveTextContent('Goal saved');
    expect(fake.puts).toEqual([{ path: '/members/me/water/goal', body: { goalMl: 2500 } }]);
    await waitFor(() => expect(card('Today').getByText('0 L / 2.5 L')).toBeInTheDocument());
    expect(card('Today').getAllByRole('button', { pressed: false })).toHaveLength(10);
  });

  it('says so when a drop cannot be saved', async () => {
    const user = userEvent.setup();
    const fake = waterApi();
    await renderPreview(<WaterPage />, {
      role: 'member',
      api: (m, u, b) => (m === 'PUT' ? { status: 500 } : fake.api(m, u, b)),
    });
    await user.click(await screen.findByRole('button', { name: '+250 ml' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save.');
  });

  it('lists the seven days before today as progress bars against the goal', async () => {
    await open();
    const week = card('Last 7 days');
    const bars = week.getAllByRole('progressbar');
    expect(bars.map((b) => b.getAttribute('aria-valuenow'))).toEqual([
      '2250',
      '3000',
      '1750',
      '2500',
      '3000',
      '2000',
      '2750',
    ]);
    expect(bars.every((b) => b.getAttribute('aria-valuemax') === '3000')).toBe(true);
    expect(bars[6]).toHaveAttribute('aria-label', formatDate(addDays(todayIst(), -1), 'en'));
    expect(week.getByText('1.75 L / 3 L')).toBeInTheDocument();
  });
});

describe('Water route', () => {
  it('opens for a member from the member section, also with the preview flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch({ ...asRole('member'), ...waterApi().handlers });
    renderApp('/member/water');
    expect(await screen.findByRole('heading', { level: 1, name: 'Water' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Water' }).length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });
});
