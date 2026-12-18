import { useSyncExternalStore } from 'react';

// shortcut: in-memory sample state, no API yet; a reload restores the sample. Replace with useQuery/useMutation.

export interface PreviewStore<T> {
  get: () => T;
  set: (next: T | ((prev: T) => T)) => void;
  subscribe: (listener: () => void) => () => void;
  reset: () => void;
}

const all = new Set<() => void>();

/**
 * A module-level store for one preview feature's sample state. `initial` is a value or a factory (use a
 * factory when the sample depends on today's date). `resetPreviewStores()` restores every store.
 */
export function createPreviewStore<T>(initial: T | (() => T)): PreviewStore<T> {
  const make = () => (typeof initial === 'function' ? (initial as () => T)() : initial);
  let state = make();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  const set: PreviewStore<T>['set'] = (next) => {
    state = typeof next === 'function' ? (next as (prev: T) => T)(state) : next;
    notify();
  };
  const subscribe: PreviewStore<T>['subscribe'] = (l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const get = () => state;
  const reset = () => {
    state = make();
    notify();
  };
  all.add(reset);
  return { get, set, subscribe, reset };
}

/** The store's value and its setter, as a hook. */
export function usePreviewStore<T>(store: PreviewStore<T>) {
  return [useSyncExternalStore(store.subscribe, store.get, store.get), store.set] as const;
}

/** For tests: put every preview store back to its sample. */
export const resetPreviewStores = () => all.forEach((reset) => reset());
