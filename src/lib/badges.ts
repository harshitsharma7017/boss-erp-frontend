// The ten badges (contract BADGE_IDS): an icon and a tone for each. Whether one is earned comes from the
// server (GET /members/me/badges or the progress view). Shared by the Progress page and the Profile card.
// Names and rules are i18n.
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
import { BADGE_IDS, type BadgeId } from '@contract';

export type BadgeTone = 'gold' | 'copper' | 'bronze' | 'sand';

export const BADGE_META: Record<BadgeId, { icon: LucideIcon; tone: BadgeTone }> = {
  first_visit: { icon: MapPin, tone: 'sand' },
  visits_10: { icon: Footprints, tone: 'bronze' },
  visits_50: { icon: Dumbbell, tone: 'copper' },
  hundred: { icon: CalendarCheck, tone: 'gold' },
  streak21: { icon: Flame, tone: 'gold' },
  early: { icon: Sunrise, tone: 'sand' },
  diet_week: { icon: Salad, tone: 'bronze' },
  protein: { icon: Drumstick, tone: 'copper' },
  tracker_4w: { icon: NotebookPen, tone: 'gold' },
  down_2kg: { icon: TrendingDown, tone: 'copper' },
};

/** The four names the Profile already had are in `profile.badges.names`; the six new ones are in `preview.badges.names`. */
const OLD = new Set<BadgeId>(['streak21', 'protein', 'early', 'hundred']);

export const badgeName = (t: TFunction, id: BadgeId) =>
  t(OLD.has(id) ? `profile.badges.names.${id}` : `preview.badges.names.${id}`, {
    ns: 'translation',
  });

export const ALL_BADGES = BADGE_IDS;
