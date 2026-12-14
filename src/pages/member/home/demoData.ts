// shortcut: dummy data, no membership/nutrition/water/class APIs yet; replace when those exist
// Everything on member Home that does not come from GET /members/me/dashboard lives here and nowhere else.
// Dates are relative to today (the Home components add `dueInDays` to the Asia/Kolkata date).

export type ClassStatus = 'booked' | 'open' | 'full';

export interface DemoClass {
  id: string;
  /** 24-hour "HH:MM", today, Asia/Kolkata. */
  time: string;
  name: string;
  trainer: string;
  room: string;
  spotsLeft: number;
  status: ClassStatus;
}

export interface Macro {
  grams: number;
  goalGrams: number;
}

export interface DemoHome {
  renewal: { plan: string; months: number; amountInr: number; dueInDays: number };
  nutrition: {
    goalKcal: number;
    eatenKcal: number;
    burnedKcal: number;
    protein: Macro;
    carbs: Macro;
    fat: Macro;
  };
  water: { targetMl: number; glassMl: number };
  classes: DemoClass[];
}

export const DEMO_HOME: DemoHome = {
  renewal: { plan: 'Gym', months: 3, amountInr: 6900, dueInDays: 5 },
  nutrition: {
    goalKcal: 2100,
    eatenKcal: 1240,
    burnedKcal: 410,
    protein: { grams: 88, goalGrams: 140 },
    carbs: { grams: 132, goalGrams: 240 },
    fat: { grams: 38, goalGrams: 65 },
  },
  water: { targetMl: 3000, glassMl: 250 },
  classes: [
    {
      id: 'c1',
      time: '06:00',
      name: 'Strength Circuit',
      trainer: 'Rahul',
      room: 'Floor 1',
      spotsLeft: 4,
      status: 'open',
    },
    {
      id: 'c2',
      time: '07:30',
      name: 'Mobility Flow',
      trainer: 'Neha',
      room: 'Studio A',
      spotsLeft: 0,
      status: 'full',
    },
    {
      id: 'c3',
      time: '18:00',
      name: 'HIIT Burn',
      trainer: 'Sana',
      room: 'Studio B',
      spotsLeft: 3,
      status: 'booked',
    },
    {
      id: 'c4',
      time: '19:30',
      name: 'Core & Stretch',
      trainer: 'Neha',
      room: 'Studio A',
      spotsLeft: 8,
      status: 'open',
    },
  ],
};
