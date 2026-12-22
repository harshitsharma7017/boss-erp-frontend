// A small in-memory member progress API for page tests: the progress view, measurements, badges,
// the AI agreement and today's suggestions. Figures the server derives (weight change, badges) are
// stored values here; a test that needs another figure sets it on `state`.
import {
  BADGE_IDS,
  type BadgeId,
  type InsightLang,
  type InsightSet,
  type Measurement,
  type Progress,
} from '@contract';
import { addDays, todayIst } from '../lib/dates';
import type { FakeApi } from '../preview/testing';

/** Twelve entries from 82.4 kg (12 weeks ago) to 79.1 kg (3 days ago). Four have body fat, three have waist. */
export function measurements(today = todayIst()): Measurement[] {
  const rows: [number, number, number | null, number | null, 'member' | 'staff'][] = [
    [-84, 82.4, 24.0, 92, 'member'],
    [-77, 82.0, null, null, 'member'],
    [-70, 81.9, null, null, 'member'],
    [-63, 81.5, null, null, 'member'],
    [-56, 81.6, 23.6, null, 'staff'],
    [-49, 81.0, null, null, 'member'],
    [-42, 80.7, null, 90.5, 'member'],
    [-35, 80.4, null, null, 'member'],
    [-28, 80.2, 22.9, null, 'member'],
    [-21, 79.8, null, null, 'member'],
    [-10, 79.5, null, null, 'staff'],
    [-3, 79.1, 22.1, 88.5, 'member'],
  ];
  return rows.map(([offset, weightKg, bodyFatPct, waistCm, recordedByRole], i) => ({
    id: `m-${i + 1}`,
    date: addDays(today, offset),
    weightKg,
    bodyFatPct,
    waistCm,
    recordedByRole,
  }));
}

const AWARDED: Partial<Record<BadgeId, number>> = {
  first_visit: -58,
  visits_10: -44,
  visits_50: -9,
  early: -31,
  protein: -3,
  tracker_4w: -20,
  down_2kg: -12,
};

export function badges(today = todayIst()): Progress['badges'] {
  const list = BADGE_IDS.map((id) => ({
    id,
    earned: AWARDED[id] !== undefined,
    awardedAt: AWARDED[id] === undefined ? null : `${addDays(today, AWARDED[id])}T09:00:00.000Z`,
  }));
  return { badges: list, earned: list.filter((b) => b.earned).length, total: list.length };
}

export function insightSet(lang: InsightLang, today = todayIst()): InsightSet {
  return lang === 'hi'
    ? {
        date: today,
        lang,
        items: [
          { area: 'attendance', text: 'पिछले 30 दिनों में आप 16 बार आए, पिछले महीने से 4 बार ज़्यादा।' },
          { area: 'body', text: '12 हफ्तों में वज़न 3.3 किलो कम हुआ।' },
        ],
        nextStep: 'अगले 7 दिनों में से 6 दिन अपना खाना लॉग करें।',
      }
    : {
        date: today,
        lang,
        items: [
          {
            area: 'attendance',
            text: 'You came in 16 times in the last 30 days, 4 more than the month before.',
          },
          { area: 'body', text: 'Weight is down 3.3 kg in 12 weeks: a steady pace.' },
        ],
        nextStep: 'Log meals on 6 of the next 7 days.',
      };
}

/**
 * The fake. `insights` starts as the member would see it: AI on, 18+, no agreement yet. A POST to
 * /progress/insights without the agreement answers 409, like the server. `aiStatus` makes it answer
 * 503 or 502 instead.
 */
export function progressApi() {
  const today = todayIst();
  const state = {
    measurements: measurements(today),
    weightChangeKg: -3.3 as number | null,
    insights: {
      available: true,
      eligibility: 'ok',
      consented: false,
      today: null,
    } as Progress['insights'],
    aiStatus: null as null | 502 | 503,
    aiCalls: 0,
  };
  let n = 0;
  const view = (): Progress => ({
    today,
    measurements: state.measurements,
    weightChangeKg: state.weightChangeKg,
    attendance: { visits30: 16, visitsPrev30: 12, streak: 18 },
    diet: { logged7: 5, logged30: 21, onGoal7: 3, proteinDays30: 8 },
    badges: badges(today),
    insights: state.insights,
  });

  const api: FakeApi = (method, url, body) => {
    const b = (body ?? {}) as Record<string, unknown>;
    if (method === 'GET' && url === '/members/me/progress') return { body: view() };
    if (method === 'GET' && url === '/members/me/badges') return { body: badges(today) };
    if (method === 'POST' && url === '/members/me/measurements') {
      const row: Measurement = {
        id: `m-new-${++n}`,
        date: String(b.date),
        weightKg: Number(b.weightKg),
        bodyFatPct: (b.bodyFatPct as number | null) ?? null,
        waistCm: (b.waistCm as number | null) ?? null,
        recordedByRole: 'member',
      };
      state.measurements = [...state.measurements.filter((m) => m.date !== row.date), row].sort(
        (x, y) => x.date.localeCompare(y.date),
      );
      return { status: 201, body: { measurement: row } };
    }
    const del = /^\/members\/me\/measurements\/([^/]+)$/.exec(url)?.[1];
    if (method === 'DELETE' && del) {
      const row = state.measurements.find((m) => m.id === del);
      if (row?.recordedByRole === 'staff') {
        return {
          status: 403,
          body: { error: { message: 'Staff entries cannot be deleted', code: 'staff_entry' } },
        };
      }
      state.measurements = state.measurements.filter((m) => m.id !== del);
      return { status: 204 };
    }
    if (url === '/members/me/progress/consent') {
      state.insights = {
        ...state.insights,
        consented: method === 'POST',
        today: method === 'POST' ? state.insights.today : null,
      };
      return { body: { consented: state.insights.consented } };
    }
    if (method === 'POST' && url === '/members/me/progress/insights') {
      if (!state.insights.consented) {
        return {
          status: 409,
          body: { error: { message: 'Agree first', code: 'consent_required' } },
        };
      }
      if (state.aiStatus)
        return { status: state.aiStatus, body: { error: { message: 'AI down' } } };
      state.aiCalls += 1;
      const set = insightSet(b.lang === 'hi' ? 'hi' : 'en', today);
      state.insights = { ...state.insights, today: set };
      return { body: set };
    }
    return undefined;
  };
  return { api, state };
}
