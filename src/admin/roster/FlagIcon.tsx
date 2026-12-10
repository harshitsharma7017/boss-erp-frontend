import type { RosterFlag } from '@contract';

const GLYPH: Record<RosterFlag['type'], string> = {
  SHORT_COVER: '!',
  OVER_48: '!',
  NO_WEEKLY_OFF: '✕',
  GAP: '?',
};

/** Decorative: every flag also has text next to it. */
export function FlagIcon({ type }: { type: RosterFlag['type'] }) {
  return <span aria-hidden="true">{GLYPH[type]}</span>;
}
