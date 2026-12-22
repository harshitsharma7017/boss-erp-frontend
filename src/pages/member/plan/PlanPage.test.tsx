import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MemberPlan, PlanInput } from '@contract';
import { calls, expectNoOutsideLinks, renderPreview, type FakeApi } from '../../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import PlanPage from './PlanPage';

afterEach(() => {
  vi.unstubAllGlobals();
});

const region = (name: string) => within(screen.getByRole('region', { name }));

/** What the server returns for the answers: a week of `days` sessions and a five-meal day. */
function planFor(input: PlanInput, goalKcal: number | null = 2400): MemberPlan {
  const sessions = ['push', 'pull', 'legs', 'full', 'cardio'] as const;
  return {
    input,
    workout: sessions.slice(0, input.days).map((session, i) => ({
      weekday: [0, 1, 3, 5, 6][i]!,
      session,
      exercises: [
        { key: 'benchPress', amount: '3×10' },
        { key: 'shoulderPress', amount: '3×10' },
        { key: 'latPulldown', amount: '3×12' },
      ],
    })),
    diet: {
      goalKcal,
      meals: [
        { slot: 'breakfast', key: 'vegBreakfast', kcal: 380, proteinG: 14 },
        { slot: 'snack', key: 'fruitNuts', kcal: 200, proteinG: 5 },
        { slot: 'lunch', key: 'vegLunch', kcal: 600, proteinG: 20 },
        { slot: 'evening', key: 'vegEvening', kcal: 250, proteinG: 12 },
        { slot: 'dinner', key: 'vegDinner', kcal: 650, proteinG: 30 },
      ],
    },
    templatesVersion: 1,
    updatedAt: '2026-12-20T10:00:00.000Z',
  };
}

function planApi(saved: MemberPlan | null = null, goalKcal: number | null = 2400) {
  const state = { plan: saved };
  const api: FakeApi = (method, url, body) => {
    if (url !== '/members/me/plan') return undefined;
    if (method === 'GET') return { body: { plan: state.plan } };
    if (method === 'PUT') {
      state.plan = planFor(body as PlanInput, goalKcal);
      return { body: { plan: state.plan } };
    }
    if (method === 'DELETE') {
      state.plan = null;
      return { status: 204 };
    }
    return undefined;
  };
  return { api, state };
}

const open = async (fake = planApi()) => {
  const r = await renderPreview(<PlanPage />, { role: 'member', api: fake.api });
  await screen.findByRole('combobox', { name: 'Goal' });
  return { ...r, fake };
};

describe('Member plan', () => {
  it('starts with the five questions and the disclaimer, no notice and no plan yet', async () => {
    const { fetchMock } = await open();
    expect(calls(fetchMock)).toEqual(['GET /members/me/plan']);
    expect(screen.getByRole('heading', { level: 1, name: 'My plan' })).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    for (const label of ['Goal', 'Days a week', 'Level', 'Mode', 'Food']) {
      expect(screen.getByRole('combobox', { name: label })).toBeInTheDocument();
    }
    expect(
      screen.getByText('General guidance, not medical advice. Ask your trainer before starting.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Workout week' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear my plan' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share with trainer' })).not.toBeInTheDocument();
  });

  it('saves the answers and shows the week and food day the server returns', async () => {
    const user = userEvent.setup();
    const { fetchMock } = await open();
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Days a week' }),
      '3 days a week',
    );
    await user.click(screen.getByRole('button', { name: 'Save my plan' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Plan saved');
    const body = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')![1]!.body;
    expect(JSON.parse(String(body))).toEqual({
      goal: 'build_muscle',
      days: 3,
      level: 'beginner',
      mode: 'gym',
      food: 'veg',
    });
    const week = region('Workout week');
    expect(week.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Monday · Push',
      'Tuesday · Pull',
      'Thursday · Legs',
    ]);
    expect(week.getAllByText('Bench press')[0]!.closest('li')).toHaveTextContent('3×10');
    const food = region('Food for one day');
    expect(food.getByText('Goal: about 2,400 kcal a day')).toBeInTheDocument();
    expect(food.getAllByRole('listitem')).toHaveLength(5);
    expect(food.getByText('about 380 kcal, 14 g protein')).toBeInTheDocument();
    expectNoOutsideLinks();
  });

  it('starts from the saved answers and plan', async () => {
    const saved = planFor({
      goal: 'lose_fat',
      days: 5,
      level: 'intermediate',
      mode: 'gym',
      food: 'egg',
    });
    await open(planApi(saved));
    expect(screen.getByRole('combobox', { name: 'Goal' })).toHaveDisplayValue('Lose fat');
    expect(screen.getByRole('combobox', { name: 'Days a week' })).toHaveDisplayValue(
      '5 days a week',
    );
    expect(region('Workout week').getAllByRole('heading', { level: 3 })).toHaveLength(5);
  });

  it('says why there is no calorie goal when the server gives none', async () => {
    const user = userEvent.setup();
    await open(planApi(null, null));
    await user.click(screen.getByRole('button', { name: 'Save my plan' }));
    expect(
      await region('Food for one day').findByText(/A calorie goal needs your date of birth/),
    ).toBeInTheDocument();
  });

  it('clears the plan on request', async () => {
    const user = userEvent.setup();
    const saved = planFor({
      goal: 'get_fitter',
      days: 4,
      level: 'beginner',
      mode: 'gym',
      food: 'veg',
    });
    const { fetchMock } = await open(planApi(saved));
    await user.click(screen.getByRole('button', { name: 'Clear my plan' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Plan cleared');
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Workout week' })).not.toBeInTheDocument(),
    );
    expect(calls(fetchMock)).toContain('DELETE /members/me/plan');
  });

  it('says so when the plan cannot be loaded', async () => {
    await renderPreview(<PlanPage />, { role: 'member', api: () => ({ status: 500 }) });
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this. Try again.');
  });
});

describe('Plan route', () => {
  it('opens for a member from the member section, also with the preview flag off', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch({
      ...asRole('member'),
      'GET /api/members/me/plan': () => ({ body: { plan: null } }),
    });
    renderApp('/member/plan');
    expect(await screen.findByRole('heading', { level: 1, name: 'My plan' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'My plan' }).length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });
});
