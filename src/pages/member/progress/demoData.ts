// shortcut: sample data, no progress API yet; replace when GET /members/me/progress exists
// Everything on the member Progress page comes from here and nowhere else. The weight change, the
// visit counts, the badge awards and the insight text are stored values, not calculated by the app.
import { addDays, todayIst } from '../../../lib/dates';
import { BADGE_META } from '../../../preview/data/badges';
import {
  BADGE_IDS,
  type InsightSet,
  type Measurement,
  type Progress,
} from '../../../preview/types/progress';

export const PROGRESS_AI_CONSENT_VERSION = 'progress-ai-v1';

/** Twelve entries from 82.4 kg (12 weeks ago) to 79.1 kg (3 days ago). Four have body fat, three have waist. */
export function demoMeasurements(today: string = todayIst()): Measurement[] {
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
    [-10, 79.5, null, null, 'member'],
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

export function demoProgress(today: string = todayIst()): Progress {
  // Awarded dates spread over the last 60 days; locked badges have none.
  const awarded: Partial<Record<(typeof BADGE_IDS)[number], number>> = {
    first_visit: -58,
    visits_10: -44,
    visits_50: -9,
    early: -31,
    protein: -3,
    tracker_4w: -20,
    down_2kg: -12,
  };
  const badges = BADGE_IDS.map((id) => ({
    id,
    earned: BADGE_META[id].earned,
    awardedAt: awarded[id] === undefined ? null : `${addDays(today, awarded[id])}T09:00:00.000Z`,
  }));
  return {
    today,
    measurements: demoMeasurements(today),
    weightChangeKg: -3.3,
    attendance: { visits30: 16, visitsPrev30: 12, streak: 18 },
    diet: { logged7: 5, logged30: 21, onGoal7: 3, proteinDays30: 8 },
    badges: { badges, earned: badges.filter((b) => b.earned).length, total: badges.length },
    insights: { available: true, eligibility: 'ok', consented: false, today: null },
  };
}

/** The sample suggestions, written once in each language: the page shows the one for the app language. */
export function demoInsights(lang: 'en' | 'hi', today: string = todayIst()): InsightSet {
  return lang === 'hi'
    ? {
        date: today,
        lang,
        items: [
          { area: 'attendance', text: 'पिछले 30 दिनों में आप 16 बार आए, पिछले महीने से 4 बार ज़्यादा।' },
          {
            area: 'diet',
            text: 'आपने 30 में से 8 दिन प्रोटीन का लक्ष्य पूरा किया; दोपहर के खाने में दही या पनीर जोड़ना आसान तरीका है।',
          },
          {
            area: 'body',
            text: '12 हफ्तों में वज़न 3.3 किलो कम हुआ, यानी लगभग 0.3 किलो प्रति हफ्ता: यह एक स्थिर रफ़्तार है।',
          },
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
          {
            area: 'diet',
            text: 'You met your protein goal on 8 of 30 days; curd or paneer at lunch is an easy add.',
          },
          {
            area: 'body',
            text: 'Weight is down 3.3 kg in 12 weeks, about 0.3 kg a week: a steady pace.',
          },
        ],
        nextStep: 'Log meals on 6 of the next 7 days.',
      };
}
