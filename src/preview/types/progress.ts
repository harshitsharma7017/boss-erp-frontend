// shortcut: mirror of planned contract (finance-analytics-plan 4.1); delete when @contract has it
export const BADGE_IDS = [
  'first_visit',
  'visits_10',
  'visits_50',
  'hundred',
  'streak21',
  'early',
  'diet_week',
  'protein',
  'tracker_4w',
  'down_2kg',
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

export interface Measurement {
  id: string;
  /** "YYYY-MM-DD" */
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  waistCm: number | null;
  recordedByRole: 'member' | 'staff';
}

export interface Badge {
  id: BadgeId;
  earned: boolean;
  awardedAt: string | null;
}

export interface InsightSet {
  date: string;
  lang: 'en' | 'hi';
  // `area` values are provisional.
  items: { area: 'attendance' | 'diet' | 'body' | 'general'; text: string }[];
  nextStep: string;
}

export interface Progress {
  today: string;
  measurements: Measurement[];
  weightChangeKg: number | null;
  attendance: { visits30: number; visitsPrev30: number; streak: number };
  diet: { logged7: number; logged30: number; onGoal7: number; proteinDays30: number };
  badges: { badges: Badge[]; earned: number; total: number };
  insights: {
    available: boolean;
    eligibility: 'ok' | 'age_unknown' | 'under_18';
    consented: boolean;
    today: InsightSet | null;
  };
}
