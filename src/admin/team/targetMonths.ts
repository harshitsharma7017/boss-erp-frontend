import { STAFF_TARGET_MONTHS_AHEAD } from '@contract';
import { addMonths, todayIst } from '../../lib/dates';

/** The months a target screen offers: twelve back from this IST month and up to three ahead. */
export function targetMonths(today: string = todayIst()) {
  const current = today.slice(0, 7);
  return {
    current,
    min: addMonths(current, -12),
    max: addMonths(current, STAFF_TARGET_MONTHS_AHEAD),
  };
}
