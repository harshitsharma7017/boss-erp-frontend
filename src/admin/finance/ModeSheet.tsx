import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NAME_MAX_MODE, type BatchDto, type ModeDto, type PlanDto } from '@contract';
import { CheckField, Field } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { useCatalogMutations } from './financeQueries';
import styles from './Finance.module.css';

/**
 * Add or edit a mode. A mode's default plan and batch are what choosing it fills in, so they are
 * picked here (only the mode's own active plans and batches), and only when editing.
 */
export function ModeSheet({
  mode,
  plans,
  batches,
  onClose,
}: {
  mode: ModeDto | null;
  plans: PlanDto[];
  batches: BatchDto[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { create, update } = useCatalogMutations('mode');
  const clientId = useRef(crypto.randomUUID());
  const [name, setName] = useState(mode?.name ?? '');
  const [active, setActive] = useState(mode?.active ?? true);
  const [planId, setPlanId] = useState(mode?.defaultPlanId ?? '');
  const [batchId, setBatchId] = useState(mode?.defaultBatchId ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const mutation = mode ? update : create;
  const myPlans = plans.filter((p) => p.modeId === mode?.id && (p.active || p.id === planId));
  const myBatches = batches.filter((b) => b.modeId === mode?.id && (b.active || b.id === batchId));

  function submit() {
    if (!name.trim()) return setMessage(t('catalog.mode.nameRequired'));
    setMessage(null);
    if (mode) {
      update.mutate(
        {
          id: mode.id,
          name: name.trim(),
          active,
          defaultPlanId: planId || null,
          defaultBatchId: batchId || null,
        },
        { onSuccess: onClose },
      );
    } else {
      create.mutate({ clientId: clientId.current, name: name.trim() }, { onSuccess: onClose });
    }
  }

  return (
    <FormSheet
      title={t(mode ? 'catalog.mode.edit' : 'catalog.mode.add')}
      submitLabel={t('catalog.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={mutation.isPending}
      error={mutation.error}
      message={message}
    >
      <Field id="mode-name" label={t('catalog.mode.name')}>
        <input
          id="mode-name"
          className={styles.input}
          maxLength={NAME_MAX_MODE}
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      {mode && (
        <>
          <Field
            id="mode-plan"
            label={t('catalog.mode.defaultPlan')}
            hint={t('catalog.mode.defaultHint')}
          >
            <select
              id="mode-plan"
              className={styles.input}
              aria-describedby="mode-plan-hint"
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
            >
              <option value="">{t('catalog.mode.none')}</option>
              {myPlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
          <Field id="mode-batch" label={t('catalog.mode.defaultBatch')}>
            <select
              id="mode-batch"
              className={styles.input}
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
            >
              <option value="">{t('catalog.mode.none')}</option>
              {myBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <CheckField
            id="mode-active"
            label={t('catalog.activeLabel')}
            checked={active}
            onChange={setActive}
          />
        </>
      )}
    </FormSheet>
  );
}
