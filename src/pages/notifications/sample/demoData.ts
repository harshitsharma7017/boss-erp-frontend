// shortcut: sample data, no absence, badge, level or WhatsApp alerts yet; replace when those events exist
// The sample alerts shown under the real list on Alerts. Dates are relative to today (IST).
import { addDays, todayIst } from '../../../lib/dates';

export type SampleAlertKind = 'missed' | 'badge' | 'level' | 'absentMember' | 'shift';

export interface SampleAlert {
  id: string;
  kind: SampleAlertKind;
  /** The day the alert is about, when it has one. */
  date?: string;
  days?: number;
  name?: string;
}

export function demoSampleAlerts(
  role: 'member' | 'trainer',
  firstName: string,
  today: string = todayIst(),
): SampleAlert[] {
  if (role === 'trainer') {
    return [
      { id: 's1', kind: 'absentMember', name: 'Kabir', days: 4, date: addDays(today, -4) },
      { id: 's2', kind: 'shift', date: addDays(today, 1) },
    ];
  }
  return [
    { id: 's1', kind: 'missed', name: firstName, days: 3 },
    { id: 's2', kind: 'badge' },
    { id: 's3', kind: 'level' },
  ];
}
