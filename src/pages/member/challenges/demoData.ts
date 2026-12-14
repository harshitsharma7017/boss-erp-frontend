// shortcut: dummy data, no challenges API yet; replace when it exists
// Everything on the member Challenges page comes from here and nowhere else.
import {
  CalendarCheck,
  Dumbbell,
  Flame,
  Footprints,
  Medal,
  Route,
  type LucideIcon,
} from 'lucide-react';
import { addDays, todayIst } from '../../../lib/dates';

export type ChallengeStatus = 'active' | 'upcoming' | 'completed';
/** Keys of `challenges.units.*`. */
export type ChallengeUnit = 'kcal' | 'workouts' | 'checkIns' | 'steps' | 'km';

export interface Challenge {
  id: string;
  title: string;
  icon: LucideIcon;
  status: ChallengeStatus;
  unit: ChallengeUnit;
  target: number;
  /** Progress so far; 0 for upcoming, at least `target` for completed. */
  current: number;
  /** "YYYY-MM-DD", Asia/Kolkata. */
  startsOn: string;
  endsOn: string;
  /** Completed challenges only. */
  completedOn?: string;
}

/** About 4 active, 2 upcoming and 2 completed; every date is relative to `today` (IST). */
export function demoChallenges(today: string = todayIst()): Challenge[] {
  const day = (n: number) => addDays(today, n);
  return [
    {
      id: 'burn-20000',
      title: 'Burn 20,000 calories',
      icon: Flame,
      status: 'active',
      unit: 'kcal',
      target: 20000,
      current: 15230,
      startsOn: day(-25),
      endsOn: day(5),
    },
    {
      id: 'workouts-20',
      title: 'Complete 20 workouts',
      icon: Dumbbell,
      status: 'active',
      unit: 'workouts',
      target: 20,
      current: 12,
      startsOn: day(-18),
      endsOn: day(12),
    },
    {
      id: 'checkins-25',
      title: 'Check in 25 days',
      icon: CalendarCheck,
      status: 'active',
      unit: 'checkIns',
      target: 25,
      current: 18,
      startsOn: day(-21),
      endsOn: day(9),
    },
    {
      id: 'steps-150000',
      title: 'Walk 150,000 steps',
      icon: Footprints,
      status: 'active',
      unit: 'steps',
      target: 150000,
      current: 96400,
      startsOn: day(-11),
      endsOn: day(1),
    },
    {
      id: 'run-50',
      title: 'Run 50 km',
      icon: Route,
      status: 'upcoming',
      unit: 'km',
      target: 50,
      current: 0,
      startsOn: day(3),
      endsOn: day(33),
    },
    {
      id: 'workouts-30',
      title: 'Complete 30 workouts',
      icon: Dumbbell,
      status: 'upcoming',
      unit: 'workouts',
      target: 30,
      current: 0,
      startsOn: day(10),
      endsOn: day(40),
    },
    {
      id: 'burn-15000',
      title: 'Burn 15,000 calories',
      icon: Flame,
      status: 'completed',
      unit: 'kcal',
      target: 15000,
      current: 15420,
      startsOn: day(-45),
      endsOn: day(-15),
      completedOn: day(-17),
    },
    {
      id: 'classes-12',
      title: 'Attend 12 classes',
      icon: Medal,
      status: 'completed',
      unit: 'workouts',
      target: 12,
      current: 12,
      startsOn: day(-60),
      endsOn: day(-30),
      completedOn: day(-34),
    },
  ];
}
