// shortcut: sample data, no absence tracking or alerts yet; replace when GET /absences exists
// The "Alert" text describes what the plan will do (a sample, not a log). No phone numbers in this file.
import { addDays, todayIst } from '../../lib/dates';

export interface Absence {
  id: string;
  name: string;
  trainer: string;
  /** Last check-in; null when the member has not visited since joining on `since`. */
  lastVisit: string | null;
  since: string;
  daysAway: number;
  /** When the alert went out: a day and a time, and who got it (member and trainer first names). */
  alert: { date: string; time: string; to?: string[] };
}

export interface BackMember {
  id: string;
  name: string;
  trainer: string;
  backOn: string;
  daysAway: number;
}

export interface Absences {
  away: Absence[];
  back: BackMember[];
}

export function demoAbsences(today: string = todayIst()): Absences {
  return {
    away: [
      {
        id: 'a1',
        name: 'Kabir',
        trainer: 'Rahul',
        lastVisit: addDays(today, -4),
        since: addDays(today, -200),
        daysAway: 4,
        alert: { date: addDays(today, -1), time: '10:00', to: ['Kabir', 'Rahul'] },
      },
      {
        id: 'a2',
        name: 'Ishaan',
        trainer: 'Amit',
        lastVisit: addDays(today, -3),
        since: addDays(today, -90),
        daysAway: 3,
        alert: { date: today, time: '10:00' },
      },
      {
        id: 'a3',
        name: 'Diya',
        trainer: 'Neha',
        lastVisit: null,
        since: addDays(today, -9),
        daysAway: 9,
        alert: { date: addDays(today, -6), time: '10:00' },
      },
    ],
    back: [{ id: 'b1', name: 'Aarav', trainer: 'Rahul', backOn: addDays(today, -2), daysAway: 3 }],
  };
}
