import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import type { MyMembershipItem } from '@contract';
import { Loading } from '../../../components/Loading';
import { RenewalBadge, StateBadge, VoidBadge } from '../../../components/MembershipBadges';
import { Page } from '../../../components/ui/Page';
import { Button, Card } from '../../../components/ui/ui';
import { formatDate } from '../../../lib/dates';
import { formatInr } from '../../../lib/money';
import { useMyMembership, useMyPayments } from './membershipQueries';
import styles from './Membership.module.css';

function useDaysText() {
  const { t } = useTranslation();
  return (daysLeft: number) =>
    daysLeft === 0
      ? t('membership.endsToday')
      : daysLeft > 0
        ? t('membership.daysLeft', { count: daysLeft })
        : t('membership.daysAgo', { count: -daysLeft });
}

/** The member's own plan: dates, batch, trainer first name, what is paid and what is left. */
function PlanCard({
  m,
  title,
  trainer,
}: {
  m: MyMembershipItem;
  title: string;
  trainer: string | null;
}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const daysText = useDaysText();
  const facts: [string, string][] = [
    [
      t('membership.facts.period'),
      `${formatDate(m.startDate, lang)} – ${formatDate(m.endDate, lang)}`,
    ],
    [t('membership.facts.left'), daysText(m.daysLeft)],
    [t('membership.fields.batch'), m.batchLabel ?? t('membership.noBatch')],
    [t('membership.fields.trainer'), trainer ?? t('membership.noTrainer')],
    [t('membership.fields.price'), formatInr(m.pricePaise, lang)],
    [t('membership.facts.paid'), formatInr(m.paidPaise, lang)],
    [t('membership.facts.balance'), formatInr(m.balancePaise, lang)],
  ];
  return (
    <Card as="section" className={styles.section} aria-labelledby={`mp-${m.id}`}>
      <div className={styles.top}>
        <h2 id={`mp-${m.id}`}>{title}</h2>
        <span className={styles.badges}>
          <StateBadge state={m.state} />
          <RenewalBadge renewal={m.renewal} />
        </span>
      </div>
      <p className={styles.plan}>
        {m.plan.modeName} · {m.plan.name}
      </p>
      <dl className={styles.facts}>
        {facts.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {m.balancePaise > 0 && <p className={styles.pay}>{t('membership.my.payAtDesk')}</p>}
    </Card>
  );
}

/** The signed-in member's membership, payments and receipts. Only their own. */
export default function MembershipPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const mine = useMyMembership();
  const payments = useMyPayments();
  const data = mine.data;
  const daysText = useDaysText();

  return (
    <Page title={t('nav.membership')}>
      {mine.isPending && <Loading />}
      {mine.isError && (
        <Card pad>
          <p role="alert">{t('finance.loadError')}</p>
          <Button onClick={() => void mine.refetch()}>{t('common.retry')}</Button>
        </Card>
      )}
      {data && (
        <div className={styles.stack}>
          {data.current?.renewal && (
            <p className={styles.notice} role="status">
              <AlertTriangle size={16} aria-hidden="true" />
              {t(`membership.my.renewal.${data.current.renewal}`, {
                when: daysText(data.current.daysLeft),
                date: formatDate(data.current.endDate, lang),
              })}
            </p>
          )}
          {data.current ? (
            <PlanCard
              m={data.current}
              title={t('membership.my.current')}
              trainer={data.trainer?.firstName ?? null}
            />
          ) : (
            <Card as="section" className={styles.section}>
              <h2>{t('membership.my.current')}</h2>
              <p>{t('membership.my.none')}</p>
            </Card>
          )}
          {data.upcoming && (
            <PlanCard
              m={data.upcoming}
              title={t('membership.my.upcoming')}
              trainer={data.upcoming.trainer?.firstName ?? null}
            />
          )}
          {data.history.length > 0 && (
            <Card as="section" className={styles.section} aria-labelledby="mp-history">
              <h2 id="mp-history">{t('membership.my.history')}</h2>
              <ul className={styles.list}>
                {data.history.map((h) => (
                  <li key={h.id} className={styles.item}>
                    <p>
                      <strong>
                        {h.plan.modeName} · {h.plan.name}
                      </strong>
                    </p>
                    <p className={styles.muted}>
                      {formatDate(h.startDate, lang)} – {formatDate(h.endDate, lang)} ·{' '}
                      {formatInr(h.pricePaise, lang)}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card as="section" className={styles.section} aria-labelledby="mp-payments">
            <h2 id="mp-payments">{t('membership.my.payments')}</h2>
            {payments.isPending && <Loading />}
            {payments.isError && <p role="alert">{t('finance.loadError')}</p>}
            {payments.data && payments.data.payments.length === 0 && (
              <p className={styles.muted}>{t('membership.my.noPayments')}</p>
            )}
            <ul className={styles.list}>
              {payments.data?.payments.map((p) => (
                <li key={p.id} className={styles.item}>
                  <div className={styles.top}>
                    <Link className={styles.link} to={`/member/payments/${p.id}/receipt`}>
                      {p.receiptNo}
                    </Link>
                    <span className={styles.badges}>
                      {p.voided && <VoidBadge />}
                      <strong className={styles.num}>{formatInr(p.amountPaise, lang)}</strong>
                    </span>
                  </div>
                  <p className={styles.muted}>
                    {formatDate(p.receivedOn, lang)} · {t(`payments.method.${p.method}`)} ·{' '}
                    {p.planName}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}
    </Page>
  );
}
