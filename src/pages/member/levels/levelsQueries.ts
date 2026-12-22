import { useQuery } from '@tanstack/react-query';
import type { MyLevels } from '@contract';
import { api } from '../../../lib/api';

/** The member's level, XP rules, recent XP and both leaderboards. Check-ins, meals and badges refresh it. */
export const useLevels = () =>
  useQuery({
    queryKey: ['levels'],
    queryFn: () => api<MyLevels>('/members/me/levels'),
    retry: false,
  });
