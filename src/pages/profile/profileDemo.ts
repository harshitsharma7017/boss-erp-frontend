/**
 * DUMMY profile data. There is no membership, XP or badge API yet (docs/open-questions.md,
 * "Member profile: membership tier, XP and badges are dummy"). Only two things here are real:
 * the check-in heatmap (GET /check-ins/me) and the 21-day streak badge, decided from the real
 * best streak. Everything else is a fixed sample until the rules and an API exist.
 */
export const DEMO_XP = { level: 7, xp: 2340, nextLevelXp: 3000 } as const;

export type BadgeTone = 'gold' | 'copper' | 'bronze' | 'sand';
export type BadgeId = 'streak21' | 'protein' | 'early' | 'hydration' | 'hundred' | 'pilates';

export const BADGES: { id: BadgeId; tone: BadgeTone; demoEarned: boolean }[] = [
  { id: 'streak21', tone: 'gold', demoEarned: false }, // real: best streak >= 21
  { id: 'protein', tone: 'copper', demoEarned: true },
  { id: 'early', tone: 'sand', demoEarned: true },
  { id: 'hydration', tone: 'bronze', demoEarned: true },
  { id: 'hundred', tone: 'gold', demoEarned: false },
  { id: 'pilates', tone: 'copper', demoEarned: false },
];

export const STREAK_BADGE_DAYS = 21;
