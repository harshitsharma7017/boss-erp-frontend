import { usePreviewMutation, type WriteResult } from '../../../preview/queries';
import { makeSamplePlan, type PlanInput, type SamplePlan } from './demoData';

// shortcut: sample hook, no plan API yet; replace the body with useMutation(POST /members/me/plan)
/** Looks up the sample plan for the answers. Nothing is saved and nobody is told. */
export function useMakePlan(): WriteResult<PlanInput, SamplePlan> {
  return usePreviewMutation(makeSamplePlan);
}
