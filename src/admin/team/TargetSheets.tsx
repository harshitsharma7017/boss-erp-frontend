import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicUser } from '@contract';
import { formatMonth } from '../../lib/dates';
import { parseRupees, rupeesText } from '../../lib/money';
import { Field, FormSheet } from '../../preview/ui/forms';
import form from '../../preview/ui/Preview.module.css';
import { STAFF_METRICS, type StaffMetric, type StaffTarget } from '../../preview/types/team';
import { targetName } from './targetFormat';
import type { TargetInput } from './teamQueries';

const LABEL_MAX = 40;

/**
 * Add or edit a staff target. "Active clients" is offered for trainers only (a field filter, not a business
 * rule: the system validates it when this is live). Collections are typed in rupees.
 */
export function TargetSheet({
  row,
  staff,
  month,
  onClose,
  onSave,
}: {
  row: StaffTarget | null;
  staff: PublicUser[];
  month: string;
  onClose: () => void;
  onSave: (input: TargetInput) => void;
}) {
  const { t, i18n } = useTranslation('preview');
  const [staffId, setStaffId] = useState(row?.staff.id ?? staff[0]?.id ?? '');
  const [metric, setMetric] = useState<StaffMetric>(row?.metric ?? 'memberships_sold');
  const [label, setLabel] = useState(row?.label ?? '');
  const [target, setTarget] = useState(
    row ? (row.unit === 'paise' ? rupeesText(row.target) : String(row.target)) : '',
  );
  const [message, setMessage] = useState<string | null>(null);
  const person = staff.find((s) => s.id === staffId);
  const metrics = STAFF_METRICS.filter((m) => m !== 'active_clients' || person?.role === 'trainer');
  const shownMetric = metrics.includes(metric) ? metric : 'memberships_sold';
  const money = shownMetric === 'collections';

  function submit() {
    if (shownMetric === 'custom' && !label.trim())
      return setMessage(t('team.targets.sheet.labelRequired'));
    const value = money
      ? parseRupees(target)
      : /^\d{1,9}$/.test(target.trim())
        ? Number(target)
        : null;
    if (value === null || value < 1) return setMessage(t('team.targets.sheet.targetInvalid'));
    onSave({
      ...(row ? { id: row.id } : {}),
      staffId,
      month,
      metric: shownMetric,
      label: shownMetric === 'custom' ? label.trim() : null,
      target: value,
    });
  }

  return (
    <FormSheet
      title={t(row ? 'team.targets.sheet.editTitle' : 'team.targets.sheet.addTitle')}
      submitLabel={t(row ? 'team.targets.sheet.save' : 'team.targets.sheet.add')}
      onClose={onClose}
      onSubmit={submit}
      message={message}
      tall
    >
      <p className={form.hint}>{formatMonth(month, i18n.language)}</p>
      <Field id="target-staff" label={t('team.targets.sheet.staff')}>
        <select
          id="target-staff"
          className={form.input}
          value={staffId}
          disabled={!!row}
          onChange={(e) => setStaffId(e.target.value)}
        >
          {staff.map((p) => (
            <option key={p.id} value={p.id}>
              {p.firstName}
            </option>
          ))}
        </select>
      </Field>
      <Field id="target-metric" label={t('team.targets.sheet.metric')}>
        <select
          id="target-metric"
          className={form.input}
          value={shownMetric}
          onChange={(e) => setMetric(e.target.value as StaffMetric)}
        >
          {metrics.map((m) => (
            <option key={m} value={m}>
              {targetName(t, { metric: m, label: null })}
            </option>
          ))}
        </select>
      </Field>
      {shownMetric === 'custom' && (
        <Field
          id="target-label"
          label={t('team.targets.sheet.label')}
          hint={t('team.targets.sheet.labelHint')}
        >
          <input
            id="target-label"
            className={form.input}
            maxLength={LABEL_MAX}
            aria-describedby="target-label-hint"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </Field>
      )}
      <Field
        id="target-value"
        label={t('team.targets.sheet.target')}
        hint={t(
          money ? 'team.targets.sheet.targetHintMoney' : 'team.targets.sheet.targetHintCount',
        )}
      >
        <div className={form.prefixRow}>
          {money && (
            <span className={form.prefix} aria-hidden="true">
              ₹
            </span>
          )}
          <input
            id="target-value"
            className={`${form.input} ${form.num}`}
            inputMode={money ? 'decimal' : 'numeric'}
            autoComplete="off"
            aria-describedby="target-value-hint"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </div>
      </Field>
    </FormSheet>
  );
}

export function DeleteTargetSheet({
  row,
  onClose,
  onConfirm,
}: {
  row: StaffTarget;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation('preview');
  return (
    <FormSheet
      title={t('team.targets.confirm.title')}
      submitLabel={t('team.targets.confirm.yes')}
      onClose={onClose}
      onSubmit={onConfirm}
      danger
    >
      <p>
        {t('team.targets.confirm.body', { label: targetName(t, row), name: row.staff.firstName })}
      </p>
    </FormSheet>
  );
}
