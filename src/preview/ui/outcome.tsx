import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../lib/apiError';
import { StatusNote } from './forms';
import styles from './Preview.module.css';

export type Outcome = 'saved' | 'added' | 'removed';

/**
 * The result of a write, shown above a list: "Saved" (role="status") on success, the server's reason
 * (role="alert") on a refused write, a generic "could not save" otherwise. Spread `report(kind)` into
 * `mutate`'s options.
 */
export function useOutcome() {
  const { t } = useTranslation('preview');
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const report = (kind: Outcome) => ({
    onSuccess: () => setNote({ text: t(`common.${kind}`), error: false }),
    onError: (err: Error) =>
      setNote({
        text:
          err instanceof ApiError && err.status < 500 && err.status !== 401
            ? err.message
            : t('common.saveError'),
        error: true,
      }),
  });
  const view = note ? (
    note.error ? (
      <p role="alert" className={styles.error}>
        {note.text}
      </p>
    ) : (
      <StatusNote>{note.text}</StatusNote>
    )
  ) : null;
  return { report, view, clear: () => setNote(null) };
}
