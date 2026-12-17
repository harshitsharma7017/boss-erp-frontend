import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NAME_MAX_CATALOG, PLAN_DURATION_MAX, type ModeDto, type PlanDto } from '@contract';
import { parseRupees, rupeesText } from '../../lib/money';
import { CheckField, Field, MoneyField } from './FinanceFields';
import { FormSheet } from './FormSheet';
import { useCatalogMutations } from './financeQueries';
import styles from './Finance.module.css';

/** Add or edit a plan. A plan's mode is fixed once created; a fee change never touches sold memberships. */
export function PlanSheet({
  plan,
  modes,
  defaultModeId,
  onClose,
}: {
  plan: PlanDto | null;
  modes: ModeDto[];
  defaultModeId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { create, update } = useCatalogMutations('plan');
  const clientId = useRef(crypto.randomUUID());
  const [modeId, setModeId] = useState(plan?.modeId ?? defaultModeId);
  const [name, setName] = useState(plan?.name ?? '');
  const [months, setMonths] = useState(plan ? String(plan.durationMonths) : '1');
  const [fee, setFee] = useState(plan ? rupeesText(plan.feePaise) : '');
  const [active, setActive] = useState(plan?.active ?? true);
  const [message, setMessage] = useState<string | null>(null);
  const mutation = plan ? update : create;

  function submit() {
    const durationMonths = Number(months);
    const feePaise = parseRupees(fee);
    if (!name.trim()) return setMessage(t('catalog.plan.nameRequired'));
    if (
      !Number.isInteger(durationMonths) ||
      durationMonths < 1 ||
      durationMonths > PLAN_DURATION_MAX
    )
      return setMessage(t('catalog.plan.monthsInvalid', { max: PLAN_DURATION_MAX }));
    if (feePaise === null) return setMessage(t('money.invalid'));
    setMessage(null);
    if (plan) {
      update.mutate(
        { id: plan.id, name: name.trim(), durationMonths, feePaise, active },
        { onSuccess: onClose },
      );
    } else {
      create.mutate(
        { clientId: clientId.current, modeId, name: name.trim(), durationMonths, feePaise },
        { onSuccess: onClose },
      );
    }
  }

  return (
    <FormSheet
      title={t(plan ? 'catalog.plan.edit' : 'catalog.plan.add')}
      submitLabel={t('catalog.save')}
      onClose={onClose}
      onSubmit={submit}
      pending={mutation.isPending}
      error={mutation.error}
      message={message}
    >
      <Field id="plan-mode" label={t('catalog.plan.mode')}>
        <select
          id="plan-mode"
          className={styles.input}
          disabled={!!plan}
          value={modeId}
          onChange={(e) => setModeId(e.target.value)}
        >
          {modes
            .filter((m) => m.active || m.id === modeId)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
        </select>
      </Field>
      <Field id="plan-name" label={t('catalog.plan.name')}>
        <input
          id="plan-name"
          className={styles.input}
          maxLength={NAME_MAX_CATALOG}
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      <div className={styles.twoCols}>
        <Field id="plan-months" label={t('catalog.plan.months')}>
          <input
            id="plan-months"
            className={styles.input}
            type="number"
            inputMode="numeric"
            min={1}
            max={PLAN_DURATION_MAX}
            value={months}
            onChange={(e) => setMonths(e.target.value)}
          />
        </Field>
        <MoneyField id="plan-fee" label={t('catalog.plan.fee')} value={fee} onChange={setFee} />
      </div>
      <p className={styles.hint}>{t('catalog.plan.feeHint')}</p>
      {plan && (
        <CheckField
          id="plan-active"
          label={t('catalog.activeLabel')}
          checked={active}
          onChange={setActive}
        />
      )}
    </FormSheet>
  );
}
