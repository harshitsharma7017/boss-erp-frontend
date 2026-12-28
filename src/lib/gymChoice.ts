import { ALL_GYMS, GYM_HEADER } from '@contract';

/**
 * The owner's gym switcher choice (docs/multi-gym-plan.md): a gym id or `all`, kept on this device and
 * sent as X-Boss-Gym on every request. Staff and members never have one: the API puts them in their
 * own gym, and a stale choice from an owner's earlier sign-in would be refused (wrong_gym), so sign-in
 * clears it for anyone but the owner.
 */
const KEY = 'boss.gym';

export type GymChoice = string | typeof ALL_GYMS;

export function gymChoice(): GymChoice | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();

/** For useSyncExternalStore: the sidebar and the drawer switchers stay in step. */
export function subscribeGymChoice(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setGymChoice(choice: GymChoice | null): void {
  try {
    if (choice) localStorage.setItem(KEY, choice);
    else localStorage.removeItem(KEY);
  } catch {
    // private mode: the choice lasts for this page only
  }
  for (const fn of listeners) fn();
}

export function gymHeaders(): Record<string, string> {
  const choice = gymChoice();
  return choice ? { [GYM_HEADER]: choice } : {};
}
