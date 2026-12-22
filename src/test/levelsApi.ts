// A member's levels as GET /members/me/levels returns them, for page tests.
import type { BoardEntry, MyLevels } from '@contract';
import { addDays, todayIst } from '../lib/dates';

const row = (
  rank: number,
  firstName: string | null,
  xp: number,
  level: number,
  you = false,
): BoardEntry => ({
  rank,
  firstName,
  xp,
  level,
  you,
});

/** Level 7, 2,340 XP (level 7 starts at 2,100, level 8 at 3,000), ranked second this month and 12th all time. */
export function myLevels(today = todayIst()): MyLevels {
  return {
    level: 7,
    xp: 2340,
    levelStartXp: 2100,
    nextLevelXp: 3000,
    rules: [
      { id: 'check_in', xp: 20, perDay: null, perWeek: null, available: true },
      { id: 'streak_day', xp: 5, perDay: null, perWeek: null, available: true },
      { id: 'meal', xp: 5, perDay: 3, perWeek: null, available: true },
      { id: 'measurement', xp: 10, perDay: null, perWeek: 1, available: true },
      { id: 'badge', xp: 50, perDay: null, perWeek: null, available: true },
      { id: 'challenge', xp: 100, perDay: null, perWeek: null, available: false },
    ],
    recent: [
      { id: 'x1', date: today, source: 'check_in', xp: 20, mealSlot: null, badgeId: null },
      { id: 'x2', date: today, source: 'streak_day', xp: 5, mealSlot: null, badgeId: null },
      {
        id: 'x3',
        date: addDays(today, -1),
        source: 'meal',
        xp: 5,
        mealSlot: 'dinner',
        badgeId: null,
      },
      {
        id: 'x4',
        date: addDays(today, -2),
        source: 'badge',
        xp: 50,
        mealSlot: null,
        badgeId: 'protein',
      },
      {
        id: 'x5',
        date: addDays(today, -3),
        source: 'measurement',
        xp: 10,
        mealSlot: null,
        badgeId: null,
      },
    ],
    ranking: 'ranked',
    leaderboard: {
      month: {
        entries: [
          row(1, 'Kabir', 1180, 8),
          row(2, 'Aarav', 1100, 7, true),
          row(3, 'Diya', 860, 5),
          row(4, null, 610, 4),
        ],
        you: null,
        rankedCount: 4,
      },
      allTime: {
        entries: Array.from({ length: 10 }, (_, i) =>
          row(i + 1, `Member${i + 1}`, 9000 - i * 500, 20 - i),
        ),
        you: row(12, 'Aarav', 2340, 7, true),
        rankedCount: 30,
      },
    },
  };
}
