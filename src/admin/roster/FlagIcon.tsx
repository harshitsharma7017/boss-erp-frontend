import { CalendarX, CircleAlert, Clock, HelpCircle } from 'lucide-react';
import type { RosterFlag } from '@contract';

const ICON = {
  SHORT_COVER: CircleAlert,
  OVER_48: Clock,
  NO_WEEKLY_OFF: CalendarX,
  GAP: HelpCircle,
};

/** Decorative: every flag also has text next to it. */
export function FlagIcon({ type }: { type: RosterFlag['type'] }) {
  const Icon = ICON[type];
  return <Icon size={16} aria-hidden="true" />;
}
