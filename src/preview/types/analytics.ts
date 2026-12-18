// shortcut: mirror of planned contract (finance-analytics-plan 4.1); delete when @contract has it
export const KPI_KEYS = [
  'revenue',
  'new_members',
  'renewal_rate',
  'active_members',
  'avg_daily_checkins',
  'lead_conversion',
  'collection_rate',
] as const;
export type KpiKey = (typeof KPI_KEYS)[number];

export interface KpiTile {
  kpi: KpiKey;
  actual: number | null;
  target: number | null;
  unit: 'paise' | 'count' | 'percent' | 'per_day';
  status: 'on_track' | 'behind' | 'no_target' | 'no_data';
  elapsedFraction: number;
}

export interface Kpis {
  /** "YYYY-MM" */
  month: string;
  tiles: KpiTile[];
}

export interface KpiTargets {
  month: string;
  targets: Partial<Record<KpiKey, number | null>>;
}
