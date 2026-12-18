/**
 * DUMMY profile data. There is no membership API yet (the level card is in src/pages/member/levels) (docs/open-questions.md, "Member profile:
 * membership tier, XP and badges are dummy"). The ten badges are in src/preview/data/badges.ts. Only two things
 * on the profile are real: the check-in heatmap (GET /check-ins/me) and the 21-day streak badge, decided from
 * the real best streak. Everything else is a fixed sample until the rules and an API exist.
 */
export const STREAK_BADGE_DAYS = 21;
