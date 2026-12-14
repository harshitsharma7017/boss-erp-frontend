import type { TFunction } from 'i18next';
import { Moon, Sun, Sunrise, Utensils, type LucideIcon } from 'lucide-react';
import type { DietDay, Meal, MealSlot } from '@contract';

export const SLOT_ICON: Record<MealSlot, LucideIcon> = {
  breakfast: Sunrise,
  lunch: Sun,
  dinner: Moon,
  custom: Utensils,
};

/** Why photo estimates cannot be used right now, or null when they can. */
export function photoBlock(ai: DietDay['ai'], t: TFunction): string | null {
  if (ai.mode === 'off') return t('diet.ai.off');
  if (!ai.eligible) return t(`diet.ai.ineligible.${ai.reason ?? 'under_18'}`);
  if (ai.usedToday >= ai.dailyLimit) return t('diet.ai.limit', { limit: ai.dailyLimit });
  return null;
}

/** The sheet title: an Other meal's own label, else the slot's name. */
export function mealTitle(meal: Meal, slotName: string): string {
  return meal.slot === 'custom' && meal.customLabel ? meal.customLabel : slotName;
}
