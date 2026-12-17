import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BATCH_CAPACITY_MAX, NAME_MAX_CATALOG, type BatchDto, type ModeDto } from '@contract';
import { TIME_OPTIONS } from '../../lib/dates';
import { CheckField, Field } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { useCatalogMutations, useTrainerOptions } from './financeQueries';
import styles from './Finance.module.css';

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Add or edit a batch: mode (fixed once created), days, a 30-minute slot, trainer and capacity. */
export function BatchSheet({
  batch,
  modes,
  defaultModeId,
  onClose,
}: {
  batch: BatchDto | null;
  modes: ModeDto[];
  defaultModeId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { create, update } = useCatalogMutations('batch');
  const trainers = useTrainerOptions();
  const clientId = useRef(crypto.randomUUID());
  const [modeId, setModeId] = useState(defaultModeId);
  const [name, setName] = useState(batch?.name ?? '');
  const [days, setDays] = useState<number[]>(batch?.days ?? [1, 2, 3, 4, 5, 6]);
  const [start, setStart] = useState(batch?.startTime ?? '06:00');
  const [end, setEnd] = useState(batch?.endTime ?? '10:00');
  const [trainerId, setTrainerId] = useState(batch?.trainer?.id ?? '');
  const [capacity, setCapacity] = useState(batch ? String(batch.capacity) : '20');
  const [active, setActive] = useState(batch?.active ?? true);
  const [message, setMessage] = useState<string | null>(null);
  const mutation = batch ? update : create;
  const options = trainers.data ?? [];
  // The batch's current trainer stays selectable even if they are no longer active.
  const current = batch?.trainer && !options.some((u) => u.id === batch.trainer!.id);

  const toggleDay = (d: number, on: boolean) =>
    setDays((prev) => (on ? [...prev, d].sort() : prev.filter((x) => x !== d)));

  function submit() {
    const cap = Number(capacity);
    if (!name.trim()) return setMessage(t('catalog.batch.nameRequired'));
    if (days.length === 0) return setMessage(t('catalog.batch.daysRequired'));
    if (end <= start) return setMessage(t('finance.errors.time_invalid'));
    if (!Number.isInteger(cap) || cap < 1 || cap > BATCH_CAPACITY_MAX)
      return setMessage(t('catalog.batch.capacityInvalid', { max: BATCH_CAPACITY_MAX }));
    setMessage(null);
    const shared = {
      name: name.trim(),
      days,
      startTime: start,
      endTime: end,
      trainerId: trainerId || null,
      capacity: cap,
    };
    if (batch) update.mutate({ id: batch.id, ...shared, active }, { onSuccess: onClose });
    else create.mutate({ clientId: clientId.current, modeId, ...shared }, { onSuccess: onClose });
  }

  const timeSelect = (id: string, value: string, set: (v: string) => void) => (
    <select id={id} className={styles.input} value={value} onChange={(e) => set(e.target.value)}>
      {TIME_OPTIONS.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );

  return (
    <FormSheet
      title={t(batch ? 'catalog.batch.edit' : 'catalog.batch.add')}
      submitLabel={t('catalog.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={mutation.isPending}
      error={mutation.error}
      message={message}
      tall
    >
      {!batch && (
        <Field id="batch-mode" label={t('catalog.batch.mode')}>
          <select
            id="batch-mode"
            className={styles.input}
            value={modeId}
            onChange={(e) => setModeId(e.target.value)}
          >
            {modes
              .filter((m) => m.active)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </Field>
      )}
      <Field id="batch-name" label={t('catalog.batch.name')}>
        <input
          id="batch-name"
          className={styles.input}
          maxLength={NAME_MAX_CATALOG}
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <fieldset className={styles.checks}>
        <legend className={styles.legend}>{t('catalog.batch.days')}</legend>
        {DAYS.map((d) => (
          <CheckField
            key={d}
            id={`batch-day-${d}`}
            label={t(`catalog.days.${d}`)}
            checked={days.includes(d)}
            onChange={(on) => toggleDay(d, on)}
          />
        ))}
      </fieldset>
      <div className={styles.twoCols}>
        <Field id="batch-start" label={t('catalog.batch.start')}>
          {timeSelect('batch-start', start, setStart)}
        </Field>
        <Field id="batch-end" label={t('catalog.batch.end')}>
          {timeSelect('batch-end', end, setEnd)}
        </Field>
      </div>
      <Field id="batch-trainer" label={t('catalog.batch.trainer')}>
        <select
          id="batch-trainer"
          className={styles.input}
          value={trainerId}
          onChange={(e) => setTrainerId(e.target.value)}
        >
          <option value="">{t('membership.noTrainer')}</option>
          {current && <option value={batch.trainer!.id}>{batch.trainer!.firstName}</option>}
          {options.map((u) => (
            <option key={u.id} value={u.id}>
              {u.firstName}
            </option>
          ))}
        </select>
      </Field>
      <Field id="batch-capacity" label={t('catalog.batch.capacity')}>
        <input
          id="batch-capacity"
          className={styles.input}
          type="number"
          inputMode="numeric"
          min={1}
          max={BATCH_CAPACITY_MAX}
          value={capacity}
          onChange={(e) => setCapacity(e.target.value)}
        />
      </Field>
      {batch && (
        <CheckField
          id="batch-active"
          label={t('catalog.activeLabel')}
          checked={active}
          onChange={setActive}
        />
      )}
    </FormSheet>
  );
}
