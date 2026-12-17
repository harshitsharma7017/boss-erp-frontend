import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NOTE_MAX, type MembershipResponse, type MembershipSummary } from '@contract';
import { CheckField, Field } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { useCatalog, useMembershipMutations, useTrainerOptions } from './financeQueries';
import styles from './Finance.module.css';

/**
 * Change a membership's batch, trainer, note and (until a payment is recorded) start date.
 * A trainer change writes an assignment history row on the server.
 */
export function MembershipEditSheet({
  membership,
  onClose,
  onSaved,
}: {
  membership: MembershipSummary;
  onClose: () => void;
  onSaved: (result: MembershipResponse) => void;
}) {
  const { t } = useTranslation();
  const { update } = useMembershipMutations();
  const catalog = useCatalog();
  const trainers = useTrainerOptions();
  const [batchId, setBatchId] = useState(membership.batch?.id ?? '');
  const [trainerId, setTrainerId] = useState(membership.trainer?.id ?? '');
  const [startDate, setStartDate] = useState(membership.startDate);
  const [note, setNote] = useState(membership.note);
  const [followBatch, setFollowBatch] = useState(false);
  const batches = (catalog.data?.batches ?? []).filter(
    (b) => b.modeId === membership.plan.modeId && (b.active || b.id === batchId),
  );
  const options = trainers.data ?? [];
  const current = membership.trainer && !options.some((u) => u.id === membership.trainer!.id);
  const locked = membership.paidPaise + membership.priorPaidPaise > 0;

  function pickBatch(id: string) {
    setBatchId(id);
    // A new batch brings its own trainer when the box is ticked (the API would otherwise keep the trainer).
    if (followBatch) setTrainerId(batches.find((b) => b.id === id)?.trainer?.id ?? '');
  }

  function submit() {
    update.mutate(
      {
        id: membership.id,
        ...(batchId !== (membership.batch?.id ?? '') ? { batchId: batchId || null } : {}),
        ...(trainerId !== (membership.trainer?.id ?? '') ? { trainerId: trainerId || null } : {}),
        ...(!locked && startDate !== membership.startDate ? { startDate } : {}),
        ...(note.trim() !== membership.note ? { note: note.trim() } : {}),
      },
      { onSuccess: onSaved },
    );
  }

  return (
    <FormSheet
      title={t('membership.edit.title', { name: membership.member.firstName })}
      submitLabel={t('catalog.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={update.isPending}
      error={update.error}
    >
      <Field id="me-batch" label={t('membership.fields.batch')}>
        <select
          id="me-batch"
          className={styles.input}
          value={batchId}
          onChange={(e) => pickBatch(e.target.value)}
        >
          <option value="">{t('membership.noBatch')}</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} · {b.startTime}–{b.endTime}
            </option>
          ))}
        </select>
      </Field>
      <CheckField
        id="me-follow"
        label={t('membership.edit.followBatch')}
        checked={followBatch}
        onChange={setFollowBatch}
      />
      <Field id="me-trainer" label={t('membership.fields.trainer')}>
        <select
          id="me-trainer"
          className={styles.input}
          value={trainerId}
          onChange={(e) => setTrainerId(e.target.value)}
        >
          <option value="">{t('membership.noTrainer')}</option>
          {current && (
            <option value={membership.trainer!.id}>{membership.trainer!.firstName}</option>
          )}
          {options.map((u) => (
            <option key={u.id} value={u.id}>
              {u.firstName}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="me-start"
        label={t('membership.fields.start')}
        hint={locked ? t('membership.edit.startLocked') : undefined}
      >
        <input
          id="me-start"
          className={styles.input}
          type="date"
          disabled={locked}
          aria-describedby={locked ? 'me-start-hint' : undefined}
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
      </Field>
      <Field id="me-note" label={t('membership.fields.note')}>
        <input
          id="me-note"
          className={styles.input}
          maxLength={NOTE_MAX}
          autoComplete="off"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
    </FormSheet>
  );
}
