import { ready, type ReadResult } from '../../preview/queries';
import type { Kpis } from '../../preview/types/analytics';
import { demoKpis } from './kpiDemoData';

// shortcut: sample hook, no KPI API yet; replace the body with useQuery(GET /analytics/kpis)
export function useKpis(): ReadResult<Kpis> {
  return ready(demoKpis());
}
