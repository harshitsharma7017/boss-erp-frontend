import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { DietDay, Meal, MealItem } from '@contract';
import '../../../i18n';

export const TODAY = '2026-12-14';

export const item = (o: Partial<MealItem> = {}): MealItem => ({
  name: 'Poha',
  portion: '1 plate',
  grams: null,
  kcal: 270,
  proteinG: 6,
  carbsG: 50,
  fatG: 5,
  confidence: null,
  fromLabel: false,
  ...o,
});

export const meal = (o: Partial<Meal> = {}): Meal => {
  const items = o.items ?? [item()];
  return {
    id: 'm1',
    date: TODAY,
    slot: 'breakfast',
    customLabel: null,
    status: 'logged',
    source: 'manual',
    items,
    totals: {
      kcal: items.reduce((n, i) => n + i.kcal, 0),
      proteinG: items.reduce((n, i) => n + i.proteinG, 0),
      carbsG: items.reduce((n, i) => n + i.carbsG, 0),
      fatG: items.reduce((n, i) => n + i.fatG, 0),
    },
    photo: null,
    note: null,
    createdAt: '2026-12-14T03:00:00.000Z',
    updatedAt: '2026-12-14T03:00:00.000Z',
    ...o,
  };
};

export const photo = {
  id: 'p1',
  width: 800,
  height: 600,
  blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj',
  variants: {
    full: { url: '/media/p1-full.webp', width: 1080, height: 810 },
    medium: { url: '/media/p1-med.webp', width: 640, height: 480 },
    thumb: { url: '/media/p1-thumb.webp', width: 160, height: 120 },
  },
};

export const day = (o: Partial<DietDay> = {}): DietDay => ({
  date: TODAY,
  today: TODAY,
  editable: true,
  meals: [],
  totals: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  goals: { kcal: 2000, proteinG: 120, carbsG: 225, fatG: 67, isDefault: true, macroKcal: 1983 },
  remaining: { kcal: 2000, proteinG: 120, carbsG: 225, fatG: 67 },
  ai: {
    mode: 'stub',
    eligible: true,
    reason: null,
    consented: true,
    consentVersion: 'diet-ai-v1',
    dailyLimit: 10,
    usedToday: 0,
  },
  ...o,
});

/** A day with these meals: totals and remaining follow from the logged ones. */
export function dayWith(meals: Meal[], o: Partial<DietDay> = {}): DietDay {
  const logged = meals.filter((m) => m.status === 'logged');
  const sum = (k: 'kcal' | 'proteinG' | 'carbsG' | 'fatG') =>
    logged.reduce((n, m) => n + m.totals[k], 0);
  const base = day();
  const totals = {
    kcal: sum('kcal'),
    proteinG: sum('proteinG'),
    carbsG: sum('carbsG'),
    fatG: sum('fatG'),
  };
  return {
    ...base,
    meals,
    totals,
    remaining: {
      kcal: base.goals.kcal - totals.kcal,
      proteinG: base.goals.proteinG - totals.proteinG,
      carbsG: base.goals.carbsG - totals.carbsG,
      fatG: base.goals.fatG - totals.fatG,
    },
    ...o,
  };
}

export function renderWithClient(ui: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

/** The JSON body of the last request that matched. */
export const lastBody = (
  fetchMock: { mock: { calls: unknown[][] } },
  method: string,
  path: string,
) => {
  const calls = fetchMock.mock.calls.filter(
    ([url, init]) =>
      String(url) === path && ((init as RequestInit | undefined)?.method ?? 'GET') === method,
  );
  const init = calls.at(-1)?.[1] as RequestInit | undefined;
  return init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined;
};

export const csrf = { 'GET /api/auth/csrf': () => ({ body: { csrfToken: 'tok' } }) };
