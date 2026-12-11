import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { AdminReport } from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { api, ApiError } from '../../lib/api';
import { useReviewReport } from './moderationQueries';
import styles from './Moderation.module.css';

export type ReviewMode = 'dismiss' | 'action';

/** Dismiss or take action on a report. Suspending the account sits behind its own confirmation. */
export function ReportActionSheet({
  report,
  mode,
  onClose,
  onDone,
}: {
  report: AdminReport | null;
  mode: ReviewMode;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation();
  const name = report?.target?.firstName ?? '';
  return (
    <Sheet
      open={!!report}
      onClose={onClose}
      title={
        mode === 'dismiss' ? t('moderation.dismissTitle') : t('moderation.actionTitle', { name })
      }
    >
      {report && <Body report={report} mode={mode} onClose={onClose} onDone={onDone} />}
    </Sheet>
  );
}

function Body({
  report,
  mode,
  onClose,
  onDone,
}: {
  report: AdminReport;
  mode: ReviewMode;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation();
  const review = useReviewReport(mode);
  const [note, setNote] = useState('');
  const [remove, setRemove] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const name = report.target?.firstName ?? '';
  const suspend = useMutation({
    mutationFn: () => api(`/users/${report.target!.id}/suspend`, { method: 'POST' }),
    onSuccess: () => {
      onDone(t('moderation.suspendDone'));
      setSuspending(false);
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    review.mutate(
      {
        id: report.id,
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(mode === 'action' ? { restrictBuddy: remove } : {}),
      },
      {
        onSuccess: () => {
          onDone(t('moderation.done'));
          onClose();
        },
      },
    );
  };
  const code = review.error instanceof ApiError ? review.error.code : undefined;

  if (suspending) {
    return (
      <div className={styles.form}>
        <p>{t('moderation.suspendConfirm', { name })}</p>
        <p className={styles.hint}>{t('moderation.suspendHint')}</p>
        {suspend.isError && (
          <p role="alert" className={styles.error}>
            {t('moderation.errors.suspend')}
          </p>
        )}
        <div className={styles.sheetActions}>
          <Button onClick={() => setSuspending(false)}>{t('moderation.cancel')}</Button>
          <Button variant="danger" disabled={suspend.isPending} onClick={() => suspend.mutate()}>
            {t('moderation.suspend')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {mode === 'dismiss' && <p>{t('moderation.dismissBody')}</p>}
      <label className={styles.field}>
        {t('moderation.reviewNote')}
        <textarea
          className={styles.input}
          rows={3}
          maxLength={280}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {mode === 'action' && (
        <>
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={remove}
              aria-describedby="mod-remove-hint"
              onChange={(e) => setRemove(e.target.checked)}
            />
            {t('moderation.removeFromBuddy')}
          </label>
          <p id="mod-remove-hint" className={styles.hint}>
            {t('moderation.removeHint')}
          </p>
          <div>
            <Button onClick={() => setSuspending(true)}>{t('moderation.suspend')}</Button>
          </div>
        </>
      )}
      {review.isError && (
        <p role="alert" className={styles.error}>
          {t([`moderation.errors.${code}`, 'moderation.errors.generic'])}
        </p>
      )}
      <div className={styles.sheetActions}>
        <Button onClick={onClose}>{t('moderation.cancel')}</Button>
        <Button type="submit" variant="primary" disabled={review.isPending}>
          {mode === 'dismiss' ? t('moderation.dismiss') : t('moderation.confirm')}
        </Button>
      </div>
    </form>
  );
}
