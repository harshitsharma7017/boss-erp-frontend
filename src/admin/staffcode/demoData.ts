// shortcut: sample data, no rotating staff code or member pass API yet; replace when they exist
// The static "when a member shows their pass" result on the kiosk preview. Names only, no phone or email.
import { addDays, todayIst } from '../../lib/dates';

export interface SamplePass {
  name: string;
  /** Under staffCode.sample.plan in the preview strings. */
  activeUntil: string;
}

export function demoSamplePass(today: string = todayIst()): SamplePass {
  return { name: 'Aarav', activeUntil: addDays(today, 25) };
}
