import { ready, type ReadResult } from '../../../preview/queries';
import { DEMO_LEVELS, type LevelsData } from './demoData';

// shortcut: sample hook, no points or leaderboard API yet; replace the body with useQuery(GET /members/me/levels)
export function useLevels(): ReadResult<LevelsData> {
  return ready(DEMO_LEVELS);
}
