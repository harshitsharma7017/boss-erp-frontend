import { useSyncExternalStore } from 'react';
import { ALL_GYMS } from '@contract';
import { useGyms } from '../admin/gyms/gymQueries';
import { gymChoice, subscribeGymChoice } from '../lib/gymChoice';

/**
 * Whether gym-scoped requests may go out yet. With two or more gyms the owner's requests need a gym
 * (or All gyms); until the gym list is in and the switcher has a valid choice, a request would only
 * be refused with gym_required. Staff and members are always in their own gym.
 */
export function useGymSettled(isOwner: boolean): boolean {
  const gyms = useGyms(isOwner);
  const choice = useSyncExternalStore(subscribeGymChoice, gymChoice);
  if (!isOwner) return true;
  // The list failed: let the pages load and show their own errors rather than wait for ever. The
  // error count outlives a refetch, so a page reading the list again does not unmount itself.
  if (!gyms.data) return gyms.errorUpdateCount > 0;
  const active = gyms.data.gyms.filter((g) => g.active);
  return active.length <= 1 || choice === ALL_GYMS || active.some((g) => g.id === choice);
}
