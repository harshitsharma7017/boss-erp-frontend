import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import {
  CONTENT_REPORT_REASONS,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  type CreateReport,
  type PublicUser,
} from '@contract';
import { ApiError } from '../lib/api';
import { useOnline } from '../lib/useOnline';
import { useBlock, useReport } from '../pages/member/buddy/safetyQueries';
import { Sheet } from './Sheet';
import { Button } from './ui/ui';
import styles from './ReportBlockSheet.module.css';

type Context = CreateReport['context'];
/** A member, or a piece of Community content, with the member who made it. */
export interface ReportTarget {
  type: CreateReport['targetType'];
  id: string;
  author: PublicUser;
}
export type ReportOutcome = 'reported' | 'gone';
/** The legacy Gym Buddy shape: always a member. */
export interface Target {
  id: string;
  firstName: string;
}

const titleKey = {
  member: 'reports.title',
  post: 'reports.titlePost',
  story: 'reports.titleStory',
  comment: 'reports.titleComment',
} as const;

/**
 * M7: report a member or a post, story or comment (reason, optional note, "also block" on by default
 * for member authors). No navigation here: the caller decides in `onDone`, which runs once the sheet
 * closes after a report went through (`gone` when the content no longer exists).
 */
export function ReportBlockSheet({
  open,
  onClose,
  target,
  context,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  target: ReportTarget;
  context: Context;
  onDone: (notice: string, outcome: ReportOutcome) => void;
}) {
  const { t } = useTranslation();
  const result = useRef<{ notice: string; outcome: ReportOutcome } | null>(null);
  // Runs for every way of closing (button, Escape, backdrop) and hands the result over exactly once.
  const close = () => {
    onClose();
    const r = result.current;
    result.current = null;
    if (r) onDone(r.notice, r.outcome);
  };
  return (
    <Sheet
      open={open}
      onClose={close}
      title={t(titleKey[target.type], { name: target.author.firstName })}
    >
      <Body
        target={target}
        context={context}
        onClose={close}
        onResult={(notice, outcome) => (result.current = { notice, outcome })}
      />
    </Sheet>
  );
}

function Body({
  target,
  context,
  onClose,
  onResult,
}: {
  target: ReportTarget;
  context: Context;
  onClose: () => void;
  onResult: (notice: string, outcome: ReportOutcome) => void;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  const report = useReport();
  const block = useBlock();
  const [reason, setReason] = useState<CreateReport['reason'] | null>(null);
  const [note, setNote] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [confirmingBlock, setConfirmingBlock] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const name = target.author.firstName;
  const isMember = target.type === 'member';
  const showAlsoBlock = isMember || target.author.role === 'member';
  const reasons = isMember ? REPORT_REASONS : CONTENT_REPORT_REASONS;
  const code = (err: unknown) => (err instanceof ApiError ? err.code : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    report.mutate(
      {
        targetType: target.type,
        targetId: target.id,
        reason,
        context,
        alsoBlock: showAlsoBlock && alsoBlock,
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: (res) => {
          if (isMember) {
            onResult(
              res.blocked ? t('reports.sentBlocked', { name }) : t('reports.sent'),
              'reported',
            );
            onClose();
          } else {
            const notice = t('feed.report.done');
            onResult(notice, 'reported');
            setDone(notice);
          }
        },
        onError: (err) => {
          // The content is already gone: tell the caller so it can drop it from every list.
          if (!isMember && err instanceof ApiError && err.status === 404) {
            onResult(t(`reports.errors.${err.code ?? 'generic'}`), 'gone');
          }
        },
      },
    );
  };

  if (done) {
    return (
      <div className={styles.form}>
        <p role="status">{done}</p>
        <div className={styles.actions}>
          <Button variant="primary" onClick={onClose}>
            {t('common.close')}
          </Button>
        </div>
      </div>
    );
  }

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
                  onResult(t('reports.blocked', { name }), 'reported');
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
      <p className={styles.lead}>
        {t(isMember ? 'reports.lead' : 'reports.leadContent', { name })}
      </p>
      <fieldset className={styles.reasons}>
        <legend>{t('reports.reasonLegend')}</legend>
        {reasons.map((r) => (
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
      {showAlsoBlock && (
        <>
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
        </>
      )}
      {report.isError && (
        <p role="alert" className={styles.error}>
          {t([`reports.errors.${code(report.error)}`, 'reports.errors.generic'])}
        </p>
      )}
      {!online && <p className={styles.hint}>{t('buddy.offline')}</p>}
      <div className={styles.actions}>
        {isMember ? (
          <Button onClick={() => setConfirmingBlock(true)} disabled={!online}>
            {t('reports.blockOnly')}
          </Button>
        ) : (
          <Button onClick={onClose}>{t('reports.cancel')}</Button>
        )}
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
        target={{
          type: 'member',
          id: target.id,
          author: { id: target.id, firstName: target.firstName, role: 'member' },
        }}
        context={context}
        onDone={(notice) => void navigate('/member/buddy', { state: { notice }, replace: true })}
      />
    </>
  );
}
