import { ready, type ReadResult } from '../../preview/queries';
import { demoSamplePass, type SamplePass } from './demoData';

// shortcut: sample hook, no staff code API yet; replace the body with the real code and scan queries
export function useSamplePass(): ReadResult<SamplePass> {
  return ready(demoSamplePass());
}
