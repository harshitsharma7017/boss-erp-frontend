/** value as a whole percent of goal, kept between 0 and 100. */
export const pct = (value: number, goal: number): number =>
  goal > 0 ? Math.max(0, Math.min(100, Math.round((value / goal) * 100))) : 0;
