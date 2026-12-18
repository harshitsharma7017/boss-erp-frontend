import { ready, type ReadResult } from '../../../preview/queries';
import { demoWaterPlan, type WaterPlan } from './demoData';

// shortcut: sample hook, no water API yet; replace the body with useQuery(GET /members/me/water)
export function useWaterPlan(): ReadResult<WaterPlan> {
  return ready(demoWaterPlan());
}
