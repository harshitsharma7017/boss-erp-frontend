import type { TFunction } from 'i18next';
import { formatInr } from '../../lib/money';
import type { StaffTarget } from '../../preview/types/team';

/** "Memberships sold", or the person's own name for a custom target. */
export const targetName = (t: TFunction, row: Pick<StaffTarget, 'metric' | 'label'>) =>
  row.metric === 'custom' && row.label ? row.label : t(`team.targets.metrics.${row.metric}`);

/** "₹1,48,500" for money, a grouped number for counts. Display only. */
export const targetFigure = (row: Pick<StaffTarget, 'unit'>, value: number, lang: string) =>
  row.unit === 'paise' ? formatInr(value, lang) : new Intl.NumberFormat(lang).format(value);

/** Percent of the target for the bar. Display arithmetic only: the status and pace come from the system. */
export const percentOf = (actual: number, target: number) =>
  target > 0 ? Math.round((actual / target) * 100) : 0;
