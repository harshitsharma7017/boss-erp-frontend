import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDate, todayIst } from '../../../lib/dates';
import { waterKey } from '../home/waterLocal';
import { resetPreviewStores } from '../../../preview/store';
import { expectNoOutreach, renderPreview } from '../../../preview/testing';
import { demoWaterPlan } from './demoData';
import WaterPage from './WaterPage';

afterEach(() => {
  resetPreviewStores();
  localStorage.clear();
  vi.unstubAllGlobals();
});

const card = (name: string) => within(screen.getByRole('region', { name }));

describe('Member water', () => {
  it('shows the notice, an empty day and the goal, with no request to /api', async () => {
    const { fetchMock } = await renderPreview(<WaterPage />, { role: 'member' });
    expect(screen.getByRole('heading', { level: 1, name: 'Water' })).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Preview');
    const today = card('Today');
    expect(today.getByText('0 L / 3 L')).toBeInTheDocument();
    expect(today.getByText('3 L left')).toBeInTheDocument();
    expect(today.getAllByRole('button', { pressed: false })).toHaveLength(12);
    expect(today.getByRole('button', { name: 'Undo' })).toBeDisabled();
    expect(today.getByText('Saved on this phone only.')).toBeInTheDocument();
    const goal = card('Goal and reminders');
    expect(goal.getByText('3 L')).toBeInTheDocument();
    expect(goal.getByText('Every 2 hours, 08:00 to 20:00')).toBeInTheDocument();
    expect(goal.getByText(/Reminders come with the water feature/)).toBeInTheDocument();
    expectNoOutreach(fetchMock);
  });

  it('adds 250 ml and undoes it, keeping the same per-day key as Home', async () => {
    const user = userEvent.setup();
    await renderPreview(<WaterPage />, { role: 'member' });
    const today = card('Today');
    await user.click(today.getByRole('button', { name: '+250 ml' }));
    await user.click(today.getByRole('button', { name: '+250 ml' }));
    expect(today.getByText('0.5 L / 3 L')).toBeInTheDocument();
    expect(localStorage.getItem(waterKey(todayIst()))).toBe('[0,1]');
    await user.click(today.getByRole('button', { name: 'Undo' }));
    expect(today.getByText('0.25 L / 3 L')).toBeInTheDocument();
    expect(localStorage.getItem(waterKey(todayIst()))).toBe('[0]');
    expect(today.getByRole('progressbar', { name: 'Water today' })).toHaveAttribute(
      'aria-valuetext',
      '0.25 of 3 litres',
    );
  });

  it('starts from what this phone saved and says when the goal is reached', async () => {
    localStorage.setItem(waterKey(todayIst()), JSON.stringify([...Array(12).keys()]));
    await renderPreview(<WaterPage />, { role: 'member' });
    const today = card('Today');
    expect(today.getByText('3 L / 3 L')).toBeInTheDocument();
    expect(today.getByText('Goal reached')).toBeInTheDocument();
    expect(today.getByRole('button', { name: '+250 ml' })).toBeDisabled();
  });

  it('lists the last seven days as progress bars against 3 L', async () => {
    await renderPreview(<WaterPage />, { role: 'member' });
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
    const plan = demoWaterPlan();
    expect(bars[6]).toHaveAttribute('aria-label', formatDate(plan.last7[6]!.date, 'en'));
    expect(plan.last7[6]!.date < todayIst()).toBe(true);
    expect(week.getByText('1.75 L / 3 L')).toBeInTheDocument();
  });
});
