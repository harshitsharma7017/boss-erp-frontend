import { ready, type ReadResult } from '../../../preview/queries';
import { demoSampleAlerts, type SampleAlert } from './demoData';

// shortcut: sample hook, no API for these alerts yet; replace the body with the real notifications query
export function useSampleAlerts(
  role: 'member' | 'trainer',
  firstName: string,
): ReadResult<SampleAlert[]> {
  return ready(demoSampleAlerts(role, firstName));
}
