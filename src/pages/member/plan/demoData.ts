// shortcut: sample templates, no plan-making API yet; replace when POST /members/me/plan exists
// "Make my sample plan" is a lookup in the tables below (goal and mode pick the weekly split, food picks
// the sample day). Nothing is calculated, nothing is saved, and no AI is called. Names are keys: the page
// shows them in the app language from the preview strings (plan.session.*, plan.ex.*, plan.meal.*).

export const GOALS = ['lose_fat', 'build_muscle', 'get_fitter', 'stay_active'] as const;
export const DAYS = [3, 4, 5] as const;
export const LEVELS = ['beginner', 'intermediate'] as const;
export const MODES = ['gym', 'pilates'] as const;
export const FOODS = ['veg', 'egg', 'nonveg'] as const;

export type Goal = (typeof GOALS)[number];
export type DaysPerWeek = (typeof DAYS)[number];
export type Level = (typeof LEVELS)[number];
export type Mode = (typeof MODES)[number];
export type Food = (typeof FOODS)[number];

export interface PlanInput {
  goal: Goal;
  days: DaysPerWeek;
  level: Level;
  mode: Mode;
  food: Food;
}

export type SessionKey =
  | 'push'
  | 'pull'
  | 'legs'
  | 'full'
  | 'cardio'
  | 'pilatesCore'
  | 'pilatesLegs'
  | 'pilatesFlow'
  | 'pilatesMobility';

export interface Exercise {
  /** Key under plan.ex in the preview strings. */
  key: string;
  /** "3×10", "3×30 s", "20 min". */
  amount: string;
}

export interface WorkoutDay {
  /** 0 is Monday. */
  weekday: number;
  session: SessionKey;
  exercises: Exercise[];
}

export type MealSlot = 'breakfast' | 'snack' | 'lunch' | 'evening' | 'dinner';

export interface Meal {
  slot: MealSlot;
  /** Key under plan.meal in the preview strings. */
  key: string;
  kcal: number;
  proteinG: number;
}

export interface SamplePlan {
  input: PlanInput;
  workout: WorkoutDay[];
  diet: { goalKcal: number; meals: Meal[] };
}

export const DEFAULT_INPUT: PlanInput = {
  goal: 'build_muscle',
  days: 4,
  level: 'beginner',
  mode: 'gym',
  food: 'veg',
};

const ex = (key: string, amount: string): Exercise => ({ key, amount });

const SESSIONS: Record<SessionKey, Exercise[]> = {
  push: [
    ex('benchPress', '3×10'),
    ex('shoulderPress', '3×10'),
    ex('inclineDumbbellPress', '3×12'),
    ex('tricepsPushdown', '3×12'),
  ],
  pull: [
    ex('latPulldown', '3×10'),
    ex('seatedRow', '3×10'),
    ex('facePull', '3×15'),
    ex('bicepsCurl', '3×12'),
  ],
  legs: [
    ex('squat', '3×10'),
    ex('legPress', '3×12'),
    ex('romanianDeadlift', '3×10'),
    ex('calfRaise', '3×15'),
  ],
  full: [
    ex('gobletSquat', '3×12'),
    ex('pushUp', '3×10'),
    ex('dumbbellRow', '3×10'),
    ex('plank', '3×30 s'),
  ],
  cardio: [ex('treadmillIntervals', '20 min'), ex('rowing', '10 min'), ex('stretching', '10 min')],
  pilatesCore: [
    ex('hundred', '1 min'),
    ex('rollUp', '2×8'),
    ex('singleLegStretch', '2×10'),
    ex('plank', '3×30 s'),
  ],
  pilatesLegs: [
    ex('glutesBridge', '2×12'),
    ex('sideLegLift', '2×12'),
    ex('clamshell', '2×15'),
    ex('wallSit', '3×30 s'),
  ],
  pilatesFlow: [
    ex('catCow', '2×10'),
    ex('swan', '2×8'),
    ex('teaser', '2×6'),
    ex('sidePlank', '2×20 s'),
  ],
  pilatesMobility: [ex('catCow', '2×10'), ex('spineStretch', '2×8'), ex('childsPose', '1 min')],
};

/** A week has five training slots; "N days a week" keeps the first N of them. */
const WEEKDAYS = [0, 1, 3, 5, 6] as const;

const SPLITS: Record<Mode, Record<Goal, SessionKey[]>> = {
  gym: {
    build_muscle: ['push', 'pull', 'legs', 'full', 'cardio'],
    lose_fat: ['full', 'cardio', 'legs', 'push', 'cardio'],
    get_fitter: ['full', 'cardio', 'legs', 'cardio', 'pull'],
    stay_active: ['full', 'cardio', 'full', 'cardio', 'legs'],
  },
  pilates: {
    build_muscle: ['pilatesCore', 'pilatesLegs', 'pilatesFlow', 'pilatesCore', 'pilatesMobility'],
    lose_fat: ['pilatesFlow', 'pilatesCore', 'pilatesLegs', 'pilatesFlow', 'pilatesMobility'],
    get_fitter: ['pilatesCore', 'pilatesFlow', 'pilatesLegs', 'pilatesMobility', 'pilatesFlow'],
    stay_active: [
      'pilatesMobility',
      'pilatesCore',
      'pilatesMobility',
      'pilatesFlow',
      'pilatesMobility',
    ],
  },
};

/** Approximate daily goal, a label only. */
const GOAL_KCAL: Record<Goal, number> = {
  lose_fat: 1700,
  build_muscle: 2400,
  get_fitter: 2000,
  stay_active: 2000,
};

const meal = (slot: MealSlot, key: string, kcal: number, proteinG: number): Meal => ({
  slot,
  key,
  kcal,
  proteinG,
});

const DAY: Record<Food, Meal[]> = {
  veg: [
    meal('breakfast', 'vegBreakfast', 380, 14),
    meal('snack', 'fruitNuts', 190, 5),
    meal('lunch', 'vegLunch', 620, 28),
    meal('evening', 'vegEvening', 180, 11),
    meal('dinner', 'vegDinner', 560, 20),
  ],
  egg: [
    meal('breakfast', 'eggBreakfast', 400, 22),
    meal('snack', 'fruitNuts', 190, 5),
    meal('lunch', 'eggLunch', 640, 30),
    meal('evening', 'eggEvening', 160, 13),
    meal('dinner', 'eggDinner', 520, 25),
  ],
  nonveg: [
    meal('breakfast', 'eggBreakfast', 400, 22),
    meal('snack', 'fruitNuts', 190, 5),
    meal('lunch', 'nonvegLunch', 680, 38),
    meal('evening', 'vegEvening', 180, 11),
    meal('dinner', 'nonvegDinner', 580, 40),
  ],
};

export function makeSamplePlan(input: PlanInput): SamplePlan {
  const split = SPLITS[input.mode][input.goal].slice(0, input.days);
  return {
    input,
    workout: split.map((session, i) => ({
      weekday: WEEKDAYS[i]!,
      session,
      exercises: SESSIONS[session],
    })),
    diet: { goalKcal: GOAL_KCAL[input.goal], meals: DAY[input.food] },
  };
}
