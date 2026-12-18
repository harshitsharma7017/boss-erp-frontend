import { useSearchParams } from 'react-router';
import { REPORT_MAX_MONTHS } from '@contract';
import { addMonths, todayIst } from '../../lib/dates';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DEFAULT_MONTHS = 6;

/** Whole months from `from` to `to`, both included. */
const span = (from: string, to: string) => {
  const [fy, fm] = from.split('-').map(Number) as [number, number];
  const [ty, tm] = to.split('-').map(Number) as [number, number];
  return (ty - fy) * 12 + (tm - fm) + 1;
};

/**
 * The months a report covers, from the address (`?from=&to=`, default the last 6 months). It never
 * reaches past the current month, and the three report tabs share it.
 */
export function useReportRange() {
  const [params, setParams] = useSearchParams();
  const current = todayIst().slice(0, 7);
  const askedTo = params.get('to') ?? '';
  const to = MONTH.test(askedTo) && askedTo <= current ? askedTo : current;
  const askedFrom = params.get('from') ?? '';
  const from = MONTH.test(askedFrom) ? askedFrom : addMonths(to, 1 - DEFAULT_MONTHS);
  const rangeOk = from <= to && span(from, to) <= REPORT_MAX_MONTHS;
  const setRange = (next: { from?: string; to?: string }) =>
    setParams(
      (prev) => {
        const q = new URLSearchParams(prev);
        q.set('from', next.from ?? from);
        q.set('to', next.to ?? to);
        return q;
      },
      { replace: true },
    );
  return { from, to, current, rangeOk, setRange };
}
