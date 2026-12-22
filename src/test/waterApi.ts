// The member's water as the server keeps it (a daily total and a goal), for page tests. `handlers` plug into
// mockFetch (whole-app tests); `api` into renderPreview.
import type { MyWater } from '@contract';
import { addDays, todayIst } from '../lib/dates';
import type { FakeApi } from '../preview/testing';

const PAST = [2250, 3000, 1750, 2500, 3000, 2000, 2750];

export function waterApi({ todayMl = 0, goalMl = 3000 } = {}) {
  const today = todayIst();
  const state: MyWater = {
    today,
    goalMl,
    dropMl: 250,
    days: [
      ...PAST.map((ml, i) => ({ date: addDays(today, i - PAST.length), ml })),
      { date: today, ml: todayMl },
    ],
  };
  const puts: { path: string; body: unknown }[] = [];
  const api: FakeApi = (method, url, body) => {
    if (method === 'GET' && url.startsWith('/members/me/water?')) return { body: state };
    const day = /^\/members\/me\/water\/days\/(\d{4}-\d{2}-\d{2})$/.exec(url)?.[1];
    if (method === 'PUT' && day) {
      puts.push({ path: url, body });
      const ml = (body as { ml: number }).ml;
      state.days = state.days.map((d) => (d.date === day ? { ...d, ml } : d));
      return { body: { date: day, ml } };
    }
    if (method === 'PUT' && url === '/members/me/water/goal') {
      puts.push({ path: url, body });
      state.goalMl = (body as { goalMl: number }).goalMl;
      return { body: { goalMl: state.goalMl } };
    }
    return undefined;
  };
  /** The same fake for mockFetch: any /api/members/me/water request. */
  const handler = (method: string) => (url: string, init?: RequestInit) => {
    const body = init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined;
    const res = api(method, url.replace(/^\/api/, ''), body) ?? { status: 404 };
    return { status: res.status, body: res.body ?? {} };
  };
  const handlers = {
    [`GET /api/members/me/water?days=8`]: handler('GET'),
    [`PUT /api/members/me/water/days/${today}`]: handler('PUT'),
    'PUT /api/members/me/water/goal': handler('PUT'),
  };
  return { api, handlers, state, puts };
}
