import { useTranslation } from 'react-i18next';
import { todayIst } from '../../lib/dates';
import { Field, MoneyField } from './FinanceFields';
import {
  earliestPaymentDate,
  PAYMENT_METHODS,
  REFERENCE_MAX,
  type PaymentForm,
} from './paymentForm';
import styles from './Finance.module.css';

/** Amount, method, reference and date for a payment. `idPrefix` keeps ids unique when two forms share a page. */
export function PaymentFields({ form, idPrefix }: { form: PaymentForm; idPrefix: string }) {
  const { t } = useTranslation();
  const id = (s: string) => `${idPrefix}-${s}`;
  return (
    <>
      <MoneyField
        id={id('amount')}
        label={t('payments.amount')}
        value={form.amountText}
        onChange={form.setAmountText}
        hint={t('money.amountHint')}
      />
      <div className={styles.twoCols}>
        <Field id={id('method')} label={t('payments.methodLabel')}>
          <select
            id={id('method')}
            className={styles.input}
            value={form.method}
            onChange={(e) => form.setMethod(e.target.value as (typeof PAYMENT_METHODS)[number])}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`payments.method.${m}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field id={id('date')} label={t('payments.receivedOn')}>
          <input
            id={id('date')}
            className={styles.input}
            type="date"
            min={earliestPaymentDate()}
            max={todayIst()}
            value={form.receivedOn}
            onChange={(e) => form.setReceivedOn(e.target.value)}
          />
        </Field>
      </div>
      <Field id={id('ref')} label={t('payments.reference')} hint={t('payments.referenceHint')}>
        <input
          id={id('ref')}
          className={styles.input}
          autoComplete="off"
          maxLength={REFERENCE_MAX}
          aria-describedby={id('ref-hint')}
          value={form.reference}
          onChange={(e) => form.setReference(e.target.value)}
        />
      </Field>
    </>
  );
}
