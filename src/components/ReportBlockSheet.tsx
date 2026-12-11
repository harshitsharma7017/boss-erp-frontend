import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import { REPORT_NOTE_MAX, REPORT_REASONS, type CreateReport } from '@contract';
import { ApiError } from '../lib/api';
import { useOnline } from '../lib/useOnline';
import { useBlock, useReport } from '../pages/member/buddy/safetyQueries';
import { Sheet } from './Sheet';
import { Button } from './ui/ui';
import styles from './ReportBlockSheet.module.css';

type Context = CreateReport['context'];
export interface Target {
  id: string;
  firstName: string;
}

/** M7: report a member (reason, optional note, "also block" on by default) or only block them. */
export function ReportBlockSheet({
  open,
  onClose,
  target,
  context,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  target: Target;
  context: Context;
  /** Called once the report or block went through; the caller leaves the screen. */
  onDone: (notice: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('reports.title', { name: target.firstName })}>
      <Body target={target} context={context} onClose={onClose} onDone={onDone} />
    </Sheet>
  );
}

function Body({
  target,
  context,
  onClose,
  onDone,
}: {
  target: Target;
  context: Context;
  onClose: () => void;
  onDone: (notice: string) => void;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  const report = useReport();
  const block = useBlock();
  const [reason, setReason] = useState<CreateReport['reason'] | null>(null);
  const [note, setNote] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [confirmingBlock, setConfirmingBlock] = useState(false);
  const name = target.firstName;
  const code = (err: unknown) => (err instanceof ApiError ? err.code : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    report.mutate(
      {
        targetType: 'member',
        targetId: target.id,
        reason,
        context,
        alsoBlock,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: (res) => {
          onDone(res.blocked ? t('reports.sentBlocked', { name }) : t('reports.sent'));
          onClose();
        },
      },
    );
  };

  if (confirmingBlock) {
    return (
      <div className={styles.form}>
        <h3 className={styles.heading}>{t('reports.blockTitle', { name })}</h3>
        <p>{t('reports.blockBody', { name })}</p>
        {block.isError && (
          <p role="alert" className={styles.error}>
            {t('reports.errors.blockGeneric')}
          </p>
        )}
        <div className={styles.actions}>
          <Button onClick={() => setConfirmingBlock(false)}>{t('reports.cancel')}</Button>
          <Button
            variant="danger"
            disabled={!online || block.isPending}
            onClick={() =>
              block.mutate(target.id, {
                onSuccess: () => {
                  onDone(t('reports.blocked', { name }));
                  onClose();
                },
              })
            }
          >
            {t('reports.blockConfirm')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.lead}>{t('reports.lead', { name })}</p>
      <fieldset className={styles.reasons}>
        <legend>{t('reports.reasonLegend')}</legend>
        {REPORT_REASONS.map((r) => (
          <label key={r} className={styles.radio}>
            <input
              type="radio"
              name="report-reason"
              value={r}
              checked={reason === r}
              onChange={() => setReason(r)}
            />
            {t(`reports.reason.${r}`)}
          </label>
        ))}
      </fieldset>
      <label className={styles.field}>
        {t('reports.note')}
        <textarea
          className={styles.input}
          rows={3}
          maxLength={REPORT_NOTE_MAX}
          value={note}
          aria-describedby="report-note-hint"
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <p id="report-note-hint" className={styles.hint}>
        {t('reports.noteHint')} {note.length}/{REPORT_NOTE_MAX}
      </p>
      <label className={styles.radio}>
        <input
          type="checkbox"
          checked={alsoBlock}
          aria-describedby="report-block-hint"
          onChange={(e) => setAlsoBlock(e.target.checked)}
        />
        {t('reports.alsoBlock', { name })}
      </label>
      <p id="report-block-hint" className={styles.hint}>
        {t('reports.alsoBlockHint')}
      </p>
      {report.isError && (
        <p role="alert" className={styles.error}>
          {t([`reports.errors.${code(report.error)}`, 'reports.errors.generic'])}
        </p>
      )}
      {!online && <p className={styles.hint}>{t('buddy.offline')}</p>}
      <div className={styles.actions}>
        <Button onClick={() => setConfirmingBlock(true)} disabled={!online}>
          {t('reports.blockOnly')}
        </Button>
        <Button type="submit" variant="primary" disabled={!online || !reason || report.isPending}>
          {t('reports.submit')}
        </Button>
      </div>
    </form>
  );
}

/** A "Report or block" button that opens the sheet and, once done, returns to Discover with a notice. */
export function ReportBlockAction({
  target,
  context,
  size,
}: {
  target: Target;
  context: Context;
  size?: 'sm' | 'md';
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        icon={ShieldAlert}
        size={size}
        aria-label={t('reports.actionLabel', { name: target.firstName })}
        onClick={() => setOpen(true)}
      >
        {t('reports.action')}
      </Button>
      <ReportBlockSheet
        open={open}
        onClose={() => setOpen(false)}
        target={target}
        context={context}
        onDone={(notice) => void navigate('/member/buddy', { state: { notice }, replace: true })}
      />
    </>
  );
}
