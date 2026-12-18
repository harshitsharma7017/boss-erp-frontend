// shortcut: sample data, no badges API yet; replace when GET /members/me/badges exists
// The ten planned badges (finance-analytics-plan 4.1 BADGE_IDS): icon and tone for each, and which ones the
// sample member has earned. Shared by the Progress page and the Profile card. Names and rules are i18n.
import {
  CalendarCheck,
  Dumbbell,
  Drumstick,
  Flame,
  Footprints,
  MapPin,
  NotebookPen,
  Salad,
  Sunrise,
  TrendingDown,
  type LucideIcon,
} from 'lucide-react';
import type { TFunction } from 'i18next';
import { BADGE_IDS, type BadgeId } from '../types/progress';

export type BadgeTone = 'gold' | 'copper' | 'bronze' | 'sand';

export const BADGE_META: Record<BadgeId, { icon: LucideIcon; tone: BadgeTone; earned: boolean }> = {
  first_visit: { icon: MapPin, tone: 'sand', earned: true },
  visits_10: { icon: Footprints, tone: 'bronze', earned: true },
  visits_50: { icon: Dumbbell, tone: 'copper', earned: true },
  hundred: { icon: CalendarCheck, tone: 'gold', earned: false },
  streak21: { icon: Flame, tone: 'gold', earned: false },
  early: { icon: Sunrise, tone: 'sand', earned: true },
  diet_week: { icon: Salad, tone: 'bronze', earned: false },
  protein: { icon: Drumstick, tone: 'copper', earned: true },
  tracker_4w: { icon: NotebookPen, tone: 'gold', earned: true },
  down_2kg: { icon: TrendingDown, tone: 'copper', earned: true },
};

/** The four names the Profile already had are in `profile.badges.names`; the six new ones are in `preview.badges.names`. */
const OLD = new Set<BadgeId>(['streak21', 'protein', 'early', 'hundred']);

export const badgeName = (t: TFunction, id: BadgeId) =>
  t(OLD.has(id) ? `profile.badges.names.${id}` : `preview.badges.names.${id}`, {
    ns: 'translation',
  });

export const ALL_BADGES = BADGE_IDS;
