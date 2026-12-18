import { useTranslation } from 'react-i18next';
import { NOTE_MAX, type Catalog } from '@contract';
import { formatInr } from '../../lib/money';
import { Field } from './FinanceFields';
import type { MembershipForm } from './membershipForm';
import { useTrainerOptions } from './financeQueries';
import styles from './Finance.module.css';

/**
 * Mode, plan, batch, trainer, start date, offer and the price: shared by Add member, the membership
 * sheet and the enrol follow-up. Choosing a mode fills the rest from its preset; each stays editable.
 * With `optional` the mode select starts on "No membership yet" and the rest stays hidden until a mode is chosen.
 */
export function MembershipFields({
  form,
  catalog,
  optional,
  idPrefix,
  hideMode,
  hideOffer,
  maxStart,
}: {
  form: MembershipForm;
  catalog: Catalog;
  optional?: boolean;
  idPrefix: string;
  hideMode?: boolean;
  /** Existing memberships have no offer. */
  hideOffer?: boolean;
  /** Existing memberships begin in the past: the start date cannot be later than this. */
  maxStart?: string;
}) {
  const { t, i18n } = useTranslation();
  const trainers = useTrainerOptions();
  const lang = i18n.language;
  const id = (s: string) => `${idPrefix}-${s}`;
  const options = trainers.data ?? [];
  const batchTrainer = catalog.batches.find((b) => b.id === form.batchId)?.trainer;
  const extra =
    batchTrainer && !options.some((u) => u.id === batchTrainer.id) ? batchTrainer : null;

  return (
    <>
      {!hideMode && (
        <Field id={id('mode')} label={t('membership.fields.mode')}>
          <select
            id={id('mode')}
            className={styles.input}
            value={form.modeId}
            onChange={(e) => form.setModeId(e.target.value)}
          >
            {optional && <option value="">{t('membership.fields.none')}</option>}
            {catalog.modes
              .filter((m) => m.active || m.id === form.modeId)
              .map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
          </select>
        </Field>
      )}
      {form.modeId && (
        <>
          <Field id={id('plan')} label={t('membership.fields.plan')}>
            <select
              id={id('plan')}
              className={styles.input}
              value={form.planId}
              onChange={(e) => form.setPlanId(e.target.value)}
            >
              {!form.planId && <option value="">{t('membership.fields.choose')}</option>}
              {form.plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {formatInr(p.feePaise, lang)}
                </option>
              ))}
            </select>
          </Field>
          <Field id={id('batch')} label={t('membership.fields.batch')}>
            <select
              id={id('batch')}
              className={styles.input}
              value={form.batchId}
              onChange={(e) => form.setBatchId(e.target.value)}
            >
              <option value="">{t('membership.noBatch')}</option>
              {form.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} · {b.startTime}–{b.endTime}
                  {b.enrolled >= b.capacity ? ` · ${t('membership.fields.full')}` : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field id={id('trainer')} label={t('membership.fields.trainer')}>
            <select
              id={id('trainer')}
              className={styles.input}
              value={form.trainerId}
              onChange={(e) => form.set('trainerId', e.target.value)}
            >
              <option value="">{t('membership.noTrainer')}</option>
              {extra && <option value={extra.id}>{extra.firstName}</option>}
              {options.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName}
                </option>
              ))}
            </select>
          </Field>
          <Field id={id('start')} label={t('membership.fields.start')}>
            <input
              id={id('start')}
              className={styles.input}
              type="date"
              max={maxStart}
              value={form.startDate}
              onChange={(e) => form.set('startDate', e.target.value)}
            />
          </Field>
          {!hideOffer && form.offers.length > 0 && (
            <Field id={id('offer')} label={t('membership.fields.offer')}>
              <select
                id={id('offer')}
                className={styles.input}
                value={form.offerId}
                onChange={(e) => form.set('offerId', e.target.value)}
              >
                <option value="">{t('membership.noOffer')}</option>
                {form.offers.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ·{' '}
                    {o.kind === 'percent'
                      ? t('catalog.offer.percentOff', { value: o.value })
                      : t('catalog.offer.flatOff', { value: formatInr(o.value, lang) })}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field id={id('note')} label={t('membership.fields.note')}>
            <input
              id={id('note')}
              className={styles.input}
              maxLength={NOTE_MAX}
              autoComplete="off"
              value={form.note}
              onChange={(e) => form.set('note', e.target.value)}
            />
          </Field>
          {/* The group role sits on a wrapper: on the <dl> it hid the list from its dt and dd. */}
          <div role="group" aria-label={t('membership.fields.price')}>
            <dl className={styles.summary}>
              <div>
                <dt>{t('membership.fields.fee')}</dt>
                <dd>{formatInr(form.feePaise, lang)}</dd>
              </div>
              {form.discountPaise > 0 && (
                <div>
                  <dt>{t('membership.fields.discount')}</dt>
                  <dd>−{formatInr(form.discountPaise, lang)}</dd>
                </div>
              )}
              <div className={styles.total}>
                <dt>{t('membership.fields.priceTotal')}</dt>
                <dd>{formatInr(form.pricePaise, lang)}</dd>
              </div>
            </dl>
          </div>
        </>
      )}
    </>
  );
}
