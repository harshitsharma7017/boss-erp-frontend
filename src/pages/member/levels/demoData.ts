// shortcut: sample data, no points or leaderboard API yet; replace when GET /members/me/levels exists
// Everything on the member Levels page and the Profile level card comes from here and nowhere else. The XP
// rules, the recent entries and the leaderboard order are stored values, not calculated by the app.
import { addDays, todayIst } from '../../../lib/dates';
import type { BadgeId } from '../../../preview/types/progress';

export interface XpRule {
  id: 'check_in' | 'streak_day' | 'meal' | 'measurement' | 'badge' | 'challenge';
  xp: number;
  /** "up to N a day" for the meal rule. */
  perDay?: number;
}

export interface XpEvent {
  id: string;
  /** Days before today: 0 is today. */
  daysAgo: number;
  reason: 'check_in' | 'streak_day' | 'meal_dinner' | 'badge' | 'measurement';
  xp: number;
  badge?: BadgeId;
}

export interface BoardEntry {
  name: string;
  xp: number;
  /** All time only. */
  level?: number;
}

export interface LevelsData {
  level: number;
  xp: number;
  nextLevelXp: number;
  rules: XpRule[];
  recent: XpEvent[];
  leaderboard: { month: BoardEntry[]; allTime: BoardEntry[] };
  /** The signed-in member's figures when their first name is not in the board: "You" goes in at rank 2. */
  you: { month: number; allTime: number; level: number };
}

/** The member's own sample figures (moved here from the Profile). */
export const DEMO_XP = { level: 7, xp: 2340, nextLevelXp: 3000 } as const;

export const DEMO_LEVELS: LevelsData = {
  ...DEMO_XP,
  rules: [
    { id: 'check_in', xp: 20 },
    { id: 'streak_day', xp: 5 },
    { id: 'meal', xp: 5, perDay: 3 },
    { id: 'measurement', xp: 10 },
    { id: 'badge', xp: 50 },
    { id: 'challenge', xp: 100 },
  ],
  recent: [
    { id: 'x1', daysAgo: 0, reason: 'check_in', xp: 20 },
    { id: 'x2', daysAgo: 0, reason: 'streak_day', xp: 5 },
    { id: 'x3', daysAgo: 1, reason: 'meal_dinner', xp: 5 },
    { id: 'x4', daysAgo: 2, reason: 'badge', xp: 50, badge: 'protein' },
    { id: 'x5', daysAgo: 3, reason: 'measurement', xp: 10 },
  ],
  leaderboard: {
    month: [
      { name: 'Kabir', xp: 1180 },
      { name: 'Aarav', xp: 1045 },
      { name: 'Diya', xp: 860 },
      { name: 'Meera', xp: 610 },
      { name: 'Rohan', xp: 240 },
    ],
    allTime: [
      { name: 'Kabir', xp: 3920, level: 8 },
      { name: 'Aarav', xp: 2340, level: 7 },
      { name: 'Diya', xp: 1870, level: 5 },
      { name: 'Meera', xp: 1410, level: 4 },
      { name: 'Rohan', xp: 650, level: 2 },
    ],
  },
  you: { month: 1100, allTime: 2500, level: 7 },
};

/** Date of a recent entry, relative to today (IST). */
export const eventDate = (e: XpEvent, today: string = todayIst()) => addDays(today, -e.daysAgo);
