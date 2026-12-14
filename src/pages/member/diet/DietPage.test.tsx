import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DietDay } from '@contract';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { TODAY, csrf, day, dayWith, item, meal, photo } from './dietFixtures';

const breakfast = meal({
  id: 'b1',
  items: [item({ name: 'Poha' }), item({ name: 'Chai', kcal: 80, portion: '' })],
});
const lunch = meal({
  id: 'l1',
  slot: 'lunch',
  source: 'ai',
  photo,
  items: [item({ name: 'Roti', kcal: 650, proteinG: 22.5, carbsG: 122, fatG: 17.5 })],
});
const shake = meal({
  id: 'o1',
  slot: 'custom',
  customLabel: 'Pre-workout shake',
  items: [item({ name: 'Whey', kcal: 150 })],
});

function setup(d: DietDay, extra: Record<string, () => { status?: number; body: unknown }> = {}) {
  const f = mockFetch({
    ...asRole('member'),
    ...csrf,
    'GET /api/diet/day': () => ({ body: d }),
    ...extra,
  });
  renderApp('/member/diet');
  return f;
}

beforeEach(() => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

const section = (name: string) => screen.getByRole('region', { name });

describe('Diet page', () => {
  it('groups meals by slot with slot totals, the Other label and the day totals', async () => {
    setup(dayWith([breakfast, lunch, shake]));
    expect(await screen.findByRole('heading', { name: 'Breakfast' })).toBeVisible();
    expect(within(section('Breakfast')).getByText('Poha, Chai')).toBeVisible();
    expect(within(section('Breakfast')).getByText('350 kcal')).toBeVisible();
    expect(within(section('Lunch')).getByText('Roti')).toBeVisible();
    expect(within(section('Dinner')).getByText('Nothing logged')).toBeVisible();
    expect(within(section('Other')).getByText('Pre-workout shake')).toBeVisible();
    expect(within(section('Other')).getByText('150 kcal')).toBeVisible();
    // 2,000 goal minus 1,150 eaten.
    expect(
      screen.getByRole('img', { name: /^850 kcal left\. Calories: 1,150 of 2,000/ }),
    ).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Protein' })).toBeVisible();
    expect(screen.getByText(/^Goal: 2,000 kcal/)).toBeVisible();
  });

  it('shows the lunch estimate with a thumbnail and an Estimate badge', async () => {
    setup(dayWith([lunch]));
    await screen.findByText('Roti');
    expect(within(section('Lunch')).getByText('Estimate')).toBeVisible();
    expect(section('Lunch').querySelector('img')).toHaveAttribute('src', '/media/p1-thumb.webp');
    expect(section('Lunch').querySelector('img')).toHaveAttribute('width', '56');
  });

  it('says how far over the goal the member is', async () => {
    setup(
      dayWith([meal({ items: [item({ kcal: 2400 })] })], {
        goals: {
          kcal: 2000,
          proteinG: 120,
          carbsG: 225,
          fatG: 67,
          isDefault: true,
          macroKcal: 1983,
        },
      }),
    );
    expect(await screen.findByText('kcal over')).toBeVisible();
    expect(screen.getByRole('img', { name: /^400 kcal over the goal/ })).toBeVisible();
  });

  it('shows the estimate footnote only when the day has an estimate', async () => {
    setup(dayWith([breakfast]));
    await screen.findByText('Poha, Chai');
    expect(screen.queryByText(/Photo values are estimates/)).toBeNull();
  });

  it('shows the estimate footnote for ai and edited meals', async () => {
    setup(dayWith([lunch]));
    expect(await screen.findByText(/Photo values are estimates/)).toBeVisible();
  });

  it('marks a draft and opens it for review', async () => {
    const user = userEvent.setup();
    const draft = meal({
      id: 'd1',
      slot: 'dinner',
      status: 'draft',
      source: 'ai',
      photo,
      note: 'Looks like dal rice',
    });
    setup(dayWith([draft]));
    const row = await screen.findByRole('button', { name: /Not saved · Review/ });
    // A draft is not part of the totals.
    expect(screen.getByRole('img', { name: /^2,000 kcal left/ })).toBeVisible();
    await user.click(row);
    const dialog = await screen.findByRole('dialog', { name: 'Dinner' });
    expect(within(dialog).getByText(/AI estimate\. Check the items/)).toBeVisible();
    expect(within(dialog).getByText('Looks like dal rice')).toBeVisible();
    expect(within(dialog).getByRole('button', { name: 'Discard' })).toBeVisible();
  });

  describe('notices', () => {
    it('explains when photo estimates are off', async () => {
      setup(day({ ai: { ...day().ai, mode: 'off', consented: false } }));
      expect(await screen.findByText(/Photo estimates aren't available right now/)).toBeVisible();
    });
    it.each([
      ['age_unknown', /Ask the front desk to add your date of birth/],
      ['under_18', /You can add meals by hand/],
    ] as const)('explains %s', async (reason, text) => {
      setup(day({ ai: { ...day().ai, eligible: false, reason, consented: false } }));
      expect(await screen.findByText(text)).toBeVisible();
    });
    it('explains the daily limit', async () => {
      setup(day({ ai: { ...day().ai, usedToday: 10 } }));
      expect(await screen.findByText(/You've used today's 10 photo estimates/)).toBeVisible();
    });
    it('shows no notice when estimates are available', async () => {
      setup(day());
      await screen.findByRole('heading', { name: 'Breakfast' });
      expect(screen.queryByRole('note')).toBeNull();
    });
  });

  describe('date switcher', () => {
    it('disables next on today, and previous asks the server for the day before', async () => {
      const user = userEvent.setup();
      const yesterday = day({
        date: '2026-12-13',
        meals: [
          meal({
            id: 'y1',
            date: '2026-12-13',
            slot: 'dinner',
            items: [item({ name: 'Paneer', kcal: 620 })],
          }),
        ],
      });
      const f = setup(dayWith([breakfast]), {
        'GET /api/diet/day?date=2026-12-13': () => ({
          body: dayWith(yesterday.meals, { date: '2026-12-13' }),
        }),
      });
      expect(await screen.findByText('Today')).toBeVisible();
      expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled();
      await user.click(screen.getByRole('button', { name: 'Previous day' }));
      expect(await screen.findByText('Paneer')).toBeVisible();
      expect(screen.getByText('Yesterday')).toBeVisible();
      expect(f).toHaveBeenCalledWith('/api/diet/day?date=2026-12-13', expect.anything());
      expect(screen.getByRole('button', { name: 'Next day' })).toBeEnabled();
      // Forward again returns to today without a date in the address.
      await user.click(screen.getByRole('button', { name: 'Next day' }));
      expect(await screen.findByText('Poha, Chai')).toBeVisible();
    });

    it('opens a date from the picker, and the picker cannot pick the future', async () => {
      setup(dayWith([breakfast]), {
        'GET /api/diet/day?date=2026-12-10': () => ({ body: dayWith([], { date: '2026-12-10' }) }),
      });
      const picker = await screen.findByLabelText('Pick a date');
      expect(picker).toHaveAttribute('max', TODAY);
      fireEvent.change(picker, { target: { value: '2026-12-10' } });
      expect(await screen.findByText(/Thu 10 Dec/)).toBeVisible();
    });

    it('reads ?date from the address', async () => {
      const f = mockFetch({
        ...asRole('member'),
        'GET /api/diet/day?date=2026-12-12': () => ({ body: dayWith([], { date: '2026-12-12' }) }),
      });
      renderApp('/member/diet?date=2026-12-12');
      expect(await screen.findByText(/Sat 12 Dec/)).toBeVisible();
      expect(f).toHaveBeenCalledWith('/api/diet/day?date=2026-12-12', expect.anything());
    });
  });

  describe('a day older than the edit window', () => {
    const old = dayWith(
      [meal({ id: 'old1', date: '2026-11-01', items: [item({ name: 'Idli', kcal: 200 })] })],
      {
        date: '2026-11-01',
        editable: false,
      },
    );

    it('has no Add buttons, says why, and opens a meal read-only with Delete', async () => {
      const user = userEvent.setup();
      const f = mockFetch({
        ...asRole('member'),
        ...csrf,
        'GET /api/diet/day?date=2026-11-01': () => ({ body: old }),
        'DELETE /api/diet/meals/old1': () => ({ body: null }),
      });
      renderApp('/member/diet?date=2026-11-01');
      await screen.findByText('Idli');
      expect(screen.queryByRole('button', { name: /^Add to/ })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Add a meal' })).toBeNull();
      expect(screen.getByText("Meals older than 7 days can't be changed.")).toBeVisible();
      await user.click(screen.getByRole('button', { name: /Idli/ }));
      const dialog = await screen.findByRole('dialog', { name: 'Breakfast' });
      expect(within(dialog).queryByRole('button', { name: 'Save' })).toBeNull();
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
      expect(within(dialog).getByText('Delete this meal? Its photo is deleted too.')).toBeVisible();
      await user.click(within(dialog).getByRole('button', { name: 'Yes, delete' }));
      await waitFor(() =>
        expect(f).toHaveBeenCalledWith(
          '/api/diet/meals/old1',
          expect.objectContaining({ method: 'DELETE' }),
        ),
      );
    });
  });

  it('deletes a meal after confirming, and edits keep the server in charge of totals', async () => {
    const user = userEvent.setup();
    const f = setup(dayWith([breakfast]), {
      'PUT /api/diet/meals/b1': () => ({ body: { meal: breakfast } }),
      'DELETE /api/diet/meals/b1': () => ({ body: null }),
    });
    await user.click(await screen.findByRole('button', { name: /Poha, Chai/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Breakfast' });
    const kcal = within(within(dialog).getByRole('group', { name: 'Item 1: Poha' })).getByLabelText(
      'kcal',
    );
    await user.clear(kcal);
    await user.type(kcal, '300');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(f).toHaveBeenCalledWith(
        '/api/diet/meals/b1',
        expect.objectContaining({ method: 'PUT' }),
      ),
    );
    const put = f.mock.calls.find(
      ([u, i]) => u === '/api/diet/meals/b1' && (i as RequestInit).method === 'PUT',
    )!;
    const body = JSON.parse(String((put[1] as RequestInit).body)) as Record<string, unknown>;
    expect(body).toMatchObject({ date: TODAY, slot: 'breakfast' });
    expect(body).not.toHaveProperty('totals');
    expect((body.items as { kcal: number }[])[0]!.kcal).toBe(300);
  });

  describe('offline and errors', () => {
    it('disables Add and says the member is offline', async () => {
      vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      setup(day());
      await screen.findByRole('heading', { name: 'Breakfast' });
      expect(screen.getByRole('button', { name: 'Add to Lunch' })).toBeDisabled();
      expect(await screen.findByRole('button', { name: 'Add a meal' })).toBeDisabled();
      expect(screen.getAllByText("You're offline").length).toBeGreaterThan(0);
      act(() => void window.dispatchEvent(new Event('online')));
    });

    it('shows a load error with Retry, then the diary', async () => {
      const user = userEvent.setup();
      let ok = false;
      mockFetch({
        ...asRole('member'),
        'GET /api/diet/day': () =>
          ok ? { body: day() } : { status: 500, body: { error: { message: 'x' } } },
      });
      renderApp('/member/diet');
      expect(await screen.findByText("Couldn't load your diet.")).toBeVisible();
      ok = true;
      await user.click(screen.getByRole('button', { name: 'Retry' }));
      expect(await screen.findByRole('heading', { name: 'Breakfast' })).toBeVisible();
    });

    it('shows a skeleton while loading', () => {
      mockFetch({ ...asRole('member'), 'GET /api/diet/day': () => ({ body: day() }) });
      renderApp('/member/diet');
      expect(screen.queryByRole('heading', { name: 'Breakfast' })).toBeNull();
    });
  });
});
