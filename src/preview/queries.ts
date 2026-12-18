import { useState } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';

// shortcut: sample hooks with the shape of useQuery/useMutation, no API yet; replace each hook body with the real one.

/** What pages read from a feature's query hooks, so wiring the API later changes no page. */
export type ReadResult<T> = Pick<UseQueryResult<T>, 'data' | 'isPending' | 'isError' | 'error'>;

/** The part of a mutation result that pages use (a real `useMutation` result satisfies it). */
export interface WriteResult<V, R> {
  mutate: (
    variables: V,
    options?: { onSuccess?: (data: R) => void; onError?: (error: Error) => void },
  ) => void;
  mutateAsync: (variables: V) => Promise<R>;
  isPending: boolean;
  error: Error | null;
  reset: () => void;
}

/** A read that is already there. */
export const ready = <T>(data: T): ReadResult<T> =>
  ({ data, isPending: false, isError: false, error: null }) as ReadResult<T>;

/** A write that runs at once on the sample and reports success the way useMutation does. */
export function usePreviewMutation<V, R = void>(run: (variables: V) => R): WriteResult<V, R> {
  const [error, setError] = useState<Error | null>(null);
  return {
    mutate: (variables, options) => {
      try {
        const result = run(variables);
        setError(null);
        options?.onSuccess?.(result);
      } catch (e) {
        const err = e instanceof Error ? e : new Error(String(e));
        setError(err);
        options?.onError?.(err);
      }
    },
    mutateAsync: async (variables) => run(variables),
    isPending: false,
    error,
    reset: () => setError(null),
  };
}
