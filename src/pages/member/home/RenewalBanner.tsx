import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Wallet } from 'lucide-react';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import { addDays, formatDate, todayIst } from '../../../lib/dates';
import type { DemoHome } from './demoData';
import styles from './Home.module.css';

const AMOUNT = '\u0000';

/**
 * Demo renewal reminder. Pay does not take a payment: it opens a notice (no payment API yet).
 */
export function RenewalBanner({ renewal }: { renewal: DemoHome['renewal'] }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  // The rupee sign is outside Inter's Latin subset: using Inter for it would download the 83 KB
  // Latin Extended font and delay Home's LCP, so the sign alone uses the system font.
  const amount = new Intl.NumberFormat(i18n.language === 'hi' ? 'hi-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  })
    .formatToParts(renewal.amountInr)
    .map((p, i) =>
      p.type === 'currency' ? (
        <span key={i} className={styles.rupee}>
          {p.value}
        </span>
      ) : (
        p.value
      ),
    );
  const plan = t('home.renewal.plan', {
    plan: renewal.plan,
    duration: t('home.renewal.months', { count: renewal.months }),
    amount: AMOUNT,
  }).split(AMOUNT);
  const due = formatDate(addDays(todayIst(), renewal.dueInDays), i18n.language);

  return (
    <section className={styles.renewal} aria-labelledby="renewal-title">
      <span className={styles.renewalIcon}>
        <Wallet size={20} aria-hidden="true" />
      </span>
      <div className={styles.renewalText}>
        <h2 id="renewal-title" className={styles.renewalTitle}>
          {t('home.renewal.due', { count: renewal.dueInDays })}
        </h2>
        <p className={styles.renewalPlan}>
          {plan[0]}
          {amount}
          {plan[1]}
        </p>
      </div>
      <Button variant="primary" size="sm" className={styles.pay} onClick={() => setOpen(true)}>
        {t('home.renewal.pay')}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('home.renewal.unavailableTitle')}>
        <p>{t('home.renewal.unavailableBody', { date: due })}</p>
        <Button onClick={() => setOpen(false)}>{t('common.close')}</Button>
      </Sheet>
    </section>
  );
}
