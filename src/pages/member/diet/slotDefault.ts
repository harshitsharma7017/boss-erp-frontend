import type { MealSlot } from '@contract';

/**
 * The meal slot to preselect, from the device's local hour: 04-10 Breakfast, 11-15 Lunch,
 * 16-18 Other, 19-03 Dinner. Display only (like the greeting); the server never uses it.
 */
export function defaultSlot(now: Date = new Date()): MealSlot {
  const h = now.getHours();
  if (h >= 4 && h <= 10) return 'breakfast';
  if (h >= 11 && h <= 15) return 'lunch';
  if (h >= 16 && h <= 18) return 'custom';
  return 'dinner';
}
