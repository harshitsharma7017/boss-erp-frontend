import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';
import type { Receipt } from '@contract';
import { Button } from '../../components/ui/ui';
import { formatDate } from '../../lib/dates';
import { formatInr } from '../../lib/money';
import styles from './Receipt.module.css';

/**
 * A payment receipt, for the screen and for print. It says "Payment receipt", not "Tax invoice":
 * there are no GST lines. A voided receipt keeps its number and says VOID.
 */
export function ReceiptView({ receipt }: { receipt: Receipt }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const row = (label: string, value: string, strong?: boolean) => (
    <div className={strong ? styles.strong : undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
  return (
    <div className={styles.wrap}>
      <article className={styles.receipt} aria-label={t('payments.receipt.title')}>
        <header className={styles.head}>
          <p className={styles.gym}>{t('app.name')}</p>
          <h2 className={styles.kind}>{t('payments.receipt.title')}</h2>
          <p className={styles.no}>{receipt.receiptNo}</p>
        </header>
        {receipt.voided && <p className={styles.void}>{t('payments.receipt.void')}</p>}
        <dl className={styles.rows}>
          {row(t('payments.receipt.date'), formatDate(receipt.receivedOn, lang))}
          {row(t('payments.receipt.member'), receipt.member.firstName)}
          {row(t('payments.receipt.plan'), `${receipt.plan.modeName} · ${receipt.plan.name}`)}
          {row(
            t('payments.receipt.period'),
            `${formatDate(receipt.period.startDate, lang)} – ${formatDate(receipt.period.endDate, lang)}`,
          )}
          {row(t('payments.receipt.method'), t(`payments.method.${receipt.method}`))}
          {receipt.reference && row(t('payments.receipt.reference'), receipt.reference)}
          {row(t('payments.receipt.amount'), formatInr(receipt.amountPaise, lang), true)}
          {row(t('payments.receipt.price'), formatInr(receipt.pricePaise, lang))}
          {row(t('payments.receipt.paidToDate'), formatInr(receipt.paidToDatePaise, lang))}
          {row(t('payments.receipt.balance'), formatInr(receipt.balancePaise, lang))}
          {row(t('payments.receipt.recordedBy'), receipt.recordedBy.firstName)}
        </dl>
      </article>
      <div className={styles.actions}>
        <Button variant="primary" icon={Printer} onClick={() => window.print()}>
          {t('payments.receipt.print')}
        </Button>
      </div>
    </div>
  );
}
