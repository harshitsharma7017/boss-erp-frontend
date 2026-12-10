import { useState } from 'react';
import type { UpsertRosterEntryRequest } from '@contract';
import type { PickerTarget } from './ShiftPickerSheet';
import { useClearEntry, useUpsertEntry } from './rosterQueries';

/**
 * Shared by the roster and the overview's "Assign shift": the picker target plus save/clear.
 * The sheet closes at once; the cell shows aria-busy until the server answers. Edits are queued
 * by the mutation scope, so rapid picks finish in order and the last one wins (R-14).
 */
export function useRosterEditing() {
  const upsert = useUpsertEntry();
  const clear = useClearEntry();
  const [target, setTarget] = useState<PickerTarget | null>(null);
  const [busy, setBusy] = useState<string[]>([]);
  const [error, setError] = useState(false);

  async function run(key: string, job: () => Promise<unknown>) {
    setError(false);
    setBusy((b) => [...b, key]);
    try {
      await job();
    } catch {
      setError(true);
    } finally {
      setBusy((b) => {
        const first = b.indexOf(key);
        return b.filter((_, i) => i !== first);
      });
    }
  }

  return {
    target,
    setTarget,
    busy,
    error,
    save: (body: UpsertRosterEntryRequest) => {
      setTarget(null);
      void run(`${body.trainerId}:${body.date}`, () => upsert.mutateAsync(body));
    },
    clearDay: (t: PickerTarget) => {
      setTarget(null);
      void run(`${t.trainerId}:${t.date}`, () => clear.mutateAsync(t));
    },
  };
}
