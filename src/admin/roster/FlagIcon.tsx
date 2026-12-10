import { AlertTriangle, CircleHelp, CircleSlash, Clock } from 'lucide-react';
import type { RosterFlag } from '@contract';

const ICON = {
  SHORT_COVER: AlertTriangle,
  OVER_48: Clock,
  NO_WEEKLY_OFF: CircleSlash,
  GAP: CircleHelp,
} satisfies Record<RosterFlag['type'], unknown>;

/** Decorative: every flag also has text next to it. */
export function FlagIcon({ type }: { type: RosterFlag['type'] }) {
  const Icon = ICON[type];
  return <Icon size={14} aria-hidden="true" />;
}
