// shortcut: sample data, no water API yet; replace when a water goal, history and reminders API exists
// Everything on the Water page except today's drops comes from here. Today's drops are real but live on this
// phone only (see ../home/waterLocal.ts); the goal, the last seven days and the reminder plan are stored values.
import { addDays, todayIst } from '../../../lib/dates';

export interface WaterPlan {
  goalMl: number;
  dropMl: number;
  reminders: { everyHours: number; from: string; to: string };
  /** Litres per day, oldest first; the last entry is yesterday. */
  last7: { date: string; litres: number }[];
}

const LITRES = [2.25, 3.0, 1.75, 2.5, 3.0, 2.0, 2.75] as const;

export function demoWaterPlan(today: string = todayIst()): WaterPlan {
  return {
    goalMl: 3000,
    dropMl: 250,
    reminders: { everyHours: 2, from: '08:00', to: '20:00' },
    last7: LITRES.map((litres, i) => ({ date: addDays(today, i - LITRES.length), litres })),
  };
}
