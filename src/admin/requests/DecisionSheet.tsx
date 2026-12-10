import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { RequestDto } from '@contract';
import { Sheet } from '../../components/Sheet';
import { ApiError } from '../../lib/api';
import { formatDay, mondayOf } from '../../lib/dates';
import { useRosterWeek } from '../roster/rosterQueries';
import { ImpactPreview } from './ImpactPreview';
import styles from './Requests.module.css';
import { useApprove, useDecline, useImpact } from './requestsQueries';

function DecisionForm({
  request,
  onClose,
  onDone,
}: {
  request: RequestDto;
  onClose: () => void;
  onDone: (kind: 'approved' | 'declined') => void;
}) {
  const { t } = useTranslation();
  const isSwap = request.type === 'swap';
  const [partner, setPartner] = useState(request.swapWithId ?? '');
  const [note, setNote] = useState('');
  // Trainers come from the roster week of the request day (the owner cannot call the trainer-only partners route).
  const week = useRosterWeek(mondayOf(request.date));
  const candidates =
    week.data?.trainers.filter((x) => x.active && x.trainerId !== request.trainerId) ?? [];
  const needsPartner = isSwap && !partner;
  const impact = useImpact(request.id, isSwap ? partner || null : null, !needsPartner);
  const approve = useApprove();
  const decline = useDecline();

  const error = approve.error ?? decline.error;
  const code = error instanceof ApiError ? error.code : undefined;
  const body = { note: note.trim() || null };

  return (
    <div className={styles.form}>
      <p>{t('requests.admin.reason', { reason: request.reason })}</p>
      {isSwap && (
        <label className={styles.field}>
          {t('requests.admin.partnerLabel')}
          <select
            value={partner}
            onChange={(e) => setPartner(e.target.value)}
            className={styles.input}
          >
            <option value="">{t('requests.admin.partnerChoose')}</option>
            {candidates.map((c) => (
              <option key={c.trainerId} value={c.trainerId}>
                {c.firstName}
              </option>
            ))}
          </select>
        </label>
      )}
      {needsPartner && <p className={styles.hint}>{t('requests.admin.partnerRequired')}</p>}
      {impact.isFetching && !needsPartner && <p role="status">{t('app.loading')}</p>}
      {impact.isError && <p role="alert">{t('requests.admin.loadError')}</p>}
      {impact.data && !needsPartner && <ImpactPreview impact={impact.data} />}
      <label className={styles.field}>
        {t('requests.admin.note')}
        <textarea
          rows={2}
          maxLength={140}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={styles.input}
        />
      </label>
      {error && (
        <p role="alert">{t([`requests.admin.errors.${code}`, 'requests.admin.errors.generic'])}</p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          disabled={needsPartner || approve.isPending || decline.isPending}
          onClick={() =>
            approve.mutate(
              { id: request.id, body: { ...body, ...(isSwap ? { swapWithId: partner } : {}) } },
              { onSuccess: () => onDone('approved') },
            )
          }
        >
          {t('requests.admin.confirmApprove')}
        </button>
        <button
          type="button"
          className={styles.danger}
          disabled={approve.isPending || decline.isPending}
          onClick={() =>
            decline.mutate({ id: request.id, body }, { onSuccess: () => onDone('declined') })
          }
        >
          {t('requests.admin.confirmDecline')}
        </button>
        <button type="button" className={styles.secondary} onClick={onClose}>
          {t('requests.admin.cancel')}
        </button>
      </div>
    </div>
  );
}

/** The owner's decision sheet: pick a partner if needed, see the impact, add a note, approve or decline. */
export function DecisionSheet({
  request,
  onClose,
  onDone,
}: {
  request: RequestDto | null;
  onClose: () => void;
  onDone: (kind: 'approved' | 'declined') => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <Sheet
      open={request !== null}
      onClose={onClose}
      title={
        request
          ? t('requests.admin.decideTitle', {
              name: request.trainerName,
              type: t(`requests.types.${request.type}`),
              day: formatDay(request.date, i18n.language, 'long'),
            })
          : ''
      }
    >
      {request && (
        <DecisionForm key={request.id} request={request} onClose={onClose} onDone={onDone} />
      )}
    </Sheet>
  );
}
