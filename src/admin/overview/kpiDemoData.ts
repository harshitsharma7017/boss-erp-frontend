// shortcut: sample data, no KPI API yet; replace when GET /analytics/kpis exists
// The seven tiles of "This month vs target" on the owner Overview. Fixed figures: the KPI targets form on the
// Team page does not change them in this preview. Statuses and pace are stored values, not calculated here.
import { todayIst } from '../../lib/dates';
import type { Kpis } from '../../preview/types/analytics';

export function demoKpis(today: string = todayIst()): Kpis {
  return {
    month: today.slice(0, 7),
    tiles: [
      {
        kpi: 'revenue',
        actual: 36_240_000,
        target: 60_000_000,
        unit: 'paise',
        status: 'on_track',
        elapsedFraction: 0.58,
      },
      {
        kpi: 'new_members',
        actual: 14,
        target: 30,
        unit: 'count',
        status: 'behind',
        elapsedFraction: 0.58,
      },
      {
        kpi: 'renewal_rate',
        actual: 64,
        target: 70,
        unit: 'percent',
        status: 'behind',
        elapsedFraction: 0.58,
      },
      {
        kpi: 'active_members',
        actual: 231,
        target: 220,
        unit: 'count',
        status: 'on_track',
        elapsedFraction: 0.58,
      },
      {
        kpi: 'avg_daily_checkins',
        actual: 126.4,
        target: 120,
        unit: 'per_day',
        status: 'on_track',
        elapsedFraction: 0.58,
      },
      {
        kpi: 'lead_conversion',
        actual: 18,
        target: null,
        unit: 'percent',
        status: 'no_target',
        elapsedFraction: 0.58,
      },
      {
        kpi: 'collection_rate',
        actual: 86,
        target: 90,
        unit: 'percent',
        status: 'behind',
        elapsedFraction: 0.58,
      },
    ],
  };
}
